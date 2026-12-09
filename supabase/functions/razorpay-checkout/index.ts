import { createClient } from 'npm:@supabase/supabase-js@2';

interface OrderItemInput {
  productId?: string;
  variantId?: string;
  productName: string;
  variantTitle: string;
  sku?: string;
  unitPrice: number;
  quantity: number;
  imageUrl?: string;
  category?: string;
  subcategory?: string;
  universeId?: string;
}

interface CreateOrderPayload {
  action: 'create-order';
  customerId?: string;
  customerEmail?: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: Record<string, any>;
  items: OrderItemInput[];
  subtotal: number;
  discountAmount?: number;
  shippingAmount?: number;
  totalAmount: number;
  couponCode?: string;
  appliedCoupons?: string[];
  guestToken?: string;
  attributionSource?: string;
  // Distance-based delivery validation fields
  deliveryDistanceKm?: number | null;
  deliveryPincodeInfo?: {
    district?: string;
    state?: string;
    distanceKm?: number | null;
  } | null;
}

interface VerifyPaymentPayload {
  action: 'verify-payment';
  orderId: string;
  orderNumber: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  amount?: number;
}

/**
 * Constant-time HMAC-SHA256 signature verification to prevent timing attacks.
 */
async function verifyHmacSha256(data: string, signature: string, secret: string): Promise<boolean> {
  if (!data || !signature || !secret) return false;
  try {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    const msgData = encoder.encode(data);

    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, msgData);
    const signatureArray = Array.from(new Uint8Array(signatureBuffer));
    const expectedSignature = signatureArray.map((b) => b.toString(16).padStart(2, '0')).join('');

    if (expectedSignature.length !== signature.length) return false;
    let mismatch = 0;
    for (let i = 0; i < expectedSignature.length; i++) {
      mismatch |= expectedSignature.charCodeAt(i) ^ signature.charCodeAt(i);
    }
    return mismatch === 0;
  } catch (err) {
    console.error('HMAC verification error:', err);
    return false;
  }
}

const FREE_DELIVERY_THRESHOLD = 1499;
const TIRUPATI_LAT = 13.6288;
const TIRUPATI_LNG = 79.4192;

interface ServerPincodeResolution {
  pincode: string;
  postOfficeName: string;
  district: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
  distanceType?: 'road' | 'estimated';
}

const serverPincodeCache = new Map<string, ServerPincodeResolution>();

const DISTRICT_COORDS_SERVER: Record<string, [number, number]> = {
  'Tirupati': [13.6288, 79.4192],
  'Tirupati (Urban)': [13.6288, 79.4192],
  'Tirupati (Rural)': [13.6120, 79.4150],
  'Tiruchanoor': [13.6075, 79.4488],
  'Chandragiri': [13.5843, 79.3167],
  'Renigunta': [13.6512, 79.5050],
  'Srikalahasti': [13.7498, 79.7037],
  'Yerpedu': [13.6797, 79.6054],
  'Puttur': [13.4419, 79.5531],
  'Pakala': [13.4539, 79.1190],
  'Nagari': [13.3204, 79.5858],
  'Pileru': [13.6552, 78.9477],
  'Madanapalle': [13.5503, 78.5029],
  'Chittoor': [13.2172, 79.1003],
  'Kadapa': [14.4673, 78.8242],
  'Anantapur': [14.6819, 77.6006],
  'Nellore': [14.4426, 79.9865],
  'Kurnool': [15.8281, 78.0373],
  'Vijayawada': [16.5062, 80.6480],
  'Visakhapatnam': [17.6868, 83.2185],
  'Guntur': [16.3067, 80.4365],
  'Hyderabad': [17.3850, 78.4867],
  'Secunderabad': [17.4399, 78.4983],
  'Warangal': [17.9784, 79.5941],
  'Chennai': [13.0827, 80.2707],
  'Coimbatore': [11.0168, 76.9558],
  'Madurai': [9.9252, 78.1198],
  'Trichy': [10.7905, 78.7047],
  'Salem': [11.6643, 78.1460],
  'Vellore': [12.9165, 79.1325],
  'Bengaluru': [12.9716, 77.5946],
  'Bangalore': [12.9716, 77.5946],
  'Mysuru': [12.2958, 76.6394],
  'Mangaluru': [12.8698, 74.8428],
  'Hubli': [15.3647, 75.1240],
  'Thiruvananthapuram': [8.5241, 76.9366],
  'Ernakulam': [9.9312, 76.2673],
  'Kozhikode': [11.2588, 75.7804],
  'Mumbai': [19.0760, 72.8777],
  'Pune': [18.5204, 73.8567],
  'Nagpur': [21.1458, 79.0882],
  'Nashik': [19.9975, 73.7898],
  'Delhi': [28.6139, 77.2090],
  'New Delhi': [28.6139, 77.2090],
  'Gurgaon': [28.4595, 77.0266],
  'Noida': [28.5355, 77.3910],
  'Jaipur': [26.9124, 75.7873],
  'Ahmedabad': [23.0225, 72.5714],
  'Surat': [21.1702, 72.8311],
  'Bhopal': [23.2599, 77.4126],
  'Indore': [22.7196, 75.8577],
  'Kolkata': [22.5726, 88.3639],
  'Bhubaneswar': [20.2961, 85.8245],
  'Lucknow': [26.8467, 80.9462],
  'Agra': [27.1767, 78.0081],
  'Kanpur': [26.4499, 80.3319],
  'Chandigarh': [30.7333, 76.7794],
  'Ludhiana': [30.9010, 75.8573],
  'Amritsar': [31.6340, 74.8723],
  'Patna': [25.5941, 85.1376],
  'Guwahati': [26.1445, 91.7362],
  'Srinagar': [34.0837, 74.7973],
  'Jammu': [32.7266, 74.8570],
};

