import { insforge, isInsForgeConfigured } from '../lib/insforge';
import { getGuestCartToken } from './cart.service';
import { analyticsService } from './analytics.service';
import type { CartItem } from '../types/store';

export type CouponVisibility = 'public' | 'private';
export type CouponApplicabilityType = 'all' | 'products' | 'categories';

export interface CouponCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  isActive: boolean;
}

export interface MarketingCampaign {
  id: string;
  campaignName: string;
  source?: string;
  influencerName?: string;
  affiliateId?: string;
  notes?: string;
  startAt?: string;
  expiresAt?: string;
  isActive: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  internalName?: string;
  description?: string;
  categoryId?: string;
  categoryName?: string;
  categorySlug?: string;
  campaignId?: string;
  campaignName?: string;
  campaignSource?: string;
  influencerName?: string;
  affiliateId?: string;
  visibility: CouponVisibility;
  applicabilityType: CouponApplicabilityType;
  productIds?: string[];
  categoryKeys?: Array<{ key: string; label?: string; productCategoryId?: string | null }>;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minimumOrderAmount: number;
  maximumDiscount?: number;
  usageLimit?: number;
  usageCount: number;
  maximumUsagePerCustomer?: number | null;
  isFirstOrderOnly?: boolean;
  isNewCustomerOnly?: boolean;
  allowedCustomerEmails?: string[];
  showLockedOffer?: boolean;
  internalNotes?: string;
  startsAt?: string;
  expiresAt?: string;
  isActive: boolean;
  canStack: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicAvailableCoupon {
  id: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maximumDiscount?: number | null;
  minimumOrderAmount: number;
  applicabilityType: CouponApplicabilityType;
  canStack: boolean;
  maximumUsagePerCustomer?: number | null;
  isFirstOrderOnly: boolean;
  showLockedOffer: boolean;
  isEligible: boolean;
  savingsAmount: number;
  eligibleAmount: number;
  shortfallAmount: number;
  ineligibleReason?: string;
  allowedProductNames?: string[];
  allowedCategoryNames?: string[];
}

export interface CouponValidationResult {
  valid: boolean;
  discount: number;
  eligibleAmount?: number;
  cartSubtotal?: number;
  applicabilityType?: CouponApplicabilityType;
  shortfallAmount?: number;
  message: string;
  coupon?: Coupon;
  alreadyRedeemed?: boolean;
}

export interface CouponAnalyticsReport {
  summary: {
    totalCoupons: number;
    activeCoupons: number;
    publicCoupons: number;
    privateCoupons: number;
    expiredCoupons: number;
    totalRedemptions: number;
    totalDiscountGiven: number;
    grossOrderRevenue: number;
    collectedRevenue: number;
    linkVisits: number;
  };
  byCoupon: any[];
  byVisibility: any[];
  byCategory: any[];
  byCampaign: any[];
  byInfluencer: any[];
}

const PENDING_PROMO_KEY = 'th3ee_pending_promo_coupon';

export function mapDbCouponToFrontend(row: any): Coupon {
  const cat = row.coupon_categories || row.category;
  const camp = row.marketing_campaigns || row.campaign;
  const prodRestrictions = Array.isArray(row.coupon_product_restrictions)
    ? row.coupon_product_restrictions.map((r: any) => r.product_id).filter(Boolean)
    : Array.isArray(row.productIds)
    ? row.productIds
    : [];
  const catRestrictions = Array.isArray(row.coupon_category_restrictions)
    ? row.coupon_category_restrictions.map((r: any) => ({
        key: r.category_key,
        label: r.category_label || r.category_key,
        productCategoryId: r.product_category_id || null
      }))
    : Array.isArray(row.categoryKeys)
    ? row.categoryKeys
    : [];

  return {
    id: row.id,
    code: row.code,
    internalName: row.internal_name || row.code,
    description: row.description || '',
    categoryId: row.category_id || undefined,
    categoryName: cat?.name || undefined,
    categorySlug: cat?.slug || undefined,
    campaignId: row.campaign_id || undefined,
    campaignName: camp?.campaign_name || undefined,
    campaignSource: camp?.source || undefined,
    influencerName: camp?.influencer_name || undefined,
    affiliateId: camp?.affiliate_id || undefined,
    visibility: row.visibility === 'private' ? 'private' : 'public',
    applicabilityType:
      row.applicability_type === 'products' || row.applicability_type === 'categories'
        ? row.applicability_type
        : 'all',
    productIds: prodRestrictions,
    categoryKeys: catRestrictions,
    discountType: row.discount_type || 'percentage',
    discountValue: Number(row.discount_value ?? 0),
    minimumOrderAmount: Number(row.minimum_order_amount ?? 0),
    maximumDiscount: row.maximum_discount != null ? Number(row.maximum_discount) : undefined,
    usageLimit: row.usage_limit != null ? Number(row.usage_limit) : undefined,
    usageCount: Number(row.usage_count ?? 0),
    maximumUsagePerCustomer:
      row.maximum_usage_per_customer !== undefined
        ? row.maximum_usage_per_customer === null
          ? null
          : Number(row.maximum_usage_per_customer)
        : 1,
    isFirstOrderOnly: Boolean(row.is_first_order_only),
    isNewCustomerOnly: Boolean(row.is_new_customer_only),
    allowedCustomerEmails: Array.isArray(row.allowed_customer_emails) ? row.allowed_customer_emails : [],
    showLockedOffer: row.show_locked_offer !== undefined ? Boolean(row.show_locked_offer) : true,
    internalNotes: row.internal_notes || '',
    startsAt: row.starts_at || undefined,
    expiresAt: row.expires_at || undefined,
    isActive: Boolean(row.is_active),
    canStack: Boolean(row.can_stack),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function serializeCartItemsForRpc(items?: CartItem[] | any[]) {
  if (!Array.isArray(items) || items.length === 0) return [];
  return items.map((it) => ({
    product_id: it.productId || it.id || '',
    sku: it.sku || '',
    quantity: Math.max(1, Number(it.quantity) || 1),
    unit_price: Number(it.unitPrice ?? it.price) || 0,
    category: it.category || '',
    subcategory: it.subcategory || '',
    universe_id: it.universeId || ''
  }));
}

export const couponsService = {
  /**
   * Admin: fetches canonical DB product UUIDs + legacy_id/slug for product restriction selection.
   */
  async getCatalogProductRefs(): Promise<Array<{ id: string; legacyId?: string; slug?: string; name: string; price: number }>> {
    if (!isInsForgeConfigured()) return [];
    try {
      const { data, error } = await insforge.database
        .from('products')
        .select('id, legacy_id, slug, name, selling_price')
        .order('name', { ascending: true });
      if (!error && Array.isArray(data)) {
        return data.map((r: any) => ({
          id: r.id,
          legacyId: r.legacy_id || undefined,
          slug: r.slug || undefined,
          name: r.name || 'Untitled Product',
          price: Number(r.selling_price ?? 0)
        }));
      }
    } catch (err) {
      console.warn('Catalog product refs fetch warning:', err);
    }
    return [];
  },

  /**
   * Admin: fetches all coupons (public + private) with category, campaign, and restriction joins.
   */
  async getCoupons(): Promise<Coupon[]> {
    if (!isInsForgeConfigured()) return [];
    try {
      const { data, error } = await insforge.database
        .from('coupons')
        .select(
          `*,
           coupon_categories(id, name, slug),
           marketing_campaigns(id, campaign_name, source, influencer_name, affiliate_id),
           coupon_product_restrictions(product_id),
           coupon_category_restrictions(category_key, category_label, product_category_id)`
        )
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        return data.map(mapDbCouponToFrontend);
      }

      // Fallback simple select if relationship cache is refreshing
      const { data: plain, error: plainErr } = await insforge.database
        .from('coupons')
        .select('*')
        .order('created_at', { ascending: false });
      if (!plainErr && Array.isArray(plain)) {
        return plain.map(mapDbCouponToFrontend);
      }
    } catch (err) {
      console.warn('InsForge coupons fetch warning:', err);
    }
    return [];
  },

  /**
   * Public Checkout: fetches ONLY active Public coupons pre-evaluated against the cart.
   * Private coupons are NEVER included in this response.
   */
  async getPublicAvailableCoupons(params: {
    items?: CartItem[] | any[];
    subtotal: number;
    customerId?: string | null;
    customerEmail?: string | null;
  }): Promise<PublicAvailableCoupon[]> {
    if (!isInsForgeConfigured()) return [];
    try {
      let effectiveCustomerId = params.customerId || null;
      let effectiveCustomerEmail = params.customerEmail ? params.customerEmail.trim().toLowerCase() : null;

      if (!effectiveCustomerId && !effectiveCustomerEmail) {
        try {
          const u = await insforge.auth.getCurrentUser();
          const userObj = (u as any)?.data?.user || (u as any)?.user;
          if (userObj) {
            effectiveCustomerId = userObj.id;
            effectiveCustomerEmail = userObj.email ? userObj.email.trim().toLowerCase() : null;
          }
        } catch {}
      }

      const guestToken = getGuestCartToken();
      const { data, error } = await (insforge.database as any).rpc('get_public_available_coupons', {
        p_items: serializeCartItemsForRpc(params.items),
        p_subtotal: Number(params.subtotal) || 0,
        p_customer_id: effectiveCustomerId,
        p_customer_email: effectiveCustomerEmail,
        p_guest_token: guestToken
      });

      if (!error && Array.isArray(data)) {
        return data.map((row: any) => ({
          id: row.id,
          code: row.code,
          description: row.description || '',
          discountType: row.discountType || 'percentage',
          discountValue: Number(row.discountValue ?? 0),
          maximumDiscount: row.maximumDiscount != null ? Number(row.maximumDiscount) : null,
          minimumOrderAmount: Number(row.minimumOrderAmount ?? 0),
          applicabilityType: row.applicabilityType || 'all',
          canStack: Boolean(row.canStack),
          maximumUsagePerCustomer:
            row.maximumUsagePerCustomer != null ? Number(row.maximumUsagePerCustomer) : null,
          isFirstOrderOnly: Boolean(row.isFirstOrderOnly),
          showLockedOffer: row.showLockedOffer !== false,
          isEligible: Boolean(row.isEligible),
          savingsAmount: Number(row.savingsAmount ?? 0),
          eligibleAmount: Number(row.eligibleAmount ?? 0),
          shortfallAmount: Number(row.shortfallAmount ?? 0),
          ineligibleReason: row.ineligibleReason || undefined,
          allowedProductNames: Array.isArray(row.allowedProductNames) ? row.allowedProductNames : [],
          allowedCategoryNames: Array.isArray(row.allowedCategoryNames) ? row.allowedCategoryNames : []
        }));
      }
    } catch (err) {
      console.warn('Public available coupons fetch warning:', err);
    }
    return [];
  },

  /**
   * Validates any coupon code (Public OR Private) on the backend against full cart & customer rules.
   */
  async validateCoupon(
    code: string,
    subtotal: number,
    customerId?: string | null,
    customerEmail?: string | null,
    items?: CartItem[] | any[],
    alreadyAppliedCodes?: string[]
  ): Promise<CouponValidationResult> {
    if (!code || !code.trim()) {
      return { valid: false, discount: 0, message: 'Please enter a coupon code' };
    }

    const cleanCode = code.trim().toUpperCase();
    let effectiveCustomerId = customerId || null;
    let effectiveCustomerEmail = customerEmail ? customerEmail.trim().toLowerCase() : null;

    if (isInsForgeConfigured()) {
      try {
        if (!effectiveCustomerId && !effectiveCustomerEmail) {
          try {
            const u = await insforge.auth.getCurrentUser();
            const userObj = (u as any)?.data?.user || (u as any)?.user;
            if (userObj) {
              effectiveCustomerId = userObj.id;
              effectiveCustomerEmail = userObj.email ? userObj.email.trim().toLowerCase() : null;
            }
          } catch {}
        }

        const guestToken = getGuestCartToken();
        const serializedItems = serializeCartItemsForRpc(items);

        // Primary: Full cart-aware backend validation RPC (supports public + private + product/category + stacking)
        const { data: rpcData, error: rpcErr } = await (insforge.database as any).rpc('validate_coupon_for_cart', {
          p_coupon_code: cleanCode,
          p_items: serializedItems,
          p_subtotal: Number(subtotal) || 0,
          p_customer_id: effectiveCustomerId,
          p_customer_email: effectiveCustomerEmail,
          p_guest_token: guestToken,
          p_already_applied_codes: Array.isArray(alreadyAppliedCodes) ? alreadyAppliedCodes : []
        });

        if (!rpcErr && rpcData) {
          if (!rpcData.valid) {
            return {
              valid: false,
              discount: 0,
              eligibleAmount: rpcData.eligible_amount != null ? Number(rpcData.eligible_amount) : undefined,
              cartSubtotal: rpcData.cart_subtotal != null ? Number(rpcData.cart_subtotal) : undefined,
              shortfallAmount: rpcData.shortfall_amount != null ? Number(rpcData.shortfall_amount) : undefined,
              message: rpcData.error || 'Invalid or inactive promotional code.',
              alreadyRedeemed: Boolean(rpcData.already_redeemed)
            };
          }

          const discount = Number(rpcData.discount_amount || 0);
          return {
            valid: true,
            discount,
            eligibleAmount: rpcData.eligible_amount != null ? Number(rpcData.eligible_amount) : subtotal,
            cartSubtotal: rpcData.cart_subtotal != null ? Number(rpcData.cart_subtotal) : subtotal,
            applicabilityType: rpcData.applicability_type || 'all',
            message: `Coupon ${cleanCode} applied! Saved ₹${discount.toLocaleString('en-IN')}`,
            coupon: {
              id: rpcData.coupon_id,
              code: cleanCode,
              description: rpcData.description || '',
              visibility: 'public',
              applicabilityType: rpcData.applicability_type || 'all',
              discountType: rpcData.discount_type,
              discountValue: Number(rpcData.discount_value || 0),
              minimumOrderAmount: Number(rpcData.minimum_order_amount || 0),
              maximumDiscount: rpcData.maximum_discount != null ? Number(rpcData.maximum_discount) : undefined,
              usageCount: 0,
              isActive: true,
              canStack: Boolean(rpcData.can_stack)
            }
          };
        }

        // Legacy RPC fallback if needed
        const { data: legacyRpc, error: legacyErr } = await (insforge.database as any).rpc(
          'validate_coupon_for_customer',
          {
            p_coupon_code: cleanCode,
            p_subtotal: subtotal,
            p_customer_id: effectiveCustomerId,
            p_customer_email: effectiveCustomerEmail
          }
        );

        if (!legacyErr && legacyRpc) {
          if (!legacyRpc.valid) {
            return {
              valid: false,
              discount: 0,
              message: legacyRpc.error || 'Invalid or inactive promotional code.',
              alreadyRedeemed: Boolean(legacyRpc.already_redeemed)
            };
          }
          const discount = Number(legacyRpc.discount_amount || 0);
          return {
            valid: true,
            discount,
            message: `Coupon ${cleanCode} applied! Saved ₹${discount}`,
            coupon: {
              id: legacyRpc.coupon_id,
              code: cleanCode,
              description: legacyRpc.description || '',
              visibility: 'public',
              applicabilityType: 'all',
              discountType: legacyRpc.discount_type,
              discountValue: Number(legacyRpc.discount_value || 0),
              minimumOrderAmount: 0,
              usageCount: 0,
              isActive: true,
              canStack: false
            }
          };
        }
      } catch (err) {
        console.warn('Coupon validation error:', err);
      }
    }

    return { valid: false, discount: 0, message: 'Could not validate coupon at this time' };
  },

  async getCouponCategories(): Promise<CouponCategory[]> {
    if (!isInsForgeConfigured()) return [];
    try {
      const { data, error } = await insforge.database
        .from('coupon_categories')
        .select('*')
        .eq('is_active', true)
        .order('name', { ascending: true });
      if (!error && Array.isArray(data)) {
        return data.map((r: any) => ({
          id: r.id,
          name: r.name,
          slug: r.slug,
          description: r.description || '',
          isActive: Boolean(r.is_active)
        }));
      }
    } catch (err) {
      console.warn('Coupon categories fetch warning:', err);
    }
    return [];
  },

  async createCouponCategory(name: string, description?: string): Promise<CouponCategory> {
    if (!isInsForgeConfigured()) throw new Error('InsForge is not configured');
    const cleanName = name.trim();
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const { data, error } = await insforge.database
      .from('coupon_categories')
      .upsert([{ name: cleanName, slug, description: description || null, is_active: true }], {
        onConflict: 'slug'
      })
      .select()
      .single();

    if (error || !data) throw new Error(error?.message || 'Failed to create coupon category');
    return {
      id: data.id,
      name: data.name,
      slug: data.slug,
      description: data.description || '',
      isActive: Boolean(data.is_active)
    };
  },

  async getMarketingCampaigns(): Promise<MarketingCampaign[]> {
    if (!isInsForgeConfigured()) return [];
    try {
      const { data, error } = await insforge.database
        .from('marketing_campaigns')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        return data.map((r: any) => ({
          id: r.id,
          campaignName: r.campaign_name,
          source: r.source || '',
          influencerName: r.influencer_name || '',
          affiliateId: r.affiliate_id || '',
          notes: r.notes || '',
          startAt: r.start_at || undefined,
          expiresAt: r.expires_at || undefined,
          isActive: Boolean(r.is_active)
        }));
      }
    } catch {}
    return [];
  },

  async getCouponRedemptions(couponId?: string): Promise<any[]> {
    if (isInsForgeConfigured()) {
      try {
        let query = insforge.database
          .from('coupon_redemptions')
          .select('*')
          .order('redeemed_at', { ascending: false });

        if (couponId) {
          query = query.eq('coupon_id', couponId);
        }

        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          return data;
        }
      } catch (err) {
        console.warn('Coupon redemptions fetch error:', err);
      }
    }
    return [];
  },

