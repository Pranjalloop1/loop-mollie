// Shared helpers for the Loop × Mollie prototype.
// The merchant's Mollie connection (test API key or OAuth tokens) is kept in an
// AES-256-GCM encrypted, HttpOnly cookie — the prototype has no database.
// In the real Loop build this lives encrypted per store in Loop's DB.
const crypto = require('crypto');

const KEY = crypto
  .createHash('sha256')
  .update(process.env.LOOP_PROTO_SECRET || 'loop-mollie-prototype-local-dev')
  .digest();

const MOLLIE_API = 'https://api.mollie.com';
const CONN_COOKIE = 'lm_conn';
const LAST_COOKIE = 'lm_last';

function seal(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64url');
}

function unseal(s) {
  try {
    const b = Buffer.from(s, 'base64url');
    const d = crypto.createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
  } catch (_) {
    return null;
  }
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

// Collect Set-Cookie headers so several can be sent in one response.
function addCookie(res, name, value, maxAge) {
  const c = `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, c) : [c]);
}

const getConn = (req) => {
  const v = readCookie(req, CONN_COOKIE);
  return v ? unseal(v) : null;
};
const setConn = (res, conn) => addCookie(res, CONN_COOKIE, seal(conn), 60 * 60 * 24 * 14);
const clearConn = (res) => addCookie(res, CONN_COOKIE, '', 0);
const getLast = (req) => {
  const v = readCookie(req, LAST_COOKIE);
  return v ? unseal(v) : null;
};
const setLast = (res, obj) => addCookie(res, LAST_COOKIE, seal(obj), 60 * 60 * 24 * 14);

function baseUrl(req) {
  const proto = req.headers['x-forwarded-proto'] || 'https';
  return `${proto}://${req.headers['x-forwarded-host'] || req.headers.host}`;
}

async function refreshIfNeeded(conn, res) {
  if (conn.type !== 'oauth' || Date.now() < conn.expiresAt - 60_000) return conn;
  const r = await fetch(`${MOLLIE_API}/oauth2/tokens`, {
    method: 'POST',
    headers: {
      Authorization:
        'Basic ' +
        Buffer.from(`${process.env.MOLLIE_CLIENT_ID}:${process.env.MOLLIE_CLIENT_SECRET}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: conn.refreshToken }),
  });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error('OAuth refresh failed'), { status: 401, detail: j });
  const next = { ...conn, accessToken: j.access_token, expiresAt: Date.now() + j.expires_in * 1000 };
  if (j.refresh_token) next.refreshToken = j.refresh_token;
  setConn(res, next);
  return next;
}

// Mollie API call. With OAuth (Mollie Connect) every call must say testmode
// and payment calls need the profileId; with an API key neither is needed.
async function mollie(conn, res, method, path, body, { needsProfile = false } = {}) {
  conn = await refreshIfNeeded(conn, res);
  const token = conn.type === 'oauth' ? conn.accessToken : conn.apiKey;
  let url = `${MOLLIE_API}${path}`;
  let payload = body ? { ...body } : undefined;
  if (conn.type === 'oauth') {
    if (method === 'GET' || method === 'DELETE') {
      const u = new URL(url);
      u.searchParams.set('testmode', 'true');
      if (needsProfile && conn.profileId) u.searchParams.set('profileId', conn.profileId);
      url = u.toString();
    } else {
      payload = { ...(payload || {}), testmode: true };
      if (needsProfile && conn.profileId) payload.profileId = conn.profileId;
    }
  }
  const r = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const text = await r.text();
  const json = text ? JSON.parse(text) : {};
  if (!r.ok) {
    const e = new Error(json.detail || json.title || `Mollie ${r.status}`);
    e.status = r.status;
    e.detail = json;
    throw e;
  }
  return json;
}

function send(res, status, obj) {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

function fail(res, err) {
  if (!err.status && /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(String(err.message) + String(err.cause))) {
    err.message = 'Could not reach api.mollie.com from the server. Try again in a moment.';
    err.status = 502;
  }
  send(res, err.status && err.status < 600 ? err.status : 500, {
    error: err.message,
    mollie: err.detail || undefined,
  });
}

const oauthConfigured = () => !!(process.env.MOLLIE_CLIENT_ID && process.env.MOLLIE_CLIENT_SECRET);

module.exports = {
  seal, unseal, readCookie, addCookie, getConn, setConn, clearConn, getLast, setLast,
  baseUrl, mollie, send, fail, oauthConfigured, MOLLIE_API,
};
