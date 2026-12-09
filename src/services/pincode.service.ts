/**
 * PIN Code Service for TH3EE.IN
 * ─────────────────────────────────────────────────────────────────────────────
 * Resolves Indian 6-digit PIN codes to geographic coordinates and calculates
 * the distance from Tirupati, Andhra Pradesh, India.
 *
 * Resolution pipeline:
 *   1. Prefer InsForge edge function (`razorpay-checkout` action `calculate-delivery`)
 *      so frontend and backend share 100% identical geocoding, routing, and CSP safety.
 *   2. Fall back to client-side Nominatim / api.postalpincode.in + OSRM / Haversine
 *      when edge function is unavailable.
 *   3. Cache results in-memory and in sessionStorage to avoid redundant requests.
 *
 * Origin: Tirupati, Andhra Pradesh, India
 *   Latitude:  13.6288° N
 *   Longitude: 79.4192° E
 */

import { isInsForgeConfigured } from '../lib/insforge';
import { supabaseUrl, supabaseAnonKey } from '../lib/supabase';

export interface PincodeInfo {
  pincode: string;
  postOfficeName: string;
  district: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
  distanceType?: 'road' | 'estimated';
  valid: boolean;
  error?: string;
}

export interface PincodeResult {
  success: boolean;
  data?: PincodeInfo;
  error?: string;
}

const TIRUPATI_LAT = 13.6288;
const TIRUPATI_LNG = 79.4192;
const CACHE_STORAGE_KEY = 'th3ee_pincode_cache_v3';

// In-memory cache
const pincodeCache = new Map<string, PincodeInfo>();

// Hydrate cache from sessionStorage if available
try {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    const raw = window.sessionStorage.getItem(CACHE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (v && typeof v === 'object') {
            pincodeCache.set(k, v as PincodeInfo);
          }
        }
      }
    }
  }
} catch { }

function saveToCache(pin: string, info: PincodeInfo): void {
  pincodeCache.set(pin, info);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const obj: Record<string, PincodeInfo> = {};
      pincodeCache.forEach((v, k) => {
        obj[k] = v;
      });
      window.sessionStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
    }
  } catch { }
}

// District-level centroids used as fallback if Nominatim has no postcode polygon
const DISTRICT_COORDS: Record<string, [number, number]> = {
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

function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) *
    Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function findFallbackCoords(candidates: string[], state: string): [number, number] | null {
  for (const rawCandidate of candidates) {
    const district = (rawCandidate || '').trim();
    if (!district) continue;

    const exactDistrict = DISTRICT_COORDS[district];
    if (exactDistrict) return exactDistrict;

    for (const key of Object.keys(DISTRICT_COORDS)) {
      if (
        district.toLowerCase().includes(key.toLowerCase()) ||
        key.toLowerCase().includes(district.toLowerCase())
      ) {
        return DISTRICT_COORDS[key];
      }
    }
  }

  const stateCapitals: Record<string, string> = {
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

  const capital = stateCapitals[state];
  if (capital && DISTRICT_COORDS[capital]) {
    return DISTRICT_COORDS[capital];
  }
  return null;
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRoadDistanceKm(destLat: number, destLng: number): Promise<number | null> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${TIRUPATI_LNG},${TIRUPATI_LAT};${destLng},${destLat}?overview=false`;
    const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 5000);
    if (!res.ok) return null;
    const data = await res.json();
    const meters = data?.routes?.[0]?.distance;
    if (typeof meters === 'number' && !isNaN(meters) && meters >= 0) {
      return Math.round((meters / 1000) * 10) / 10;
    }
  } catch { }
  return null;
}

async function lookupViaNominatim(cleanPin: string): Promise<{
  lat: number;
  lng: number;
  postOfficeName: string;
  district: string;
  state: string;
} | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?postalcode=${cleanPin}&country=India&format=json&addressdetails=1&limit=1`;
    const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 6000);
    if (!res.ok) return null;
    const list = await res.json();
    if (!Array.isArray(list) || list.length === 0) return null;

    const item = list[0];
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    if (isNaN(lat) || isNaN(lng)) return null;

    const addr = item.address || {};
    const district =
      addr.city ||
      addr.town ||
      addr.state_district ||
      addr.county ||
      addr.suburb ||
      '';
    const state = addr.state || '';
    const postOfficeName = addr.suburb || addr.neighbourhood || addr.village || addr.town || '';

    return { lat, lng, postOfficeName, district, state };
  } catch {
    return null;
  }
}

