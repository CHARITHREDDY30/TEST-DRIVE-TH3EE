-- Drop the redundant 6-argument overload of commit_coupon_redemption because
-- the 11-argument version already has DEFAULT NULL on parameters 7-11, making
-- 6-argument positional calls ambiguous in PostgreSQL.
DROP FUNCTION IF EXISTS public.commit_coupon_redemption(uuid, text, text, uuid, text, numeric);
