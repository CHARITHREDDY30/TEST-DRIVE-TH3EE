# TH3EE — Razorpay Integration Plan (Phase 2)

---

## 1. Current State & Target Flow

- **Live Key ID:** `rzp_live_Txsxpo4w72BXt7` (`RAZORPAY_MODE=live`).
- **Ported Edge Function:** `supabase/functions/razorpay-checkout/index.ts` preserves:
  - `RAZORPAY_MODE=live` priority (`RAZORPAY_LIVE_KEY_ID`, `RAZORPAY_LIVE_KEY_SECRET`, `RAZORPAY_LIVE_WEBHOOK_SECRET`).
  - Server-side PIN distance calculation (India Post + Nominatim + OSRM) and shipping fee calculation.
  - Server-side coupon revalidation (`validate_coupon_for_cart`) and total verification.
  - `create-order` -> `https://api.razorpay.com/v1/orders` -> persists `razorpay_order_id`.
  - `create-custom-order` -> real Razorpay orders for custom apparel quotes.
  - `verify-payment` -> constant-time HMAC-SHA256 verification -> `confirm_order_payment` RPC.
  - `webhook` -> verifies `x-razorpay-signature` against `RAZORPAY_LIVE_WEBHOOK_SECRET`.

---

## 2. Required Manual Steps During Live Supabase Deployment

1. Set secrets on Supabase:
   ```bash
   npx supabase secrets set \
     RAZORPAY_MODE=live \
     RAZORPAY_LIVE_KEY_ID=... \
     RAZORPAY_LIVE_KEY_SECRET=... \
     RAZORPAY_LIVE_WEBHOOK_SECRET=...
   ```
2. Deploy `razorpay-checkout`:
   ```bash
   npx supabase functions deploy razorpay-checkout --no-verify-jwt
   ```
3. Update Razorpay Live Dashboard Webhook URL to:
   `https://<project-ref>.supabase.co/functions/v1/razorpay-checkout`
   (Events: `payment.captured`, `order.paid`).
4. Reconcile pending order `TH3EE-MXEBY7IC-7320` in Razorpay Live Dashboard before Phase 4 cutover.