const STATE_CAPITALS_SERVER: Record<string, string> = {
  'Andhra Pradesh': 'Vijayawada',
  'Telangana': 'Hyderabad',
  'Tamil Nadu': 'Chennai',
  'Karnataka': 'Bengaluru',
  'Kerala': 'Thiruvananthapuram',
  'Maharashtra': 'Mumbai',
  'Delhi': 'Delhi',
  'Rajasthan': 'Jaipur',
  'Gujarat': 'Ahmedabad',
  'Madhya Pradesh': 'Bhopal',
  'West Bengal': 'Kolkata',
  'Odisha': 'Bhubaneswar',
  'Uttar Pradesh': 'Lucknow',
  'Punjab': 'Chandigarh',
  'Haryana': 'Chandigarh',
  'Bihar': 'Patna',
  'Assam': 'Guwahati',
  'Jammu & Kashmir': 'Srinagar',
  'Jammu and Kashmir': 'Srinagar',
};

function haversineKmServer(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) *
    Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

async function fetchWithTimeoutServer(url: string, options: RequestInit = {}, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function geocodePhotonServer(
  query: string,
  options: { requirePostcode?: string; expectedState?: string } = {}
): Promise<{ lat: number; lng: number; postOfficeName: string; district: string; state: string } | null> {
  try {
    const res = await fetchWithTimeoutServer(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5`,
      { headers: { Accept: 'application/json' } },
      5500
    );
    if (!res.ok) return null;
    const data = await res.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    for (const f of features) {
      const props = f?.properties || {};
      if (props.countrycode && props.countrycode !== 'IN') continue;
      if (options.requirePostcode) {
        const matchesPin = props.postcode === options.requirePostcode || props.name === options.requirePostcode;
        if (!matchesPin) continue;
      }
      if (options.expectedState && props.state) {
        const s1 = String(props.state).toLowerCase();
        const s2 = options.expectedState.toLowerCase();
        if (!s1.includes(s2) && !s2.includes(s1)) continue;
      }
      const coords = f?.geometry?.coordinates;
      if (Array.isArray(coords) && coords.length >= 2) {
        const lng = Number(coords[0]);
        const lat = Number(coords[1]);
        if (!isNaN(lat) && !isNaN(lng)) {
          return {
            lat,
            lng,
            postOfficeName: props.locality || props.district || (props.name !== options.requirePostcode ? props.name : '') || '',
            district: props.city || props.county || props.state_district || '',
            state: props.state || ''
          };
        }
      }
    }
  } catch { }
  return null;
}

function lookupCentroidServer(candidates: string[], state: string): [number, number] | null {
  for (const candidate of candidates) {
    const clean = (candidate || '').trim();
    if (!clean) continue;
    if (DISTRICT_COORDS_SERVER[clean]) return DISTRICT_COORDS_SERVER[clean];
    for (const k of Object.keys(DISTRICT_COORDS_SERVER)) {
      if (clean.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(clean.toLowerCase())) {
        return DISTRICT_COORDS_SERVER[k];
      }
    }
  }
  if (state && STATE_CAPITALS_SERVER[state]) {
    return DISTRICT_COORDS_SERVER[STATE_CAPITALS_SERVER[state]] || null;
  }
  return null;
}

async function resolvePincodeServer(pincode: string): Promise<ServerPincodeResolution | null> {
  const cleanPin = (pincode || '').replace(/\D/g, '').trim();
  if (!/^[1-9]\d{5}$/.test(cleanPin)) {
    return null;
  }

  if (serverPincodeCache.has(cleanPin)) {
    return serverPincodeCache.get(cleanPin)!;
  }

  let lat: number | null = null;
  let lng: number | null = null;
  let postOfficeName = '';
  let district = '';
  let state = '';

  // 1. Primary: Try Photon (cloud-friendly OSM geocoder) + Nominatim in parallel for exact PIN coordinates
  const [photonPin, nomPin] = await Promise.all([
    geocodePhotonServer(`${cleanPin} India`, { requirePostcode: cleanPin }),
    (async () => {
      try {
        const nomRes = await fetchWithTimeoutServer(
          `https://nominatim.openstreetmap.org/search?postalcode=${cleanPin}&country=India&format=json&addressdetails=1&limit=1`,
          {
            headers: {
              Accept: 'application/json',
              'User-Agent': 'TH3EE-Storefront/1.0 (checkout@th3ee.in)'
            }
          },
          5000
        );
        if (!nomRes.ok) return null;
        const nomList = await nomRes.json();
        if (!Array.isArray(nomList) || nomList.length === 0) return null;
        const item = nomList[0];
        const pLat = parseFloat(item.lat);
        const pLng = parseFloat(item.lon);
        if (isNaN(pLat) || isNaN(pLng)) return null;
        const addr = item.address || {};
        return {
          lat: pLat,
          lng: pLng,
          district: addr.city || addr.town || addr.state_district || addr.county || '',
          state: addr.state || '',
          postOfficeName: addr.suburb || addr.neighbourhood || addr.village || addr.town || ''
        };
      } catch {
        return null;
      }
    })()
  ]);

  const exactHit = nomPin || photonPin;
  if (exactHit) {
    lat = exactHit.lat;
    lng = exactHit.lng;
    postOfficeName = exactHit.postOfficeName || postOfficeName;
    district = exactHit.district || district;
    state = exactHit.state || state;
  }

  // 2. Fallback / metadata enrichment: api.postalpincode.in + locality geocoding via Photon
  if (lat === null || lng === null || !postOfficeName || !district) {
    try {
      const res = await fetchWithTimeoutServer(
        `https://api.postalpincode.in/pincode/${cleanPin}`,
        { headers: { Accept: 'application/json' } },
        6000
      );
      if (res.ok) {
        const json = await res.json();
        const entry = Array.isArray(json) ? json[0] : null;
        if (entry && entry.Status !== 'Error' && Array.isArray(entry.PostOffice) && entry.PostOffice.length > 0) {
          const po = entry.PostOffice[0];
          postOfficeName = postOfficeName || po.Name || '';
          district = district || po.Division || po.District || '';
          state = state || po.State || '';

          if (lat === null || lng === null) {
            if (po.Latitude && po.Longitude && !isNaN(parseFloat(po.Latitude)) && !isNaN(parseFloat(po.Longitude))) {
              lat = parseFloat(po.Latitude);
              lng = parseFloat(po.Longitude);
            } else {
              // Geocode the actual Post Office / Block / Division before ever falling back to District centroid
              const localityQuery = [po.Name, po.Block && po.Block !== 'NA' ? po.Block : po.Division, po.State, 'India']
                .filter(Boolean)
                .join(', ');
              const areaQuery = [po.Block && po.Block !== 'NA' ? po.Block : po.Division, po.State, 'India']
                .filter(Boolean)
                .join(', ');

              const locHit =
                (await geocodePhotonServer(localityQuery, { expectedState: po.State })) ||
                (areaQuery !== localityQuery ? await geocodePhotonServer(areaQuery, { expectedState: po.State }) : null);

              if (locHit) {
                lat = locHit.lat;
                lng = locHit.lng;
              } else {
                const coords = lookupCentroidServer(
                  [po.Name, po.Block, po.Division, po.District],
                  po.State || state
                );
                if (coords) {
                  [lat, lng] = coords;
                }
              }
            }
          }
        }
      }
    } catch { }
  }

  if (lat === null || lng === null) {
    return null;
  }

  // 3. Road distance via OSRM, fallback to Haversine
  let distanceType: 'road' | 'estimated' = 'road';
  let distanceKm: number | null = null;
  try {
    const osrmRes = await fetchWithTimeoutServer(
      `https://router.project-osrm.org/route/v1/driving/${TIRUPATI_LNG},${TIRUPATI_LAT};${lng},${lat}?overview=false`,
      { headers: { Accept: 'application/json' } },
      5000
    );
    if (osrmRes.ok) {
      const osrmData = await osrmRes.json();
      const meters = osrmData?.routes?.[0]?.distance;
      if (typeof meters === 'number' && !isNaN(meters) && meters >= 0) {
        distanceKm = Math.round((meters / 1000) * 10) / 10;
      }
    }
  } catch { }

  if (distanceKm === null) {
    distanceKm = haversineKmServer(TIRUPATI_LAT, TIRUPATI_LNG, lat, lng);
    distanceType = 'estimated';
  }

  const resolved: ServerPincodeResolution = {
    pincode: cleanPin,
    postOfficeName,
    district,
    state,
    latitude: lat,
    longitude: lng,
    distanceKm,
    distanceType
  };

  serverPincodeCache.set(cleanPin, resolved);
  return resolved;
}