  async getCouponAnalytics(startAt?: string, endAt?: string): Promise<CouponAnalyticsReport | null> {
    if (!isInsForgeConfigured()) return null;
    try {
      const endIso = endAt || new Date().toISOString();
      const startIso = startAt || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await (insforge.database as any).rpc('get_admin_coupon_analytics', {
        p_start_at: startIso,
        p_end_at: endIso
      });
      if (!error && data) {
        return data as CouponAnalyticsReport;
      }
    } catch (err) {
      console.warn('Coupon analytics fetch warning:', err);
    }
    return null;
  },

  async saveCoupon(coupon: Partial<Coupon>): Promise<Coupon> {
    if (!isInsForgeConfigured()) throw new Error('InsForge is not configured');

    const cleanCode = (coupon.code || '').trim().toUpperCase();
    if (!cleanCode) throw new Error('Coupon code is required');

    // 1. Upsert or resolve marketing campaign if campaign tracking fields were provided
    let resolvedCampaignId: string | null = coupon.campaignId || null;
    const hasCampaignFields = Boolean(
      (coupon.campaignName && coupon.campaignName.trim()) ||
      (coupon.influencerName && coupon.influencerName.trim()) ||
      (coupon.campaignSource && coupon.campaignSource.trim()) ||
      (coupon.affiliateId && coupon.affiliateId.trim())
    );

    if (hasCampaignFields) {
      const campaignPayload = {
        campaign_name: (coupon.campaignName || `${cleanCode} Campaign`).trim(),
        source: coupon.campaignSource?.trim() || null,
        influencer_name: coupon.influencerName?.trim() || null,
        affiliate_id: coupon.affiliateId?.trim() || null,
        notes: coupon.internalNotes?.trim() || null,
        start_at: coupon.startsAt || null,
        expires_at: coupon.expiresAt || null,
        is_active: coupon.isActive !== undefined ? coupon.isActive : true,
        updated_at: new Date().toISOString()
      };

      if (resolvedCampaignId) {
        const { data: campUpd } = await insforge.database
          .from('marketing_campaigns')
          .update(campaignPayload)
          .eq('id', resolvedCampaignId)
          .select('id')
          .maybeSingle();
        if (campUpd?.id) resolvedCampaignId = campUpd.id;
      } else {
        const { data: campIns } = await insforge.database
          .from('marketing_campaigns')
          .insert([campaignPayload])
          .select('id')
          .single();
        if (campIns?.id) resolvedCampaignId = campIns.id;
      }
    }

    // 2. Save coupon core record
    const dbPayload: Record<string, any> = {
      code: cleanCode,
      internal_name: (coupon.internalName || cleanCode).trim(),
      description: coupon.description || null,
      category_id: coupon.categoryId || null,
      campaign_id: resolvedCampaignId,
      visibility: coupon.visibility === 'private' ? 'private' : 'public',
      applicability_type:
        coupon.applicabilityType === 'products' || coupon.applicabilityType === 'categories'
          ? coupon.applicabilityType
          : 'all',
      discount_type: coupon.discountType || 'percentage',
      discount_value: Number(coupon.discountValue || 0),
      minimum_order_amount: Number(coupon.minimumOrderAmount || 0),
      maximum_discount: coupon.maximumDiscount != null && coupon.maximumDiscount > 0 ? Number(coupon.maximumDiscount) : null,
      usage_limit: coupon.usageLimit != null && coupon.usageLimit > 0 ? Number(coupon.usageLimit) : null,
      maximum_usage_per_customer:
        coupon.maximumUsagePerCustomer === null
          ? null
          : coupon.maximumUsagePerCustomer !== undefined
          ? Number(coupon.maximumUsagePerCustomer)
          : 1,
      is_first_order_only: Boolean(coupon.isFirstOrderOnly),
      is_new_customer_only: Boolean(coupon.isNewCustomerOnly),
      allowed_customer_emails:
        Array.isArray(coupon.allowedCustomerEmails) && coupon.allowedCustomerEmails.length > 0
          ? coupon.allowedCustomerEmails.map((e) => e.trim().toLowerCase()).filter(Boolean)
          : null,
      show_locked_offer: coupon.showLockedOffer !== undefined ? Boolean(coupon.showLockedOffer) : true,
      internal_notes: coupon.internalNotes?.trim() || null,
      starts_at: coupon.startsAt || null,
      expires_at: coupon.expiresAt || null,
      is_active: coupon.isActive !== undefined ? coupon.isActive : true,
      can_stack: Boolean(coupon.canStack),
      updated_at: new Date().toISOString()
    };

    let savedRow: any = null;
    if (coupon.id) {
      const { data, error } = await insforge.database
        .from('coupons')
        .update(dbPayload)
        .eq('id', coupon.id)
        .select()
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to update coupon');
      savedRow = data;
    } else {
      const { data, error } = await insforge.database
        .from('coupons')
        .upsert([dbPayload], { onConflict: 'code' })
        .select()
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to save coupon');
      savedRow = data;
    }

    const couponId = savedRow.id;

    // 3. Sync product & category restrictions
    const { error: delProdErr } = await insforge.database
      .from('coupon_product_restrictions')
      .delete()
      .eq('coupon_id', couponId);
    if (delProdErr) throw new Error(delProdErr.message || 'Failed to clear existing product restrictions');

    if (dbPayload.applicability_type === 'products') {
      const rawIds = Array.isArray(coupon.productIds)
        ? coupon.productIds.map((pid) => String(pid || '').trim()).filter(Boolean)
        : [];
      if (rawIds.length === 0) {
        throw new Error('Select at least one product for Specific Products applicability.');
      }

      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const resolvedUuidSet = new Set<string>();
      const nonUuidRefs: string[] = [];

      for (const pid of rawIds) {
        if (uuidPattern.test(pid)) {
          resolvedUuidSet.add(pid);
        } else {
          nonUuidRefs.push(pid);
        }
      }

      // Resolve legacy_id / slug references to canonical products.id UUIDs
      if (nonUuidRefs.length > 0) {
        const { data: prodRows, error: prodLookupErr } = await insforge.database
          .from('products')
          .select('id, legacy_id, slug');
        if (prodLookupErr) {
          throw new Error(prodLookupErr.message || 'Failed to resolve selected products.');
        }
        if (Array.isArray(prodRows)) {
          for (const row of prodRows) {
            if (
              nonUuidRefs.includes(String(row.legacy_id || '')) ||
              nonUuidRefs.includes(String(row.slug || '')) ||
              nonUuidRefs.includes(String(row.id || ''))
            ) {
              resolvedUuidSet.add(row.id);
            }
          }
        }
      }

      const validProdRows = Array.from(resolvedUuidSet).map((pid) => ({
        coupon_id: couponId,
        product_id: pid
      }));

      if (validProdRows.length === 0) {
        throw new Error('Could not resolve selected products to database product IDs.');
      }

      const { error: prodRestErr } = await insforge.database
        .from('coupon_product_restrictions')
        .insert(validProdRows);
      if (prodRestErr) {
        throw new Error(prodRestErr.message || 'Failed to save product restrictions.');
      }
    }

    const { error: delCatErr } = await insforge.database
      .from('coupon_category_restrictions')
      .delete()
      .eq('coupon_id', couponId);
    if (delCatErr) throw new Error(delCatErr.message || 'Failed to clear existing category restrictions');

    if (dbPayload.applicability_type === 'categories') {
      const catRows = Array.isArray(coupon.categoryKeys)
        ? coupon.categoryKeys
            .filter((ck) => ck && ck.key && ck.key.trim())
            .map((ck) => ({
              coupon_id: couponId,
              category_key: ck.key.trim(),
              category_label: ck.label?.trim() || ck.key.trim(),
              product_category_id: ck.productCategoryId || null
            }))
        : [];
      if (catRows.length === 0) {
        throw new Error('Select at least one category for Specific Categories applicability.');
      }
      const { error: catRestErr } = await insforge.database
        .from('coupon_category_restrictions')
        .insert(catRows);
      if (catRestErr) {
        throw new Error(catRestErr.message || 'Failed to save category restrictions.');
      }
    }

    // Re-fetch with joins so admin UI immediately has full nested state
    const all = await this.getCoupons();
    return all.find((c) => c.id === couponId) || mapDbCouponToFrontend(savedRow);
  },

