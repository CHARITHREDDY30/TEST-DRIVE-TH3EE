import type { DeliverySettings, DeliveryPricingRule, DeliveryInfo } from '../types/store';
import { insforge, isInsForgeConfigured } from '../lib/insforge';

const LOCAL_STORAGE_DELIVERY_KEY = 'th3ee_delivery_settings';

/**
 * TH3EE.IN Delivery Pricing Configuration
 * ─────────────────────────────────────────────────────────────────────────────
 * Origin: Tirupati, Andhra Pradesh, India.
 * Distance is Haversine (great-circle, estimated) from Tirupati to customer PIN.
 *
 * FREE DELIVERY: Orders with subtotal ≥ ₹1,499 always get free delivery.
 *
 * PRICING SLABS (when subtotal < ₹1,499):
 *   0 – 50 km    →  ₹49
 *   51 – 500 km  →  ₹99
 *   501 – 1,000  →  ₹149
 *   1,001–1,500  →  ₹200
 *   1,501–2,000  →  ₹249
 *   2,001–2,500  →  ₹299
 *   2,501–3,000  →  ₹349
 *   > 3,000 km   →  Next applicable slab (extends at ₹349 + ₹49 per extra 500 km)
 *
 * When no PIN code has been verified yet, the default ₹49 is shown as a
 * placeholder. The final charge is calculated and locked server-side.
 */
export const DEFAULT_DELIVERY_SETTINGS: DeliverySettings = {
  defaultFee: 49,                 // Base fallback rate when distance is unavailable
  distanceUnit: 'km',
  distancePricingEnabled: true,   // Always ON for TH3EE Tirupati distance slabs
  freeDeliveryThreshold: 1499,    // Orders >= ₹1,499 qualify for FREE delivery
  maxServiceableDistanceKm: 0,    // 0 = all-India (extended slabs apply > 3,000 km)
  allowManualOverrides: true,
  pricingRules: [
    {
      id: 'rule-local-0-50',
      name: 'Local / South India Band (0–50 km)',
      minDistanceKm: 0,
      maxDistanceKm: 50,
      fee: 49,
      isEnabled: true
    },
    {
      id: 'rule-regional-51-500',
      name: 'South India Regional Band (51–500 km)',
      minDistanceKm: 50.01,
      maxDistanceKm: 500,
      fee: 99,
      isEnabled: true
    },
    {
      id: 'rule-mid-501-1000',
      name: 'Mid-Country Band (501–1,000 km)',
      minDistanceKm: 500.01,
      maxDistanceKm: 1000,
      fee: 149,
      isEnabled: true
    },
    {
      id: 'rule-north-1001-1500',
      name: 'North India Band (1,001–1,500 km)',
      minDistanceKm: 1000.01,
      maxDistanceKm: 1500,
      fee: 200,
      isEnabled: true
    },
    {
      id: 'rule-far-1501-2000',
      name: 'Far North Band (1,501–2,000 km)',
      minDistanceKm: 1500.01,
      maxDistanceKm: 2000,
      fee: 249,
      isEnabled: true
    },
    {
      id: 'rule-vfar-2001-2500',
      name: 'Remote Band (2,001–2,500 km)',
      minDistanceKm: 2000.01,
      maxDistanceKm: 2500,
      fee: 299,
      isEnabled: true
    },
    {
      id: 'rule-extreme-2501-3000',
      name: 'Extreme Remote Band (2,501–3,000 km)',
      minDistanceKm: 2500.01,
      maxDistanceKm: 3000,
      fee: 349,
      isEnabled: true
    }
  ],
  serviceableZones: [
    'Bangalore Urban',
    'Bangalore Rural',
    'Hyderabad',
    'Mumbai',
    'Chennai',
    'All India Express Courier'
  ]
};

export interface DeliveryCalculationResult {
  fee: number;
  isFree: boolean;
  serviceable: boolean;
  appliedRuleName: string;
  reason: string;
  distanceKm?: number;
  snapshot: {
    appliedFee: number;
    ruleId?: string;
    calculatedAt: string;
    distancePricingEnabled: boolean;
  };
}

function getLocalSettings(): DeliverySettings | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_DELIVERY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.defaultFee === 'number') {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Failed to read local delivery settings:', e);
  }
  return null;
}

function setLocalSettings(settings: DeliverySettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_DELIVERY_KEY, JSON.stringify(settings));
  } catch (e) {
    console.warn('Failed to save local delivery settings:', e);
  }
}

/**
 * Calculate the delivery fee for distances beyond 3,000 km.
 * Extends the slab structure by adding ₹49 per additional 500 km block.
 */
function calculateExtendedFee(distanceKm: number): { fee: number; ruleName: string } {
  const baseDistance = 3000;
  const baseFee = 349;
  const slabSize = 500;
  const slabIncrement = 49;

  const extraDistance = distanceKm - baseDistance;
  const extraSlabs = Math.ceil(extraDistance / slabSize);
  const fee = baseFee + extraSlabs * slabIncrement;

  return {
    fee,
    ruleName: `Extended Remote Band (>${baseDistance} km)`
  };
}