function getExpectedShippingFeeServer(subtotal: number, distanceKm: number | null): { fee: number; isFree: boolean; ruleName: string } {
  if (subtotal >= FREE_DELIVERY_THRESHOLD) {
    return { fee: 0, isFree: true, ruleName: 'Free Delivery' };
  }
  if (distanceKm === null || isNaN(distanceKm) || distanceKm < 0) {
    return { fee: 0, isFree: false, ruleName: 'Unavailable' };
  }

  const slabs = [
    { max: 50, fee: 49, name: '0–50 km' },
    { max: 150, fee: 79, name: '51–150 km' },
    { max: 550, fee: 99, name: '151–550 km' },
    { max: 800, fee: 149, name: '551–800 km' },
    { max: 1000, fee: 199, name: '801–1,000 km' },
  ];

  for (const slab of slabs) {
    if (distanceKm <= slab.max) {
      return { fee: slab.fee, isFree: false, ruleName: slab.name };
    }
  }

  return { fee: 249, isFree: false, ruleName: '1,001+ km' };
}

function getDeliveryEtaServer(distanceKm: number | null): string {
  if (distanceKm === null || isNaN(distanceKm) || distanceKm < 0) {
    return 'Estimated Delivery: 2–5 Business Days';
  }
  if (distanceKm <= 60) {
    const istHourStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      hour12: false
    }).format(new Date());
    const istHour = parseInt(istHourStr, 10);
    if (!isNaN(istHour) && istHour < 10) {
      return 'Same-Day Delivery (Ordered before 10:00 AM IST)';
    }
    return 'Next-Day Delivery (Orders placed after 10:00 AM IST)';
  }
  if (distanceKm <= 200) return 'Estimated Delivery: 2 – 3 Days';
  if (distanceKm <= 550) return 'Estimated Delivery: 3 – 4 Days';
  if (distanceKm <= 1000) return 'Estimated Delivery: 4 – 6 Days';
  return 'Estimated Delivery: 5 – 7 Days';
}