  async deleteCoupon(couponId: string): Promise<boolean> {
    if (!isInsForgeConfigured()) return true;

    const { error } = await insforge.database
      .from('coupons')
      .delete()
      .eq('id', couponId);

    if (error) throw new Error(error.message);
    return true;
  },

  // Promotional Link (?coupon=CODE) Helpers
  savePendingPromoCode(code: string): void {
    if (typeof window === 'undefined') return;
    const clean = (code || '').trim().toUpperCase();
    if (!clean) return;
    try {
      sessionStorage.setItem(PENDING_PROMO_KEY, clean);
    } catch {}
  },

  getPendingPromoCode(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      return sessionStorage.getItem(PENDING_PROMO_KEY);
    } catch {
      return null;
    }
  },

  clearPendingPromoCode(): void {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.removeItem(PENDING_PROMO_KEY);
    } catch {}
  },

  async trackPromotionalLinkVisit(
    code: string,
    landingPath?: string,
    customerId?: string | null
  ): Promise<void> {
    if (!isInsForgeConfigured()) return;
    const clean = (code || '').trim().toUpperCase();
    if (!clean) return;
    try {
      await (insforge.database as any).rpc('record_coupon_link_visit', {
        p_coupon_code: clean,
        p_visitor_id: analyticsService.getVisitorId(),
        p_session_id: analyticsService.getSessionId(),
        p_customer_id: customerId || null,
        p_landing_path: landingPath || (typeof window !== 'undefined' ? window.location.pathname : '/')
      });
    } catch {}
  }
};
