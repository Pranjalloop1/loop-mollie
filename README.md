# Loop × Mollie prototype

Connect Mollie in Loop admin → subscription product page → Shopify Plus checkout switcher
(Card/PayPal ↔ iDEAL/Bancontact, native ↔ twin selling plan) → Mollie `sequenceType=first`
payment → SEPA DD mandate → Loop renewal (`recurring` payment + Shopify draft order).

Store: test-payment-methods-5aeimtea · product Garnier Men Shampoo Color (real plan + twin IDs).

## Deploy (Vercel, no build step)
1. `vercel deploy --prod` from this folder (framework: Other).
2. Env vars:
   - `LOOP_PROTO_SECRET` (required): random 32+ chars, encrypts the connection cookie.
   - `MOLLIE_CLIENT_ID` / `MOLLIE_CLIENT_SECRET` (optional): Mollie Connect app, enables "Connect with Mollie".
     Redirect URL in the Mollie app: `https://<your-domain>/api/mollie/oauth/callback`.
3. Open `/admin` → Connect Mollie → paste a **test** API key (live keys are refused).

## Real vs simulated
- Real (Mollie test API): key/OAuth connect, profile + method check (incl. SEPA DD), customer,
  first payment, mandate, recurring payment, status polling.
- Simulated (logged in "Under the hood"): twin-plan creation, checkout UI extension, payment
  customization, Shopify order and draft-order writes. Nothing is written to Shopify.
- In production the first payment is taken in Shopify checkout by the Mollie Shopify payment app.
