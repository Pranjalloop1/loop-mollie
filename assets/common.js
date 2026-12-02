// Product + selling plans pulled from Lumin's Shopify admin (2026-12-02).
// Prices shown in EUR because iDEAL/Bancontact only settle in EUR — Lumin needs an EU market.
window.STORE = { name: 'Test payment methods', domain: 'test-payment-methods-5aeimtea.myshopify.com' };
// Product + selling plans read from the test store's Shopify admin (2026-12-02).
window.PRODUCT = {
  id: 'gid://shopify/Product/16219736736075',
  title: 'Garnier Men Shampoo Color 5 Minute Hair Color',
  vendor: 'Garnier',
  handle: 'garnier-men-shampoo-color-5-minute-hair-color',
  image: 'https://cdn.shopify.com/s/files/1/1107/2700/4491/files/8901526573561-01.jpg?v=1795602918',
  variants: [
    { id: '59464096809291', title: 'Shade 3.16 Burgundy', price: 35.0 },
    { id: '59464096842059', title: 'Shade 3 Black Brown', price: 35.0 },
    { id: '59464096874827', title: 'Shade 1 Natural Black', price: 35.0 },
  ],
  sellingPlanGroup: 'gid://shopify/SellingPlanGroup/112097722699',
  // Native plans (SellingPlanRecurringBillingPolicy) and their non-recurring twins
  // (SellingPlanFixedBillingPolicy, same name + U+200C, same discount) — real IDs in this store.
  plans: [
    { id: '724599734603', name: 'Every 4 weeks', every: '4 weeks', days: 28, discount: 10, twinId: '724599767371' },
    { id: '724599800139', name: 'Every 2 weeks', every: '2 weeks', days: 14, discount: 0, twinId: '724599832907' },
    { id: '724599669067', name: 'Every week', every: 'week', days: 7, discount: 0, twinId: '724599701835' },
  ],
};
window.SHIPPING_EUR = 6.95;

window.eur = (n) => '€' + Number(n).toFixed(2).replace('.', ',');

window.Cart = {
  get() { try { return JSON.parse(localStorage.getItem('lm_cart') || 'null'); } catch (_) { return null; } },
  set(c) { try { localStorage.setItem('lm_cart', JSON.stringify(c)); } catch (_) {} },
  clear() { try { localStorage.removeItem('lm_cart'); } catch (_) {} },
};

window.linePrice = (line) => {
  const v = PRODUCT.variants.find((x) => x.id === line.variantId);
  const plan = PRODUCT.plans.find((p) => p.id === line.planId);
  const unit = plan ? v.price * (1 - plan.discount / 100) : v.price;
  return { unit: Math.round(unit * 100) / 100, total: Math.round(unit * line.quantity * 100) / 100, variant: v, plan };
};

window.api = async (path, opts = {}) => {
  const r = await fetch(path, {
    method: opts.body ? 'POST' : 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Request failed'), { data: j, status: r.status });
  return j;
};

window.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Prototype nav shared by every page
window.protoBar = (active) => {
  const steps = [
    ['/', 'Overview'], ['/admin', '1 · Loop admin'], ['/store', '2 · Storefront'],
    ['/checkout', '3 · Checkout'], ['/thanks', '4 · Order & renewals'],
  ];
  const el = document.createElement('div');
  el.className = 'protobar';
  el.innerHTML = `<span class="pb-tag">Loop × Mollie prototype</span>` +
    steps.map(([h, t]) => `<a href="${h}" class="${active === h ? 'on' : ''}">${t}</a>`).join('');
  document.body.prepend(el);
};

// "Under the hood" panel: shows what Loop/Shopify/Mollie are doing at each step.
window.devLog = (title, detail) => {
  let p = document.querySelector('.dev');
  if (!p) {
    p = document.createElement('div');
    p.className = 'dev';
    p.innerHTML = '<header><span>⚙︎ Under the hood</span><button type="button" aria-label="Minimise">–</button></header><div class="log"></div>';
    p.querySelector('button').onclick = () => p.classList.toggle('min');
    document.body.appendChild(p);
  }
  const ev = document.createElement('div');
  ev.className = 'ev';
  const t = new Date().toLocaleTimeString();
  ev.innerHTML = `<div><b>${esc(title)}</b> <span style="color:#777">${t}</span></div>` +
    (detail ? `<code>${esc(typeof detail === 'string' ? detail : JSON.stringify(detail))}</code>` : '');
  const log = p.querySelector('.log');
  log.prepend(ev);
};