Deno.serve(async (req: Request): Promise<Response> => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-client-info, apikey, x-razorpay-signature'
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    const userToken = authHeader ? authHeader.replace('Bearer ', '') : null;

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY') || '';

    // Read Razorpay credentials from InsForge project secrets.
    // Prioritize LIVE keys when RAZORPAY_MODE=live or when live keys are configured (unless RAZORPAY_MODE=test).
    const rawMode = (Deno.env.get('RAZORPAY_MODE') || '').trim().toLowerCase();
    const liveKeyId = Deno.env.get('RAZORPAY_LIVE_KEY_ID') || '';
    const liveKeySecret = Deno.env.get('RAZORPAY_LIVE_KEY_SECRET') || '';
    const useLive = rawMode === 'live' || (rawMode !== 'test' && Boolean(liveKeyId && liveKeySecret));

    const razorpayKeyId = useLive
      ? (liveKeyId || Deno.env.get('RAZORPAY_KEY_ID') || Deno.env.get('VITE_RAZORPAY_KEY_ID') || '')
      : (Deno.env.get('RAZORPAY_TEST_KEY_ID') || Deno.env.get('RAZORPAY_KEY_ID') || Deno.env.get('VITE_RAZORPAY_KEY_ID') || '');

    const razorpayKeySecret = useLive
      ? (liveKeySecret || Deno.env.get('RAZORPAY_KEY_SECRET') || '')
      : (Deno.env.get('RAZORPAY_TEST_KEY_SECRET') || Deno.env.get('RAZORPAY_KEY_SECRET') || '');

    const razorpayWebhookSecret = useLive
      ? (Deno.env.get('RAZORPAY_LIVE_WEBHOOK_SECRET') || Deno.env.get('RAZORPAY_WEBHOOK_SECRET') || razorpayKeySecret)
      : (Deno.env.get('RAZORPAY_TEST_WEBHOOK_SECRET') || Deno.env.get('RAZORPAY_WEBHOOK_SECRET') || razorpayKeySecret);

    const client = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: authHeader ? { Authorization: authHeader } : {} }
    });

    const rawBody = await req.text();
    let body: any = {};
    if (rawBody.trim()) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        return new Response(
          JSON.stringify({ error: 'Invalid JSON payload format' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // --------------------------------------------------------------------------
    // ACTION: RAZORPAY WEBHOOK (Automated Asynchronous Event Processing)
    // --------------------------------------------------------------------------
    const rzpWebhookSignature = req.headers.get('x-razorpay-signature');
    const isWebhookRequest = Boolean(rzpWebhookSignature || body.action === 'webhook' || body.event);

    if (isWebhookRequest) {
      const signatureToVerify = rzpWebhookSignature || body.signature;

      if (!razorpayWebhookSecret) {
        console.error('Webhook signing secret not configured');
        return new Response(
          JSON.stringify({ error: 'Webhook secret not configured on server' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Verify webhook HMAC-SHA256 signature using the raw payload
      const isSignatureValid = await verifyHmacSha256(rawBody, signatureToVerify || '', razorpayWebhookSecret);
      if (!isSignatureValid) {
        console.warn('Invalid Razorpay webhook signature received');
        return new Response(
          JSON.stringify({ error: 'Invalid webhook signature' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const eventType = body.event || '';
      console.log(`Verified Razorpay webhook event received: ${eventType}`);

      // Handle payment.captured or order.paid
      if (eventType === 'payment.captured' || eventType === 'order.paid') {
        const paymentEntity = body?.payload?.payment?.entity || {};
        const orderEntity = body?.payload?.order?.entity || {};

        const razorpayPaymentId = paymentEntity.id || '';
        const razorpayOrderId = paymentEntity.order_id || orderEntity.id || '';
        const paymentAmount = Number(paymentEntity.amount || orderEntity.amount_paid || 0) / 100;

        const customOrderId =
          paymentEntity.notes?.order_id ||
          orderEntity.notes?.order_id ||
          null;

        const customOrderNumber =
          paymentEntity.notes?.order_number ||
          orderEntity.notes?.order_number ||
          orderEntity.receipt ||
          null;

        // Idempotency: Check if order is already marked paid
        let orderQuery = client.from('orders').select('id, order_number, payment_status');
        if (customOrderId) {
          orderQuery = orderQuery.eq('id', customOrderId);
        } else if (customOrderNumber) {
          orderQuery = orderQuery.eq('order_number', customOrderNumber);
        } else if (razorpayOrderId) {
          orderQuery = orderQuery.eq('razorpay_order_id', razorpayOrderId);
          // Check payments table for existing provider_order_id
          const { data: existingPayment } = await client
            .from('payments')
            .select('order_id, status')
            .eq('provider_order_id', razorpayOrderId)
            .maybeSingle();

          if (existingPayment?.status === 'paid') {
            return new Response(
              JSON.stringify({ success: true, message: 'Payment already processed (idempotent).' }),
              { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        }

        const { data: existingOrder } = await orderQuery.maybeSingle();
        if (existingOrder && existingOrder.payment_status === 'paid') {
          return new Response(
            JSON.stringify({ success: true, message: 'Order is already marked as paid (idempotent).' }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Execute atomic confirmation
        try {
          const targetId = existingOrder?.id || customOrderId || '00000000-0000-0000-0000-000000000000';
          const targetNumber = existingOrder?.order_number || customOrderNumber || '';

          await client.rpc('confirm_order_payment', {
            p_order_id: targetId,
            p_order_number: targetNumber,
            p_payment_id: razorpayPaymentId,
            p_provider_order_id: razorpayOrderId,
            p_amount: paymentAmount
          });

          return new Response(
            JSON.stringify({ success: true, message: 'Payment confirmed via webhook.' }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        } catch (wbErr: any) {
          console.error('Webhook confirm error:', wbErr);
          return new Response(
            JSON.stringify({ error: wbErr.message || 'Failed to confirm payment via webhook' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      // Handle payment.failed
      if (eventType === 'payment.failed') {
        const paymentEntity = body?.payload?.payment?.entity || {};
        const customOrderId = paymentEntity.notes?.order_id || null;
        const customOrderNumber = paymentEntity.notes?.order_number || null;

        if (customOrderId || customOrderNumber) {
          let updateQuery = client
            .from('orders')
            .update({ payment_status: 'failed', updated_at: new Date().toISOString() });

          if (customOrderId) updateQuery = updateQuery.eq('id', customOrderId);
          else if (customOrderNumber) updateQuery = updateQuery.eq('order_number', customOrderNumber);

          await updateQuery;
        }

        return new Response(
          JSON.stringify({ success: true, message: 'Recorded payment failure.' }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Other events acknowledged
      return new Response(
        JSON.stringify({ success: true, message: `Event ${eventType} acknowledged.` }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // --------------------------------------------------------------------------
    // ACTION: CALCULATE DELIVERY (Server-Authoritative PIN & Distance Lookup)
    // --------------------------------------------------------------------------
    if (body.action === 'calculate-delivery') {
      const cleanPin = String(body.pincode || '').replace(/\D/g, '').trim();
      const subtotal = Number(body.subtotal) || 0;

      if (!/^[1-9]\d{5}$/.test(cleanPin)) {
        return new Response(
          JSON.stringify({ success: false, error: 'Please enter a valid 6-digit Indian PIN code.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const resolved = await resolvePincodeServer(cleanPin);
      if (!resolved || resolved.distanceKm === null) {
        return new Response(
          JSON.stringify({
            success: false,
            error: `PIN code ${cleanPin} was not found or is unserviceable. Please check and re-enter.`
          }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const feeInfo = getExpectedShippingFeeServer(subtotal, resolved.distanceKm);
      return new Response(
        JSON.stringify({
          success: true,
          ...resolved,
          shippingAmount: feeInfo.fee,
          isFree: feeInfo.isFree,
          appliedRuleName: feeInfo.ruleName,
          estimatedDelivery: getDeliveryEtaServer(resolved.distanceKm)
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // --------------------------------------------------------------------------
    // ACTION: PUBLIC COUPONS (Returns ONLY active Public coupons — never Private)
    // --------------------------------------------------------------------------
    if (body.action === 'public-coupons') {
      const { data: pubCoupons, error: pubErr } = await client.rpc('get_public_available_coupons', {
        p_items: Array.isArray(body.items) ? body.items : [],
        p_subtotal: Number(body.subtotal) || 0,
        p_customer_id: body.customerId || null,
        p_customer_email: body.customerEmail ? String(body.customerEmail).trim().toLowerCase() : null,
        p_guest_token: body.guestToken || null
      });
      if (pubErr) {
        return new Response(
          JSON.stringify({ success: false, coupons: [], error: pubErr.message }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ success: true, coupons: Array.isArray(pubCoupons) ? pubCoupons : [] }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // --------------------------------------------------------------------------
    // ACTION: VALIDATE COUPON (Validates Public & Private codes server-side)
    // --------------------------------------------------------------------------
    if (body.action === 'validate-coupon') {
      const { data: valRes, error: valErr } = await client.rpc('validate_coupon_for_cart', {
        p_coupon_code: String(body.couponCode || ''),
        p_items: Array.isArray(body.items) ? body.items : [],
        p_subtotal: Number(body.subtotal) || 0,
        p_customer_id: body.customerId || null,
        p_customer_email: body.customerEmail ? String(body.customerEmail).trim().toLowerCase() : null,
        p_guest_token: body.guestToken || null,
        p_already_applied_codes: Array.isArray(body.alreadyAppliedCodes) ? body.alreadyAppliedCodes : []
      });
      if (valErr) {
        return new Response(
          JSON.stringify({ valid: false, error: valErr.message || 'Validation failed' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify(valRes || { valid: false, error: 'Invalid coupon code.' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // --------------------------------------------------------------------------
    // ACTION: CREATE ORDER (Client-Initiated Checkout Flow)
    // --------------------------------------------------------------------------
    if (body.action === 'create-order') {
      const payload = body as CreateOrderPayload;

      if (!razorpayKeyId || !razorpayKeySecret) {
        return new Response(
          JSON.stringify({ error: 'Razorpay payment gateway credentials are not configured on the server.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Validate compulsory fields
      if (!payload.customerName || !payload.customerPhone || !payload.shippingAddress) {
        return new Response(
          JSON.stringify({ error: 'Missing required customer delivery information' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (!Array.isArray(payload.items) || payload.items.length === 0) {
        return new Response(
          JSON.stringify({ error: 'Bag cannot be empty' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Ensure Razorpay credentials exist on backend
      if (!razorpayKeyId || !razorpayKeySecret) {
        return new Response(
          JSON.stringify({
            error:
              'Razorpay Test credentials are not configured on the backend. Please configure RAZORPAY_TEST_KEY_ID and RAZORPAY_TEST_KEY_SECRET in InsForge project secrets.'
          }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Re-verify calculations server-side
      const calculatedSubtotal = payload.items.reduce(
        (sum, it) => sum + (Number(it.unitPrice) || 0) * (Number(it.quantity) || 1),
        0
      );
      const clientDiscount = Number(payload.discountAmount) || 0;
      const clientShipping = Number(payload.shippingAmount) || 0;

      // ── Server-side PIN code distance resolution & delivery fee validation ────
      const rawPin = String(payload.shippingAddress?.pincode || '');
      const serverPinLookup = calculatedSubtotal >= FREE_DELIVERY_THRESHOLD
        ? null
        : await resolvePincodeServer(rawPin);

      const resolvedDistanceKm = serverPinLookup?.distanceKm !== undefined && serverPinLookup?.distanceKm !== null
        ? serverPinLookup.distanceKm
        : (typeof payload.deliveryDistanceKm === 'number' && !isNaN(payload.deliveryDistanceKm)
          ? payload.deliveryDistanceKm
          : null);

      if (calculatedSubtotal < FREE_DELIVERY_THRESHOLD && resolvedDistanceKm === null) {
        return new Response(
          JSON.stringify({
            error: 'Unable to calculate delivery charges for this PIN code. Please enter a valid 6-digit Indian PIN code.'
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const serverFeeResult = getExpectedShippingFeeServer(calculatedSubtotal, resolvedDistanceKm);
      const serverExpectedShipping = serverFeeResult.fee;
      const clientDistanceKm = resolvedDistanceKm;

      const shippingMismatch =
        (calculatedSubtotal >= FREE_DELIVERY_THRESHOLD && clientShipping !== 0) ||
        Math.abs(serverExpectedShipping - clientShipping) > 1;

      if (shippingMismatch) {
        console.warn(
          `Delivery fee mismatch: client sent ₹${clientShipping}, ` +
          `server expected ₹${serverExpectedShipping} for ${clientDistanceKm}km distance (PIN ${rawPin})`
        );
        return new Response(
          JSON.stringify({
            error: `Delivery charge mismatch. Expected ₹${serverExpectedShipping} for your location. Please refresh and try again.`
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const shipping = serverExpectedShipping;

      const orderNumber = `TH3EE-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const reservationExpiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

      const itemsSummary = payload.items
        .map((it) => `${it.productName} (${it.variantTitle}) x${it.quantity}`)
        .join(', ');

      const orderId = crypto.randomUUID();

      // Validate and resolve customer_id BEFORE coupon validation so customer limits apply accurately
      let validCustomerId: string | null = null;
      if (payload.customerId) {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.customerId);
        if (isUuid) {
          try {
            const { data: rpcCustId, error: rpcErr } = await client.rpc('ensure_customer', {
              p_user_id: payload.customerId,
              p_name: payload.customerName.trim() || 'Customer',
              p_email: payload.customerEmail ? payload.customerEmail.trim().toLowerCase() : null,
              p_phone: payload.customerPhone ? payload.customerPhone.trim() : null
            });

            if (!rpcErr && rpcCustId) {
              validCustomerId = rpcCustId;
            } else {
              const { data: cust } = await client
                .from('customers')
                .select('id')
                .or(`id.eq.${payload.customerId},auth_user_id.eq.${payload.customerId}`)
                .maybeSingle();

              if (cust && cust.id) {
                validCustomerId = cust.id;
              } else {
                validCustomerId = payload.customerId;
              }
            }
          } catch (cErr) {
            console.warn('Customer verification in function note:', cErr);
            validCustomerId = payload.customerId;
          }
        }
      }

      // ── Authoritative Server-Side Coupon Validation & Discount Calculation ─────
      // Supports single couponCode or stacked appliedCoupons (string[] or { code }[]); never trusts client discountAmount.
      const normalizedCodes: string[] = Array.isArray(payload.appliedCoupons) && payload.appliedCoupons.length > 0
        ? payload.appliedCoupons
            .map((c: any) => (typeof c === 'string' ? c : c?.code || ''))
            .map((s: string) => s.trim().toUpperCase())
            .filter(Boolean)
        : (payload.couponCode
            ? String(payload.couponCode).split(/[+,]/).map((c) => c.trim().toUpperCase()).filter(Boolean)
            : []);

      let serverDiscount = 0;
      let totalEligibleAmount = calculatedSubtotal;
      const couponBreakdown: Record<string, { discount: number; eligibleAmount: number }> = {};

      if (normalizedCodes.length > 0) {
        const verifiedCodes: string[] = [];
        const rpcItems = payload.items.map((it) => ({
          product_id: it.productId || '',
          sku: it.sku || '',
          quantity: Number(it.quantity) || 1,
          unit_price: Number(it.unitPrice) || 0,
          category: it.category || '',
          subcategory: it.subcategory || '',
          universe_id: it.universeId || ''
        }));

        let firstEligibleAmount: number | null = null;
        for (const code of normalizedCodes) {
          const { data: couponCheck, error: cErr } = await client.rpc('validate_coupon_for_cart', {
            p_coupon_code: code,
            p_items: rpcItems,
            p_subtotal: calculatedSubtotal,
            p_customer_id: validCustomerId,
            p_customer_email: payload.customerEmail ? payload.customerEmail.trim().toLowerCase() : null,
            p_guest_token: payload.guestToken || null,
            p_already_applied_codes: verifiedCodes
          });

          if (cErr || !couponCheck || !couponCheck.valid) {
            const errMsg = couponCheck?.error || cErr?.message || `Invalid coupon code: ${code}`;
            return new Response(
              JSON.stringify({
                error: errMsg,
                already_redeemed: couponCheck?.already_redeemed || false
              }),
              { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          const codeDisc = Number(couponCheck.discount_amount || 0);
          const codeElig = Number(couponCheck.eligible_amount ?? calculatedSubtotal);
          if (firstEligibleAmount === null) firstEligibleAmount = codeElig;
          serverDiscount += codeDisc;
          couponBreakdown[code] = { discount: codeDisc, eligibleAmount: codeElig };
          verifiedCodes.push(code);
        }

        serverDiscount = Math.min(calculatedSubtotal, Math.round(serverDiscount));
        if (firstEligibleAmount !== null) {
          totalEligibleAmount = firstEligibleAmount;
        }
      }

      if (Math.abs(serverDiscount - clientDiscount) > 1) {
        return new Response(
          JSON.stringify({
            error: `Discount mismatch detected. Expected ₹${serverDiscount}. Please re-apply your coupon and try again.`
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const discount = serverDiscount;
      const expectedTotal = Math.max(0, calculatedSubtotal - discount + shipping);

      if (Math.abs(expectedTotal - payload.totalAmount) > 1) {
        return new Response(
          JSON.stringify({ error: 'Price mismatch detected. Please review your cart.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // 1. Insert order into InsForge Database
      const shippingAddressWithDelivery = {
        ...payload.shippingAddress,
        // Store delivery & coupon attribution metadata for server-side commit
        _delivery_distance_km: clientDistanceKm ?? null,
        _delivery_pricing_basis: calculatedSubtotal >= FREE_DELIVERY_THRESHOLD
          ? `Free delivery threshold (subtotal >= ₹${FREE_DELIVERY_THRESHOLD})`
          : clientDistanceKm !== null
            ? `${serverPinLookup?.distanceType === 'estimated' ? 'Estimated' : 'Road'} distance ${clientDistanceKm}km from Tirupati, AP`
            : 'Unavailable',
        _delivery_pincode_district: serverPinLookup?.district ?? payload.deliveryPincodeInfo?.district ?? null,
        _delivery_pincode_state: serverPinLookup?.state ?? payload.deliveryPincodeInfo?.state ?? null,
        _guest_token: payload.guestToken || null,
        _coupon_attribution_source: payload.attributionSource || null,
        _coupon_eligible_amount: normalizedCodes.length > 0 ? totalEligibleAmount : null,
        _coupon_breakdown: normalizedCodes.length > 0 ? couponBreakdown : null
      };

      const orderRow = {
        id: orderId,
        order_number: orderNumber,
        customer_id: validCustomerId,
        customer_name: payload.customerName.trim(),
        customer_phone: payload.customerPhone.trim(),
        customer_email: payload.customerEmail ? payload.customerEmail.trim().toLowerCase() : null,
        shipping_address: shippingAddressWithDelivery,
        subtotal: calculatedSubtotal,
        discount_amount: discount,
        shipping_amount: shipping,
        total_amount: expectedTotal,
        order_status: 'pending',
        payment_status: 'pending',
        coupon_code: normalizedCodes.length > 0 ? normalizedCodes.join(', ') : null,
        reservation_expires_at: reservationExpiresAt,
        admin_notes: itemsSummary,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const { error: orderErr } = await client
        .from('orders')
        .insert([orderRow]);

      if (orderErr) {
        console.error('Database order creation error:', orderErr);
        return new Response(
          JSON.stringify({ error: orderErr?.message || 'Failed to initialize order record.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // 2. Insert order items
      const isUuid = (val?: string) => Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));
      const itemRows = payload.items.map((it) => {
        let size = '';
        let colorName = '';
        if (it.variantTitle) {
          const parts = it.variantTitle.split('/').map((s) => s.trim());
          if (parts.length >= 2) {
            colorName = parts[0];
            size = parts[1];
          } else {
            size = it.variantTitle;
          }
        }
        const validProdId = isUuid(it.productId) ? it.productId : null;
        const validVarId = isUuid(it.variantId) ? it.variantId : null;
        const lineTotal = Number(it.unitPrice || 0) * Number(it.quantity || 1);

        return {
          order_id: orderId,
          product_id: validProdId,
          variant_id: validVarId,
          product_name: it.productName,
          sku: it.sku || (it.productId && !validProdId ? it.productId : null),
          size: size || null,
          color_name: colorName || null,
          variant_title: it.variantTitle,
          unit_price: Number(it.unitPrice || 0),
          quantity: Number(it.quantity || 1),
          image_url: it.imageUrl || null,
          line_total: lineTotal,
          subtotal: lineTotal
        };
      });

      try {
        await client.from('order_items').insert(itemRows);
      } catch (itErr) {
        console.warn('Order items insert note:', itErr);
      }

      // 3. Record initial tracking event
      try {
        await client.rpc('record_order_tracking_event', {
          p_order_id: orderId,
          p_status: 'order_placed',
          p_title: 'Order Placed',
          p_message: 'Your order was successfully registered with TH3EE Atelier.'
        });
      } catch (trackErr) {
        console.warn('Initial tracking event note:', trackErr);
      }

      // 4. Create Razorpay Payment Order with official Razorpay API
      const authString = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);
      const amountInPaise = Math.round(expectedTotal * 100);

      try {
        const rzpRes = await fetchWithTimeoutServer(
          'https://api.razorpay.com/v1/orders',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Basic ${authString}`
            },
            body: JSON.stringify({
              amount: amountInPaise,
              currency: 'INR',
              receipt: orderNumber,
              notes: {
                order_id: orderId,
                order_number: orderNumber,
                customer_name: payload.customerName,
                customer_phone: payload.customerPhone
              }
            })
          },
          12000
        );

        if (!rzpRes.ok) {
          const errJson = await rzpRes.json().catch(() => ({}));
          const errMsg = errJson?.error?.description || 'Razorpay order creation rejected by gateway.';
          console.error('Razorpay API Error:', errMsg);
          try {
            await client
              .from('orders')
              .update({ payment_status: 'failed', order_status: 'cancelled', updated_at: new Date().toISOString() })
              .eq('id', orderId);
          } catch {}
          return new Response(
            JSON.stringify({
              error: `Razorpay Error: ${errMsg}`,
              details: errJson?.error?.code
            }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const rzpData = await rzpRes.json();
        const razorpayOrderId = rzpData.id;

        // Persist razorpay_order_id on the order row for webhook reconciliation
        try {
          await client
            .from('orders')
            .update({ razorpay_order_id: razorpayOrderId, updated_at: new Date().toISOString() })
            .eq('id', orderId);
        } catch {}

        return new Response(
          JSON.stringify({
            success: true,
            orderId: orderId,
            orderNumber: orderNumber,
            razorpayOrderId: razorpayOrderId,
            amount: amountInPaise,
            currency: 'INR',
            keyId: razorpayKeyId,
            mode: useLive ? 'live' : 'test',
            isMock: false,
            hasCredentials: true
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } catch (networkErr: any) {
        console.error('Network error connecting to Razorpay API:', networkErr);
        return new Response(
          JSON.stringify({ error: `Network error connecting to Razorpay: ${networkErr.message}` }),
          { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // --------------------------------------------------------------------------
    // ACTION: CREATE CUSTOM ORDER (Creates real Razorpay order for custom apparel quote)
    // --------------------------------------------------------------------------
    if (body.action === 'create-custom-order') {
      if (!razorpayKeyId || !razorpayKeySecret) {
        return new Response(
          JSON.stringify({ error: 'Razorpay payment gateway credentials are not configured on the server.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const amountInRupees = Number(body.amount || 0);
      const amountInPaise = Math.round(amountInRupees * 100);
      if (amountInPaise < 100) {
        return new Response(
          JSON.stringify({ error: 'Invalid payable amount for custom order.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const receipt = String(body.requestNumber || `CUSTOM-${Date.now()}`).slice(0, 40);
      const authString = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${authString}`
        },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: 'INR',
          receipt,
          notes: {
            custom_request_id: String(body.requestId || ''),
            request_number: receipt
          }
        })
      });
      if (!rzpRes.ok) {
        const errJson = await rzpRes.json().catch(() => ({}));
        return new Response(
          JSON.stringify({ error: errJson?.error?.description || 'Failed to create Razorpay order for custom quote.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const rzpData = await rzpRes.json();
      return new Response(
        JSON.stringify({
          success: true,
          razorpayOrderId: rzpData.id,
          amount: amountInPaise,
          currency: 'INR',
          keyId: razorpayKeyId,
          mode: useLive ? 'live' : 'test'
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // --------------------------------------------------------------------------
    // ACTION: VERIFY PAYMENT (Client-Completed Checkout Callback)
    // --------------------------------------------------------------------------
    if (body.action === 'verify-payment') {
      const payload = body as VerifyPaymentPayload;
      const { orderId, orderNumber, razorpayOrderId, razorpayPaymentId, razorpaySignature } = payload;

      if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        return new Response(
          JSON.stringify({ error: 'Missing required payment verification parameters' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (!razorpayKeySecret) {
        return new Response(
          JSON.stringify({ error: 'Payment signing secret is not configured on server' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Official Razorpay HMAC-SHA256 signature verification
      const textToSign = `${razorpayOrderId}|${razorpayPaymentId}`;
      const isVerified = await verifyHmacSha256(textToSign, razorpaySignature, razorpayKeySecret);

      if (!isVerified) {
        console.warn(`Payment signature verification failed for order ${orderNumber} (${orderId})`);
        await client
          .from('orders')
          .update({ payment_status: 'failed', updated_at: new Date().toISOString() })
          .eq('id', orderId);

        try {
          await client.rpc('record_order_tracking_event', {
            p_order_id: orderId,
            p_status: 'payment_failed',
            p_title: 'Payment Failed',
            p_message: 'Payment verification was unsuccessful. Please retry payment or contact support.'
          });
        } catch { }

        return new Response(
          JSON.stringify({ success: false, verified: false, error: 'Payment signature verification failed' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Atomic confirmation via confirm_order_payment RPC
      try {
        const { data: rpcRes, error: rpcErr } = await client.rpc('confirm_order_payment', {
          p_order_id: orderId,
          p_order_number: orderNumber || '',
          p_payment_id: razorpayPaymentId,
          p_provider_order_id: razorpayOrderId,
          p_amount: Number(payload.amount || 0)
        });

        if (rpcErr || rpcRes === false) {
          console.error('confirm_order_payment RPC error:', rpcErr);
          await client
            .from('orders')
            .update({
              payment_status: 'paid',
              order_status: 'confirmed',
              delivery_status: 'Order confirmed',
              razorpay_order_id: razorpayOrderId,
              razorpay_payment_id: razorpayPaymentId,
              updated_at: new Date().toISOString()
            })
            .eq('id', orderId);
        }
      } catch (confirmEx) {
        console.error('Error confirming order payment in function:', confirmEx);
        await client
          .from('orders')
          .update({
            payment_status: 'paid',
            order_status: 'confirmed',
            delivery_status: 'Order confirmed',
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: razorpayPaymentId,
            updated_at: new Date().toISOString()
          })
          .eq('id', orderId);
      }

      return new Response(
        JSON.stringify({
          success: true,
          verified: true,
          orderId: orderId,
          orderNumber: orderNumber,
          paymentId: razorpayPaymentId
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: `Unknown action: ${body.action}` }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || 'Internal server error in payment processor' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
