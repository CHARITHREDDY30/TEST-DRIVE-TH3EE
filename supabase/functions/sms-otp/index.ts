import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-client-info, apikey'
};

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

  let body: Record<string, any>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON request body.' }, 400);
  }

  const action = String(body.action || '').trim();

  // ---------------------------------------------------------------------------
  // ACTION: CHECK PHONE AVAILABILITY (Before sending SMS OTP for new signup)
  // ---------------------------------------------------------------------------
  if (action === 'check-phone') {
    const phoneE164 = normalizePhoneE164(body.phone || '');
    if (!phoneE164) {
      return jsonResponse(
        { success: false, error: 'Please enter a valid 10-digit Indian mobile number (or E.164 number).' },
        400
      );
    }

    const digits10 = phoneE164.startsWith('+91') ? phoneE164.slice(3) : phoneE164.replace(/^\+/, '');
    const { data: existingCust } = await adminClient
      .from('customers')
      .select('id')
      .eq('phone_verified', true)
      .or(`phone.eq.${phoneE164},phone.eq.${digits10}`)
      .limit(1);

    if (Array.isArray(existingCust) && existingCust.length > 0) {
      return jsonResponse(
        {
          success: false,
          available: false,
          code: 'PHONE_ALREADY_REGISTERED',
          error: 'An account with this verified mobile number already exists. Please sign in instead.'
        },
        409
      );
    }

    // Also check if email already exists in customers
    const cleanEmail = String(body.email || '').trim().toLowerCase();
    if (cleanEmail) {
      const { data: existingEmail } = await adminClient
        .from('customers')
        .select('id')
        .eq('email', cleanEmail)
        .limit(1);
      if (Array.isArray(existingEmail) && existingEmail.length > 0) {
        return jsonResponse(
          {
            success: false,
            available: false,
            code: 'EMAIL_ALREADY_REGISTERED',
            error: 'An account with this email already exists. Please sign in instead.'
          },
          409
        );
      }
    }

    return jsonResponse({
      success: true,
      available: true,
      phoneE164
    });
  }

  // ---------------------------------------------------------------------------
  // ACTION: SYNC VERIFIED PHONE CUSTOMER RECORD (After Supabase verifyOtp)
  // ---------------------------------------------------------------------------
  if (action === 'sync-verified-customer') {
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
    }

    const { data: userData, error: userErr } = await adminClient.auth.getUser(token);
    if (userErr || !userData?.user?.id) {
      return jsonResponse({ success: false, error: 'Invalid session.' }, 401);
    }

    const user = userData.user;
    const phoneE164 = normalizePhoneE164(body.phone || user.phone || '');
    const cleanName = String(body.name || user.user_metadata?.name || 'Customer').trim();
    const cleanEmail = String(body.email || user.email || '').trim().toLowerCase() || null;

    if (!phoneE164) {
      return jsonResponse({ success: false, error: 'Verified phone number missing.' }, 400);
    }

    const { error: upsertErr } = await adminClient.from('customers').upsert(
      [
        {
          id: user.id,
          auth_user_id: user.id,
          full_name: cleanName,
          email: cleanEmail,
          phone: phoneE164,
          phone_verified: true,
          phone_verified_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ],
      { onConflict: 'auth_user_id' }
    );

    if (upsertErr) {
      return jsonResponse({ success: false, error: upsertErr.message }, 400);
    }

    return jsonResponse({ success: true, userId: user.id, phoneE164 });
  }

  return jsonResponse({ success: false, error: 'Unsupported action.' }, 400);
});