export const deliveryService = {
  async getDeliverySettings(): Promise<DeliverySettings> {
    if (isInsForgeConfigured()) {
      try {
        const { data, error } = await insforge.database
          .from('store_settings')
          .select('setting_value')
          .eq('setting_key', 'delivery_settings')
          .maybeSingle();

        if (!error && data && data.setting_value) {
          const val: DeliverySettings = data.setting_value;
          // Upgrade legacy hyperlocal settings (0-30km / disabled distance pricing) to Tirupati pan-India slabs
          if (!val.distancePricingEnabled || val.maxServiceableDistanceKm === 30) {
            setLocalSettings(DEFAULT_DELIVERY_SETTINGS);
            return DEFAULT_DELIVERY_SETTINGS;
          }
          setLocalSettings(val);
          return val;
        }
      } catch (err) {
        console.warn('InsForge delivery_settings query notice:', err);
      }
    }

    const local = getLocalSettings();
    if (local && local.distancePricingEnabled && local.maxServiceableDistanceKm !== 30) return local;

    return DEFAULT_DELIVERY_SETTINGS;
  },

  async saveDeliverySettings(settings: DeliverySettings): Promise<DeliverySettings> {
    if (!settings || typeof settings.defaultFee !== 'number') {
      throw new Error('Invalid delivery settings configuration');
    }

    setLocalSettings(settings);

    if (isInsForgeConfigured()) {
      try {
        const { error } = await insforge.database
          .from('store_settings')
          .upsert([{
            setting_key: 'delivery_settings',
            setting_value: settings,
            is_public: true,
            updated_at: new Date().toISOString()
          }], { onConflict: 'setting_key' });

        if (error) {
          console.warn('Failed to persist delivery settings to store_settings:', error.message);
        }
      } catch (err) {
        console.error('Failed to save delivery settings in InsForge:', err);
      }
    }

    return settings;
  },

  /**
   * Core delivery fee calculation.
   *
   * Priority order:
   *   1. Manual admin override (if enabled)
   *   2. Free delivery threshold (subtotal ≥ ₹1,499)
   *   3. Distance-based slab pricing (if distanceKm is provided)
   *   4. Default fee (₹49, shown before PIN is verified)
   *
   * This function is deterministic and pure — safe to call on both client
   * and server with the same inputs to guarantee consistent results.
   */
  calculateFee(
    subtotal: number,
    settings: DeliverySettings = DEFAULT_DELIVERY_SETTINGS,
    distanceKm?: number,
    _address?: Partial<DeliveryInfo>,
    manualFeeOverride?: number
  ): DeliveryCalculationResult {
    const timestamp = new Date().toISOString();
    const threshold = settings.freeDeliveryThreshold ?? 1499;

    // ── 0. Manual fee override ────────────────────────────────────────────────
    if (settings.allowManualOverrides && typeof manualFeeOverride === 'number' && manualFeeOverride >= 0) {
      return {
        fee: manualFeeOverride,
        isFree: manualFeeOverride === 0,
        serviceable: true,
        appliedRuleName: 'Manual Admin Override',
        reason: `Manually overridden fee of ₹${manualFeeOverride}`,
        distanceKm,
        snapshot: {
          appliedFee: manualFeeOverride,
          ruleId: 'manual-override',
          calculatedAt: timestamp,
          distancePricingEnabled: Boolean(settings.distancePricingEnabled)
        }
      };
    }

    // ── 1. Free delivery threshold ────────────────────────────────────────────
    if (threshold > 0 && subtotal >= threshold) {
      return {
        fee: 0,
        isFree: true,
        serviceable: true,
        appliedRuleName: 'Free Delivery',
        reason: `Order subtotal ₹${subtotal.toLocaleString('en-IN')} meets or exceeds the ₹${threshold.toLocaleString('en-IN')} free delivery threshold`,
        distanceKm,
        snapshot: {
          appliedFee: 0,
          ruleId: 'free-threshold',
          calculatedAt: timestamp,
          distancePricingEnabled: settings.distancePricingEnabled
        }
      };
    }

    // ── 2. Distance-based slab pricing ───────────────────────────────────────
    if (settings.distancePricingEnabled && typeof distanceKm === 'number' && !isNaN(distanceKm) && distanceKm >= 0) {

      // Check pricing rules (sorted by max distance ascending so decimal distances like 50.4 km
      // cleanly fall into the next slab instead of slipping between integer bounds)
      const activeRules = (settings.pricingRules || [])
        .filter(r => r.isEnabled)
        .sort((a, b) => a.maxDistanceKm - b.maxDistanceKm);

      const matched = activeRules.find(
        r => distanceKm <= r.maxDistanceKm
      );

      if (matched) {
        return {
          fee: matched.fee,
          isFree: matched.fee === 0,
          serviceable: true,
          appliedRuleName: matched.name,
          reason: `Distance ${distanceKm.toLocaleString('en-IN')} km falls in slab ${matched.minDistanceKm}–${matched.maxDistanceKm} km`,
          distanceKm,
          snapshot: {
            appliedFee: matched.fee,
            ruleId: matched.id,
            calculatedAt: timestamp,
            distancePricingEnabled: true
          }
        };
      }

      // Beyond the highest rule — extend dynamically
      const highestRule = activeRules.at(-1);
      if (highestRule && distanceKm > highestRule.maxDistanceKm) {
        const { fee: extFee, ruleName } = calculateExtendedFee(distanceKm);
        return {
          fee: extFee,
          isFree: false,
          serviceable: true,
          appliedRuleName: ruleName,
          reason: `Distance ${distanceKm.toLocaleString('en-IN')} km exceeds the highest standard slab; extended pricing applied`,
          distanceKm,
          snapshot: {
            appliedFee: extFee,
            ruleId: 'extended-remote',
            calculatedAt: timestamp,
            distancePricingEnabled: true
          }
        };
      }
    }

    // ── 3. Default fee (pre-PIN-verification placeholder) ────────────────────
    const baseFee = typeof settings.defaultFee === 'number' ? settings.defaultFee : 49;
    return {
      fee: baseFee,
      isFree: baseFee === 0,
      serviceable: true,
      appliedRuleName: 'Standard Delivery (Estimated)',
      reason: distanceKm !== undefined
        ? `Distance-based pricing unavailable; standard ₹${baseFee} applies`
        : `Enter your PIN code to get the exact delivery charge`,
      distanceKm,
      snapshot: {
        appliedFee: baseFee,
        ruleId: 'default-fee',
        calculatedAt: timestamp,
        distancePricingEnabled: Boolean(settings.distancePricingEnabled)
      }
    };
  }
};