async function geocodeViaPhoton(
  query: string,
  options: { requirePostcode?: string; expectedState?: string } = {}
): Promise<{
  lat: number;
  lng: number;
  postOfficeName: string;
  district: string;
  state: string;
} | null> {
  try {
    const res = await fetchWithTimeout(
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

async function lookupViaPostalPincode(cleanPin: string): Promise<{
  lat: number | null;
  lng: number | null;
  postOfficeName: string;
  district: string;
  state: string;
  notFound?: boolean;
} | null> {
  try {
    const res = await fetchWithTimeout(
      `https://api.postalpincode.in/pincode/${cleanPin}`,
      { headers: { Accept: 'application/json' } },
      7000
    );
    if (!res.ok) return null;
    const json = await res.json();
    if (!Array.isArray(json) || json.length === 0) return null;

    const result = json[0];
    if (result.Status === 'Error' || result.Status === 'False' || !Array.isArray(result.PostOffice) || result.PostOffice.length === 0) {
      return { lat: null, lng: null, postOfficeName: '', district: '', state: '', notFound: true };
    }

    const po = result.PostOffice[0];
    const district = po.Division || po.District || '';
    const state = po.State || '';
    const postOfficeName = po.Name || '';

    let lat: number | null = null;
    let lng: number | null = null;
    if (po.Latitude && po.Longitude && !isNaN(parseFloat(po.Latitude)) && !isNaN(parseFloat(po.Longitude))) {
      lat = parseFloat(po.Latitude);
      lng = parseFloat(po.Longitude);
    } else {
      const localityQuery = [po.Name, po.Block && po.Block !== 'NA' ? po.Block : po.Division, po.State, 'India']
        .filter(Boolean)
        .join(', ');
      const areaQuery = [po.Block && po.Block !== 'NA' ? po.Block : po.Division, po.State, 'India']
        .filter(Boolean)
        .join(', ');

      const locHit =
        (await geocodeViaPhoton(localityQuery, { expectedState: po.State })) ||
        (areaQuery !== localityQuery ? await geocodeViaPhoton(areaQuery, { expectedState: po.State }) : null);

      if (locHit) {
        lat = locHit.lat;
        lng = locHit.lng;
      } else {
        const coords = findFallbackCoords([po.Name, po.Block, po.Division, po.District], state);
        if (coords) {
          [lat, lng] = coords;
        }
      }
    }

    return { lat, lng, postOfficeName, district, state };
  } catch {
    return null;
  }
}

export const pincodeService = {
  /**
   * Validate and resolve a 6-digit Indian PIN code to location + distance from Tirupati.
   * Results are cached in-memory and in sessionStorage.
   */
  async lookupPincode(pincode: string): Promise<PincodeResult> {
    const clean = (pincode || '').replace(/\D/g, '').trim();

    if (!clean || !/^[1-9]\d{5}$/.test(clean)) {
      return {
        success: false,
        error: 'Please enter a valid 6-digit Indian PIN code.'
      };
    }

    if (pincodeCache.has(clean)) {
      return { success: true, data: pincodeCache.get(clean)! };
    }

    // 1. Primary: Server-authoritative edge function lookup (avoids browser CORS/CSP and auth lock issues)
    if (isInsForgeConfigured()) {
      try {
        const res = await fetchWithTimeout(
          `${supabaseUrl}/functions/v1/razorpay-checkout`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: supabaseAnonKey,
              Authorization: `Bearer ${supabaseAnonKey}`
            },
            body: JSON.stringify({
              action: 'calculate-delivery',
              pincode: clean,
              subtotal: 0
            })
          },
          10000
        );
        const data = await res.json().catch(() => null);

        if (res.ok && data && data.success && typeof data.distanceKm === 'number') {
          const info: PincodeInfo = {
            pincode: clean,
            postOfficeName: data.postOfficeName || '',
            district: data.district || '',
            state: data.state || '',
            latitude: typeof data.latitude === 'number' ? data.latitude : null,
            longitude: typeof data.longitude === 'number' ? data.longitude : null,
            distanceKm: data.distanceKm,
            distanceType: data.distanceType === 'estimated' ? 'estimated' : 'road',
            valid: true
          };
          saveToCache(clean, info);
          return { success: true, data: info };
        }

        // If the backend explicitly confirmed the PIN doesn't exist
        if (data && data.success === false && data.error && data.error.includes('not found')) {
          return { success: false, error: data.error };
        }
      } catch {
        // Fall through to direct browser lookup
      }
    }

    // 2. Fallback: Direct client-side Nominatim / Photon + PostalPincode + OSRM/Haversine
    const [nomResult, photonResult] = await Promise.all([
      lookupViaNominatim(clean),
      geocodeViaPhoton(`${clean} India`, { requirePostcode: clean })
    ]);
    const exactHit = nomResult || photonResult;

    let lat: number | null = exactHit?.lat ?? null;
    let lng: number | null = exactHit?.lng ?? null;
    let postOfficeName = exactHit?.postOfficeName ?? '';
    let district = exactHit?.district ?? '';
    let state = exactHit?.state ?? '';

    if (lat === null || lng === null) {
      const postalResult = await lookupViaPostalPincode(clean);
      if (!postalResult || postalResult.notFound) {
        return {
          success: false,
          error: `PIN code ${clean} was not found or is unserviceable. Please check and re-enter.`
        };
      }
      lat = postalResult.lat;
      lng = postalResult.lng;
      postOfficeName = postalResult.postOfficeName || postOfficeName;
      district = postalResult.district || district;
      state = postalResult.state || state;
    }

    if (lat === null || lng === null) {
      return {
        success: false,
        error: `Unable to determine geographical distance for PIN code ${clean}. Please verify the PIN code.`
      };
    }

    // Calculate road distance via OSRM, falling back to Haversine if OSRM is unavailable
    let distanceType: 'road' | 'estimated' = 'road';
    let distanceKm = await fetchRoadDistanceKm(lat, lng);
    if (distanceKm === null) {
      distanceKm = Math.round(haversineDistanceKm(TIRUPATI_LAT, TIRUPATI_LNG, lat, lng) * 10) / 10;
      distanceType = 'estimated';
    }

    const info: PincodeInfo = {
      pincode: clean,
      postOfficeName,
      district,
      state,
      latitude: lat,
      longitude: lng,
      distanceKm,
      distanceType,
      valid: true
    };

    saveToCache(clean, info);
    return { success: true, data: info };
  },

  clearCache(): void {
    pincodeCache.clear();
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(CACHE_STORAGE_KEY);
      }
    } catch { }
  },

  computeDistanceFromTirupati(lat: number, lng: number): number {
    return Math.round(haversineDistanceKm(TIRUPATI_LAT, TIRUPATI_LNG, lat, lng) * 10) / 10;
  },

  formatDistance(km: number | null): string {
    if (km === null) return 'Unknown';
    if (km < 1) return 'Less than 1 km';
    return `${km.toLocaleString('en-IN')} km`;
  }
};

export default pincodeService;
