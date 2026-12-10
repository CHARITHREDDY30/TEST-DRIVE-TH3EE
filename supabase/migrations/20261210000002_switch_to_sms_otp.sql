-- Safely remove unused WhatsApp OTP verification table while preserving
-- customers.phone_verified, customers.phone_verified_at, and customers_verified_phone_unique_idx
-- for Supabase Phone Auth (SMS OTP) duplicate prevention.

DROP TABLE IF EXISTS public.whatsapp_signup_otps;