export type DeliveryFeeOptions = {
  subtotal: number;
  settings?: DeliverySettings;
  distanceKm?: number;
  address?: Partial<DeliveryInfo>;
  manualFeeOverride?: number;
};

export function calculateDeliveryFee(options: DeliveryFeeOptions): DeliveryCalculationResult;
export function calculateDeliveryFee(
  subtotal: number,
  settings?: DeliverySettings,
  distanceKm?: number,
  address?: Partial<DeliveryInfo>,
  manualFeeOverride?: number
): DeliveryCalculationResult;
export function calculateDeliveryFee(
  arg1: number | DeliveryFeeOptions,
  settings: DeliverySettings = DEFAULT_DELIVERY_SETTINGS,
  distanceKm?: number,
  address?: Partial<DeliveryInfo>,
  manualFeeOverride?: number
): DeliveryCalculationResult {
  if (typeof arg1 === 'object') {
    return deliveryService.calculateFee(
      arg1.subtotal,
      arg1.settings || DEFAULT_DELIVERY_SETTINGS,
      arg1.distanceKm,
      arg1.address,
      arg1.manualFeeOverride
    );
  }
  return deliveryService.calculateFee(arg1, settings, distanceKm, address, manualFeeOverride);
}

export const saveDeliverySettings = (settings: DeliverySettings) => deliveryService.saveDeliverySettings(settings);
export const loadDeliverySettings = () => deliveryService.getDeliverySettings();

/**
 * Server-side delivery fee calculator for the razorpay-checkout edge function.
 * Mirrors the same slab logic without any browser or service dependencies.
 * Import this directly in Deno edge functions.
 */
export function calculateDeliveryFeeForServer(
  subtotal: number,
  distanceKm?: number,
  freeThreshold = 1499
): { fee: number; isFree: boolean; appliedRuleName: string } {
  if (subtotal >= freeThreshold) {
    return { fee: 0, isFree: true, appliedRuleName: 'Free Delivery' };
  }

  if (typeof distanceKm !== 'number' || isNaN(distanceKm) || distanceKm < 0) {
    return { fee: 49, isFree: false, appliedRuleName: 'Standard Delivery (Default)' };
  }

  const slabs = [
    { max: 50, fee: 49, name: 'Local Band (0–50 km)' },
    { max: 500, fee: 99, name: 'Regional Band (51–500 km)' },
    { max: 1000, fee: 149, name: 'Mid-Country Band (501–1,000 km)' },
    { max: 1500, fee: 200, name: 'North India Band (1,001–1,500 km)' },
    { max: 2000, fee: 249, name: 'Far North Band (1,501–2,000 km)' },
    { max: 2500, fee: 299, name: 'Remote Band (2,001–2,500 km)' },
    { max: 3000, fee: 349, name: 'Extreme Remote Band (2,501–3,000 km)' },
  ];

  for (const slab of slabs) {
    if (distanceKm <= slab.max) {
      return { fee: slab.fee, isFree: false, appliedRuleName: slab.name };
    }
  }

  // Beyond 3,000 km — extend
  const extraSlabs = Math.ceil((distanceKm - 3000) / 500);
  const extFee = 349 + extraSlabs * 49;
  return { fee: extFee, isFree: false, appliedRuleName: `Extended Remote Band (>3,000 km)` };
}
