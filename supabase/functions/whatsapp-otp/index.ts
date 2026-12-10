import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-client-info, apikey'
};

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const VERIFIED_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes to complete signup after OTP verify
const MAX_OTP_ATTEMPTS = 5;
const MAX_SENDS_PER_PHONE_PER_HOUR = 5;
const MAX_SENDS_PER_IP_PER_HOUR = 10;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

function normalizePhoneE164(raw: string): string | null {
  const cleaned = String(raw || '').replace(/[\s\-()]/g, '').trim();
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  if (/^91[6-9]\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

function generateSixDigitOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const num = 100000 + (arr[0] % 900000);
  return String(num);
}

function generateToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getClientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for') || '';
  if (xff) return xff.split(',')[0].trim();
  return req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || 'unknown';
}

async function findExistingVerifiedPhone(
  adminClient: ReturnType<typeof createClient>,
  phoneE164: string
): Promise<boolean> {
  const digits10 = phoneE164.startsWith('+91') ? phoneE164.slice(3) : phoneE164.replace(/^\+/, '');
  const { data } = await adminClient
    .from('customers')
    .select('id')
    .eq('phone_verified', true)
    .or(`phone.eq.${phoneE164},phone.eq.${digits10}`)
    .limit(1);
  return Array.isArray(data) && data.length > 0;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ success: false, error: 'Server configuration error.' }, 500);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const otpSecret = Deno.env.get('WHATSAPP_OTP_SECRET') || serviceRoleKey;
  const waPhoneNumberId = (Deno.env.get('WHATSAPP_PHONE_NUMBER_ID') || '').trim();
  const waAccessToken = (Deno.env.get('WHATSAPP_ACCESS_TOKEN') || '').trim();
  const waTemplateName = (Deno.env.get('WHATSAPP_OTP_TEMPLATE_NAME') || '').trim();
  const waTemplateLang = (Deno.env.get('WHATSAPP_OTP_TEMPLATE_LANG') || 'en_US').trim();

  let body: Record<string, any>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON request body.' }, 400);
  }

  const action = String(body.action || '').trim();
  const clientIp = getClientIp(req);

  // ---------------------------------------------------------------------------
  // ACTION 1: SEND OTP (New Customer Signup Only)
  // ---------------------------------------------------------------------------
  if (action === 'send-otp') {
    if (!waPhoneNumberId || !waAccessToken || !waTemplateName) {
      return jsonResponse(
        {
          success: false,
          code: 'WHATSAPP_NOT_CONFIGURED',
          error:
            'WhatsApp Cloud API is not activated yet on the server. Missing Phone Number ID, Permanent Access Token, or Approved Authentication Template.'
        },
        503
      );
    }

    const phoneE164 = normalizePhoneE164(body.phone || '');
    if (!phoneE164) {
      return jsonResponse(
        { success: false, error: 'Please enter a valid 10-digit Indian mobile number (or E.164 number).' },
        400
      );
    }

    // Prevent duplicate verified phone numbers
    const alreadyExists = await findExistingVerifiedPhone(adminClient, phoneE164);
    if (alreadyExists) {
      return jsonResponse(
        {
          success: false,
          code: 'PHONE_ALREADY_REGISTERED',
          error: 'An account with this verified mobile number already exists. Please sign in instead.'
        },
        409
      );
    }

    const nowMs = Date.now();
    const oneHourAgoIso = new Date(nowMs - 60 * 60 * 1000).toISOString();

    // Check 60s resend cooldown and hourly per-phone rate limit
    const { data: recentPhoneOtps } = await adminClient
      .from('whatsapp_signup_otps')
      .select('id, last_sent_at, resend_count, created_at')
      .eq('phone_e164', phoneE164)
      .gte('created_at', oneHourAgoIso)
      .order('created_at', { ascending: false });

    if (Array.isArray(recentPhoneOtps) && recentPhoneOtps.length > 0) {
      const latest = recentPhoneOtps[0];
      const elapsedMs = nowMs - new Date(latest.last_sent_at).getTime();
      if (elapsedMs < RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
        return jsonResponse(
          {
            success: false,
            code: 'RESEND_COOLDOWN',
            retryAfterSeconds,
            error: `Please wait ${retryAfterSeconds} seconds before requesting another OTP.`
          },
          429
        );
      }

      if (recentPhoneOtps.length >= MAX_SENDS_PER_PHONE_PER_HOUR) {
        return jsonResponse(
          {
            success: false,
            code: 'RATE_LIMITED',
            error: 'Too many OTP requests for this mobile number. Please try again after 1 hour.'
          },
          429
        );
      }
    }

    // Hourly IP rate limit
    if (clientIp && clientIp !== 'unknown') {
      const { count: ipCount } = await adminClient
        .from('whatsapp_signup_otps')
        .select('id', { count: 'exact', head: true })
        .eq('request_ip', clientIp)
        .gte('created_at', oneHourAgoIso);

      if ((ipCount || 0) >= MAX_SENDS_PER_IP_PER_HOUR) {
        return jsonResponse(
          {
            success: false,
            code: 'RATE_LIMITED',
            error: 'Too many OTP requests from this network. Please try again later.'
          },
          429
        );
      }
    }

    // Invalidate any previous unconsumed OTPs for this phone so only the latest OTP is valid
    await adminClient
      .from('whatsapp_signup_otps')
      .update({ consumed_at: new Date(nowMs).toISOString() })
      .eq('phone_e164', phoneE164)
      .is('consumed_at', null);

    const otp = generateSixDigitOtp();
    const otpHash = await sha256Hex(`${phoneE164}:${otp}:${otpSecret}`);
    const expiresAtIso = new Date(nowMs + OTP_EXPIRY_MS).toISOString();

    const { data: insertedRow, error: insertErr } = await adminClient
      .from('whatsapp_signup_otps')
      .insert([
        {
          phone_e164: phoneE164,
          otp_hash: otpHash,
          attempts: 0,
          resend_count: (recentPhoneOtps?.length || 0) + 1,
          last_sent_at: new Date(nowMs).toISOString(),
          expires_at: expiresAtIso,
          request_ip: clientIp
        }
      ])
      .select('id')
      .single();

    if (insertErr || !insertedRow?.id) {
      return jsonResponse({ success: false, error: 'Failed to initialize OTP verification.' }, 500);
    }

    // Deliver OTP via Meta WhatsApp Cloud API using approved Authentication Template
    const waRecipient = phoneE164.replace(/^\+/, '');
    const waPayload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: waRecipient,
      type: 'template',
      template: {
        name: waTemplateName,
        language: { code: waTemplateLang },
        components: [
          {
            type: 'body',
            parameters: [{ type: 'text', text: otp }]
          },
          {
            type: 'button',
            sub_type: 'url',
            index: '0',
            parameters: [{ type: 'text', text: otp }]
          }
        ]
      }
    };

    try {
      const waRes = await fetch(`https://graph.facebook.com/v21.0/${waPhoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waAccessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(waPayload)
      });

      const waData = await waRes.json().catch(() => ({}));
      if (!waRes.ok || !waData?.messages?.[0]?.id) {
        // Mark row consumed so a failed delivery cannot be guessed
        await adminClient
          .from('whatsapp_signup_otps')
          .update({ consumed_at: new Date().toISOString() })
          .eq('id', insertedRow.id);

        const metaErr = waData?.error?.message || 'WhatsApp Cloud API rejected OTP delivery.';
        console.error('Meta WhatsApp Cloud API error:', waData);
        return jsonResponse(
          {
            success: false,
            code: 'WHATSAPP_DELIVERY_FAILED',
            error: `WhatsApp OTP delivery failed: ${metaErr}`
          },
          502
        );
      }

      return jsonResponse({
        success: true,
        phoneE164,
        expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
        cooldownSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
        messageId: waData.messages[0].id
      });
    } catch (netErr: any) {
      await adminClient
        .from('whatsapp_signup_otps')
        .update({ consumed_at: new Date().toISOString() })
        .eq('id', insertedRow.id);
      return jsonResponse(
        { success: false, error: netErr?.message || 'Network error contacting Meta WhatsApp Cloud API.' },
        502
      );
    }
  }

  // ---------------------------------------------------------------------------
  // ACTION 2: VERIFY OTP
  // ---------------------------------------------------------------------------
  if (action === 'verify-otp') {
    const phoneE164 = normalizePhoneE164(body.phone || '');
    const otp = String(body.otp || '').replace(/\D/g, '').trim();

    if (!phoneE164) {
      return jsonResponse({ success: false, error: 'Invalid mobile number.' }, 400);
    }
    if (!/^\d{6}$/.test(otp)) {
      return jsonResponse({ success: false, error: 'Please enter the 6-digit WhatsApp OTP.' }, 400);
    }

    const { data: otpRow } = await adminClient
      .from('whatsapp_signup_otps')
      .select('*')
      .eq('phone_e164', phoneE164)
      .is('consumed_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!otpRow) {
      return jsonResponse(
        { success: false, code: 'OTP_NOT_FOUND', error: 'No active OTP found. Please request a new code.' },
        400
      );
    }

    if (otpRow.verified_at) {
      return jsonResponse(
        { success: false, code: 'OTP_ALREADY_USED', error: 'This OTP has already been verified. Please request a new one if needed.' },
        400
      );
    }

    if (Date.now() > new Date(otpRow.expires_at).getTime()) {
      await adminClient
        .from('whatsapp_signup_otps')
        .update({ consumed_at: new Date().toISOString() })
        .eq('id', otpRow.id);
      return jsonResponse(
        { success: false, code: 'OTP_EXPIRED', error: 'This OTP has expired (5-minute limit). Please request a new OTP.' },
        400
      );
    }

    if ((otpRow.attempts || 0) >= MAX_OTP_ATTEMPTS) {
      await adminClient
        .from('whatsapp_signup_otps')
        .update({ consumed_at: new Date().toISOString() })
        .eq('id', otpRow.id);
      return jsonResponse(
        {
          success: false,
          code: 'MAX_ATTEMPTS_EXCEEDED',
          error: 'Maximum 5 incorrect attempts reached. Please request a new OTP.'
        },
        429
      );
    }

    const expectedHash = await sha256Hex(`${phoneE164}:${otp}:${otpSecret}`);
    if (!timingSafeEqualHex(expectedHash, otpRow.otp_hash)) {
      const nextAttempts = (otpRow.attempts || 0) + 1;
      const updates: Record<string, unknown> = { attempts: nextAttempts };
      if (nextAttempts >= MAX_OTP_ATTEMPTS) {
        updates.consumed_at = new Date().toISOString();
      }
      await adminClient.from('whatsapp_signup_otps').update(updates).eq('id', otpRow.id);

      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
      return jsonResponse(
        {
          success: false,
          code: remaining === 0 ? 'MAX_ATTEMPTS_EXCEEDED' : 'INVALID_OTP',
          attemptsRemaining: remaining,
          error:
            remaining === 0
              ? 'Maximum 5 incorrect attempts reached. Please request a new OTP.'
              : `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
        },
        400
      );
    }

    const verificationToken = generateToken();
    const verificationTokenHash = await sha256Hex(`${otpRow.id}:${verificationToken}:${otpSecret}`);

    const { error: verErr } = await adminClient
      .from('whatsapp_signup_otps')
      .update({
        verified_at: new Date().toISOString(),
        verification_token_hash: verificationTokenHash
      })
      .eq('id', otpRow.id)
      .is('verified_at', null);

    if (verErr) {
      return jsonResponse({ success: false, error: 'Failed to finalize OTP verification.' }, 500);
    }

    return jsonResponse({
      success: true,
      verified: true,
      phoneE164,
      verificationToken
    });
  }

  // ---------------------------------------------------------------------------
  // ACTION 3: COMPLETE SIGNUP (Create Supabase user only after OTP verified)
  // ---------------------------------------------------------------------------
  if (action === 'complete-signup') {
    const phoneE164 = normalizePhoneE164(body.phone || '');
    const verificationToken = String(body.verificationToken || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.name || '').trim();

    if (!phoneE164 || !verificationToken) {
      return jsonResponse({ success: false, error: 'WhatsApp phone verification is required before signup.' }, 400);
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ success: false, error: 'Please provide a valid email address.' }, 400);
    }
    if (!fullName) {
      return jsonResponse({ success: false, error: 'Please provide your full name.' }, 400);
    }
    if (password.length < 8) {
      return jsonResponse({ success: false, error: 'Password must be at least 8 characters.' }, 400);
    }

    // Find verified, unconsumed OTP record
    const { data: otpRow } = await adminClient
      .from('whatsapp_signup_otps')
      .select('*')
      .eq('phone_e164', phoneE164)
      .not('verified_at', 'is', null)
      .is('consumed_at', null)
      .order('verified_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!otpRow || !otpRow.verification_token_hash) {
      return jsonResponse(
        { success: false, error: 'WhatsApp OTP verification not found or already used. Please verify again.' },
        400
      );
    }

    if (Date.now() - new Date(otpRow.verified_at).getTime() > VERIFIED_TOKEN_TTL_MS) {
      await adminClient
        .from('whatsapp_signup_otps')
        .update({ consumed_at: new Date().toISOString() })
        .eq('id', otpRow.id);
      return jsonResponse(
        { success: false, error: 'Verification session expired. Please verify your WhatsApp number again.' },
        400
      );
    }

    const expectedTokenHash = await sha256Hex(`${otpRow.id}:${verificationToken}:${otpSecret}`);
    if (!timingSafeEqualHex(expectedTokenHash, otpRow.verification_token_hash)) {
      return jsonResponse({ success: false, error: 'Invalid verification token.' }, 403);
    }

    // Re-check duplicate verified phone number
    const alreadyExists = await findExistingVerifiedPhone(adminClient, phoneE164);
    if (alreadyExists) {
      return jsonResponse(
        {
          success: false,
          code: 'PHONE_ALREADY_REGISTERED',
          error: 'An account with this verified mobile number already exists. Please sign in instead.'
        },
        409
      );
    }

    // Atomically consume the verification record so it cannot be reused
    const { data: consumedRows } = await adminClient
      .from('whatsapp_signup_otps')
      .update({ consumed_at: new Date().toISOString() })
      .eq('id', otpRow.id)
      .is('consumed_at', null)
      .select('id');

    if (!Array.isArray(consumedRows) || consumedRows.length === 0) {
      return jsonResponse({ success: false, error: 'Verification token has already been used.' }, 409);
    }

    // Create the verified Supabase Auth user (no Supabase confirmation email sent!)
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        name: fullName,
        full_name: fullName,
        phone: phoneE164,
        phone_verified: true
      }
    });

    if (createErr || !created?.user?.id) {
      const msg = (createErr?.message || '').toLowerCase();
      if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
        return jsonResponse(
          { success: false, error: 'An account with this email already exists. Please sign in instead.' },
          409
        );
      }
      return jsonResponse(
        { success: false, error: createErr?.message || 'Unable to create account.' },
        400
      );
    }

    // Sync public.customers with verified phone number
    await adminClient.from('customers').upsert(
      [
        {
          id: created.user.id,
          auth_user_id: created.user.id,
          full_name: fullName,
          email,
          phone: phoneE164,
          phone_verified: true,
          phone_verified_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ],
      { onConflict: 'auth_user_id' }
    );

    return jsonResponse({
      success: true,
      userId: created.user.id,
      email,
      phoneE164
    });
  }

  return jsonResponse({ success: false, error: 'Unsupported action.' }, 400);
});
