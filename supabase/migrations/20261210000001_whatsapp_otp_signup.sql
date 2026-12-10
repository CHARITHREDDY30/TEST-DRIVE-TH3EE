-- WhatsApp Cloud API Signup OTP Verification Schema
-- Exclusively supports new customer signup phone verification and duplicate verified phone prevention.

ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS phone_verified_at timestamp with time zone;

-- Prevent duplicate verified phone numbers across customer accounts
CREATE UNIQUE INDEX IF NOT EXISTS customers_verified_phone_unique_idx
  ON public.customers (phone)
  WHERE phone_verified = true AND phone IS NOT NULL AND btrim(phone) <> '';

-- Server-only OTP verification table (accessed exclusively via service_role in Edge Functions)
CREATE TABLE IF NOT EXISTS public.whatsapp_signup_otps (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  phone_e164 text NOT NULL,
  otp_hash text NOT NULL,
  verification_token_hash text,
  attempts integer NOT NULL DEFAULT 0,
  resend_count integer NOT NULL DEFAULT 1,
  last_sent_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone NOT NULL,
  verified_at timestamp with time zone,
  consumed_at timestamp with time zone,
  request_ip text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS whatsapp_signup_otps_phone_created_idx
  ON public.whatsapp_signup_otps (phone_e164, created_at DESC);

CREATE INDEX IF NOT EXISTS whatsapp_signup_otps_ip_created_idx
  ON public.whatsapp_signup_otps (request_ip, created_at DESC);

ALTER TABLE public.whatsapp_signup_otps ENABLE ROW LEVEL SECURITY;

-- Explicitly revoke direct client access; Edge Function uses service_role
REVOKE ALL ON TABLE public.whatsapp_signup_otps FROM anon, authenticated;
