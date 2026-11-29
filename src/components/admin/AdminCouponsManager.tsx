import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Copy,
  Pause,
  Play,
  Trash2,
  Eye,
  EyeOff,
  Tag,
  BarChart3,
  RefreshCw,
  Check,
  X,
  Link2,
  Filter,
  Calendar,
  TrendingUp,
  Users,
  Layers,
  Award
} from 'lucide-react';
import {
  couponsService,
  type Coupon,
  type CouponCategory,
  type CouponAnalyticsReport,
  type CouponVisibility,
  type CouponApplicabilityType
} from '../../services/coupons.service';
import type { Product, UniverseCategory } from '../../types/store';

interface AdminCouponsManagerProps {
  productsList: Product[];
  universeCategoriesList: UniverseCategory[];
  showNotification: (msg: any) => void;
  onCouponsCountChange?: (count: number) => void;
}

type AdminCouponSubTab = 'list' | 'analytics' | 'redemptions';

const EMPTY_FORM_STATE = (): Partial<Coupon> => ({
  code: '',
  internalName: '',
  description: '',
  categoryId: '',
  visibility: 'public',
  discountType: 'percentage',
  discountValue: 10,
  maximumDiscount: undefined,
  applicabilityType: 'all',
  productIds: [],
  categoryKeys: [],
  minimumOrderAmount: 0,
  usageLimit: undefined,
  maximumUsagePerCustomer: 1,
  isFirstOrderOnly: false,
  isNewCustomerOnly: false,
  allowedCustomerEmails: [],
  canStack: false,
  showLockedOffer: true,
  startsAt: '',
  expiresAt: '',
  isActive: true,
  campaignName: '',
  campaignSource: '',
  influencerName: '',
  affiliateId: '',
  internalNotes: ''
});

function toLocalDatetimeInput(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
}

function getIstEndOfDayMs(iso?: string): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  // Format calendar date in Asia/Kolkata (YYYY-MM-DD) and compare at 23:59:59 IST
  const istDateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
  const eod = new Date(`${istDateStr}T23:59:59+05:30`);
  return isNaN(eod.getTime()) ? d.getTime() : eod.getTime();
}

function getCouponLifecycleStatus(coupon: Coupon): 'active' | 'inactive' | 'expired' | 'scheduled' | 'exhausted' {
  if (!coupon.isActive) return 'inactive';
  const now = Date.now();
  if (coupon.startsAt && new Date(coupon.startsAt).getTime() > now) return 'scheduled';
  const expMs = getIstEndOfDayMs(coupon.expiresAt);
  if (expMs !== null && expMs < now) return 'expired';
  if (coupon.usageLimit != null && coupon.usageLimit > 0 && coupon.usageCount >= coupon.usageLimit) {
    return 'exhausted';
  }
  return 'active';
}

export const AdminCouponsManager: React.FC<AdminCouponsManagerProps> = ({
  productsList,
  universeCategoriesList,
  showNotification,
  onCouponsCountChange
}) => {
  const [subTab, setSubTab] = useState<AdminCouponSubTab>('list');
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [categories, setCategories] = useState<CouponCategory[]>([]);
  const [redemptions, setRedemptions] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<CouponAnalyticsReport | null>(null);
  const [dbProductRefs, setDbProductRefs] = useState<
    Array<{ id: string; legacyId?: string; slug?: string; name: string; price: number }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filters
  const [searchCode, setSearchCode] = useState('');
  const [filterVisibility, setFilterVisibility] = useState<'all' | CouponVisibility>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive' | 'expired'>('all');
  const [filterDiscountType, setFilterDiscountType] = useState<'all' | 'percentage' | 'fixed'>('all');
  const [filterApplicability, setFilterApplicability] = useState<'all' | CouponApplicabilityType>('all');
  const [filterCampaign, setFilterCampaign] = useState<string>('all');

  // Analytics timeframe
  const [analyticsRange, setAnalyticsRange] = useState<'7d' | '30d' | '90d' | 'custom'>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  // Form Modal / Editor state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formState, setFormState] = useState<Partial<Coupon>>(EMPTY_FORM_STATE);
  const [emailsInput, setEmailsInput] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const getAnalyticsDates = useCallback(() => {
    const end = analyticsRange === 'custom' && customEnd
      ? new Date(customEnd + 'T23:59:59').toISOString()
      : new Date().toISOString();

    let start: string;
    if (analyticsRange === 'custom' && customStart) {
      start = new Date(customStart + 'T00:00:00').toISOString();
    } else {
      const days = analyticsRange === '7d' ? 7 : analyticsRange === '90d' ? 90 : 30;
      start = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    }
    return { start, end };
  }, [analyticsRange, customStart, customEnd]);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const { start, end } = getAnalyticsDates();
      const [cList, catList, redList, rep, prodRefs] = await Promise.all([
        couponsService.getCoupons(),
        couponsService.getCouponCategories(),
        couponsService.getCouponRedemptions(),
        couponsService.getCouponAnalytics(start, end),
        couponsService.getCatalogProductRefs()
      ]);
      setCoupons(cList);
      setCategories(catList);
      setRedemptions(redList);
      setAnalytics(rep);
      setDbProductRefs(prodRefs);
      onCouponsCountChange?.(cList.length);
    } catch (err: any) {
      showNotification({ type: 'error', message: err?.message || 'Failed to load coupon data' });
    } finally {
      setLoading(false);
    }
  }, [getAnalyticsDates, onCouponsCountChange, showNotification]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Unique category options across products + universes
  const availableProductCategories = useMemo(() => {
    const map = new Map<string, { key: string; label: string }>();
    for (const p of productsList) {
      if (p.category && p.category.trim()) {
        const k = p.category.trim();
        map.set(k.toLowerCase(), { key: k, label: `Category: ${k}` });
      }
      if (p.subcategory && p.subcategory.trim()) {
        const k = p.subcategory.trim();
        map.set(k.toLowerCase(), { key: k, label: `Collection: ${k}` });
      }
    }
    for (const u of universeCategoriesList) {
      if (u.id) {
        map.set(u.id.toLowerCase(), { key: u.id, label: `Universe: ${u.title}` });
      }
      for (const sc of u.subcategories || []) {
        if (sc.name) {
          map.set(sc.name.toLowerCase(), { key: sc.name, label: `${u.title} → ${sc.name}` });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [productsList, universeCategoriesList]);

  const campaignOptions = useMemo(() => {
    const set = new Set<string>();
    coupons.forEach((c) => {
      if (c.campaignName) set.add(c.campaignName);
    });
    return Array.from(set).sort();
  }, [coupons]);

  // Real overview metrics computed from DB records + analytics RPC
  const overviewMetrics = useMemo(() => {
    const now = Date.now();
    const totalCoupons = coupons.length;
    const activeCoupons = coupons.filter((c) => getCouponLifecycleStatus(c) === 'active').length;
    const publicCoupons = coupons.filter((c) => c.visibility === 'public').length;
    const privateCoupons = coupons.filter((c) => c.visibility === 'private').length;
    const expiredCoupons = coupons.filter((c) => {
      const expMs = getIstEndOfDayMs(c.expiresAt);
      return expMs !== null && expMs < now;
    }).length;
    const completedReds = redemptions.filter((r) => r.status === 'completed');
    const totalRedemptions = analytics?.summary?.totalRedemptions ?? completedReds.length;
    const totalDiscountGiven = analytics?.summary?.totalDiscountGiven ??
      completedReds.reduce((s, r) => s + Number(r.discount_amount || 0), 0);
    const campaignRevenue = analytics?.summary?.collectedRevenue ??
      completedReds.reduce((s, r) => s + Number(r.order_final_amount || 0), 0);

    return {
      totalCoupons,
      activeCoupons,
      publicCoupons,
      privateCoupons,
      expiredCoupons,
      totalRedemptions,
      totalDiscountGiven,
      campaignRevenue
    };
  }, [coupons, redemptions, analytics]);

  const filteredCoupons = useMemo(() => {
    return coupons.filter((c) => {
      if (searchCode.trim()) {
        const q = searchCode.trim().toLowerCase();
        const matchCode = c.code.toLowerCase().includes(q);
        const matchName = (c.internalName || '').toLowerCase().includes(q);
        const matchInf = (c.influencerName || '').toLowerCase().includes(q);
        if (!matchCode && !matchName && !matchInf) return false;
      }
      if (filterVisibility !== 'all' && c.visibility !== filterVisibility) return false;
      if (filterCategory !== 'all' && c.categoryId !== filterCategory) return false;
      if (filterDiscountType !== 'all' && c.discountType !== filterDiscountType) return false;
      if (filterApplicability !== 'all' && c.applicabilityType !== filterApplicability) return false;
      if (filterCampaign !== 'all' && (c.campaignName || '') !== filterCampaign) return false;

      const status = getCouponLifecycleStatus(c);
      if (filterStatus === 'active' && status !== 'active') return false;
      if (filterStatus === 'inactive' && status !== 'inactive') return false;
      if (filterStatus === 'expired' && status !== 'expired') return false;

      return true;
    });
  }, [
    coupons,
    searchCode,
    filterVisibility,
    filterCategory,
    filterStatus,
    filterDiscountType,
    filterApplicability,
    filterCampaign
  ]);

  const openCreateForm = () => {
    const generalCat = categories.find((cat) => cat.slug === 'general') || categories[0];
    setFormState({
      ...EMPTY_FORM_STATE(),
      categoryId: generalCat?.id || ''
    });
    setEmailsInput('');
    setProductSearch('');
    setCategorySearch('');
    setIsFormOpen(true);
  };

  const openEditForm = (coupon: Coupon) => {
    setFormState({
      ...coupon,
      startsAt: toLocalDatetimeInput(coupon.startsAt),
      expiresAt: toLocalDatetimeInput(coupon.expiresAt)
    });
    setEmailsInput((coupon.allowedCustomerEmails || []).join(', '));
    setProductSearch('');
    setCategorySearch('');
    setIsFormOpen(true);
  };

  const openDuplicateForm = (coupon: Coupon) => {
    setFormState({
      ...coupon,
      id: undefined,
      campaignId: undefined,
      code: `${coupon.code}-COPY`,
      internalName: `${coupon.internalName || coupon.code} (Copy)`,
      usageCount: 0,
      startsAt: toLocalDatetimeInput(coupon.startsAt),
      expiresAt: toLocalDatetimeInput(coupon.expiresAt)
    });
    setEmailsInput((coupon.allowedCustomerEmails || []).join(', '));
    setProductSearch('');
    setCategorySearch('');
    setIsFormOpen(true);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.code || !formState.code.trim()) {
      showNotification({ type: 'error', message: 'Coupon code is required.' });
      return;
    }
    if (formState.applicabilityType === 'products' && (!formState.productIds || formState.productIds.length === 0)) {
      showNotification({ type: 'error', message: 'Select at least one product for Specific Products applicability.' });
      return;
    }
    if (formState.applicabilityType === 'categories' && (!formState.categoryKeys || formState.categoryKeys.length === 0)) {
      showNotification({ type: 'error', message: 'Select at least one category for Specific Categories applicability.' });
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<Coupon> = {
        ...formState,
        code: formState.code.trim().toUpperCase(),
        startsAt: formState.startsAt ? new Date(formState.startsAt).toISOString() : undefined,
        expiresAt: formState.expiresAt ? new Date(formState.expiresAt).toISOString() : undefined,
        allowedCustomerEmails: emailsInput
          .split(',')
          .map((em) => em.trim().toLowerCase())
          .filter(Boolean)
      };

      const saved = await couponsService.saveCoupon(payload);
      showNotification({
        type: 'success',
        message: `Coupon ${saved.code} (${saved.visibility.toUpperCase()}) saved!`
      });
      setIsFormOpen(false);
      await loadAllData();
    } catch (err: any) {
      showNotification({ type: 'error', message: err?.message || 'Failed to save coupon.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (coupon: Coupon) => {
    try {
      await couponsService.saveCoupon({ ...coupon, isActive: !coupon.isActive });
      showNotification({
        type: 'success',
        message: `Coupon ${coupon.code} ${!coupon.isActive ? 'activated' : 'paused'}.`
      });
      await loadAllData();
    } catch (err: any) {
      showNotification({ type: 'error', message: err?.message || 'Failed to update coupon status.' });
    }
  };

  const handleDelete = async (coupon: Coupon) => {
    if (!confirm(`Delete coupon ${coupon.code}? Historical order records remain preserved.`)) return;
    try {
      await couponsService.deleteCoupon(coupon.id);
      showNotification({ type: 'success', message: `Coupon ${coupon.code} deleted.` });
      await loadAllData();
    } catch (err: any) {
      showNotification({ type: 'error', message: err?.message || 'Cannot delete coupon with existing redemptions; pause it instead.' });
    }
  };

  const handleCopyPromoLink = (code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://th3ee.in';
    const url = `${origin}/?coupon=${encodeURIComponent(code)}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        showNotification({ type: 'success', message: `Copied promo link: ${url}` });
      });
    }
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const created = await couponsService.createCouponCategory(newCategoryName.trim());
      setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setFormState((prev) => ({ ...prev, categoryId: created.id }));
      setNewCategoryName('');
      setIsAddingCategory(false);
      showNotification({ type: 'success', message: `Category "${created.name}" created.` });
    } catch (err: any) {
      showNotification({ type: 'error', message: err?.message || 'Failed to create category.' });
    }
  };

  const toggleProductSelection = (productId: string) => {
    setFormState((prev) => {
      const current = prev.productIds || [];
      const exists = current.includes(productId);
      return {
        ...prev,
        productIds: exists ? current.filter((id) => id !== productId) : [...current, productId]
      };
    });
  };

  const toggleCategorySelection = (item: { key: string; label: string }) => {
    setFormState((prev) => {
      const current = prev.categoryKeys || [];
      const exists = current.some((c) => c.key.toLowerCase() === item.key.toLowerCase());
      return {
        ...prev,
        categoryKeys: exists
          ? current.filter((c) => c.key.toLowerCase() !== item.key.toLowerCase())
          : [...current, { key: item.key, label: item.label }]
      };
    });
  };

  return (
    <div className="space-y-5 font-mono">
      {/* Header & Sub-Navigation */}
      <div className="bg-neutral-50 p-4 border border-neutral-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <h2 className="text-sm font-black uppercase text-neutral-900 tracking-wider">
            Advanced Coupon &amp; Campaign Engine
          </h2>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            Manage public storefront offers, hidden Instagram/influencer codes, product/category rules, and campaign attribution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex border border-neutral-300 bg-white">
            {[
              { id: 'list', label: 'Coupons', icon: Tag },
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
              { id: 'redemptions', label: 'Redemptions', icon: Layers }
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id as AdminCouponSubTab)}
                  className={`px-3 py-1.5 text-[11px] font-bold uppercase flex items-center gap-1.5 cursor-pointer transition-colors ${
                    subTab === t.id
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-600 hover:bg-neutral-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={loadAllData}
            className="p-2 border border-neutral-300 bg-white hover:border-neutral-900 text-neutral-700 cursor-pointer"
            title="Refresh Coupon Data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={openCreateForm}
            className="bg-[#E51E2B] hover:bg-neutral-900 text-white px-3.5 py-1.5 text-xs font-bold uppercase flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Coupon</span>
          </button>
        </div>
      </div>

      {/* Overview KPI Cards (Actual DB Records) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {[
          { label: 'Total Coupons', val: overviewMetrics.totalCoupons, tone: 'text-neutral-900' },
          { label: 'Active', val: overviewMetrics.activeCoupons, tone: 'text-emerald-700' },
          { label: 'Public', val: overviewMetrics.publicCoupons, tone: 'text-blue-700' },
          { label: 'Private / Hidden', val: overviewMetrics.privateCoupons, tone: 'text-purple-700' },
          { label: 'Expired', val: overviewMetrics.expiredCoupons, tone: 'text-amber-700' },
          { label: 'Redemptions', val: overviewMetrics.totalRedemptions, tone: 'text-neutral-900' },
          {
            label: 'Discount Given',
            val: `₹${Math.round(overviewMetrics.totalDiscountGiven).toLocaleString('en-IN')}`,
            tone: 'text-[#E51E2B]'
          },
          {
            label: 'Campaign Rev',
            val: `₹${Math.round(overviewMetrics.campaignRevenue).toLocaleString('en-IN')}`,
            tone: 'text-emerald-700'
          }
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-neutral-200 p-3">
            <span className="text-[9px] font-bold uppercase text-neutral-400 block truncate">
              {kpi.label}
            </span>
            <span className={`text-base font-black mt-1 block ${kpi.tone}`}>{kpi.val}</span>
          </div>
        ))}
      </div>

      {/* ===================================================================== */}
      {/* SUBTAB 1: COUPONS LISTING & FILTERS                                   */}
      {/* ===================================================================== */}
      {subTab === 'list' && (
        <div className="space-y-4">
          {/* Search & Multi-Filters */}
          <div className="bg-white border border-neutral-200 p-3.5 space-y-3">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase text-neutral-500">
              <Filter className="w-3.5 h-3.5" />
              <span>Filter &amp; Search Coupons ({filteredCoupons.length} shown)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2 text-xs">
              <div className="relative lg:col-span-2">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value)}
                  placeholder="Search code, name, influencer..."
                  className="w-full pl-8 pr-2.5 py-2 border border-neutral-300 bg-neutral-50 text-xs focus:outline-none focus:border-neutral-900"
                />
              </div>

              <select
                value={filterVisibility}
                onChange={(e) => setFilterVisibility(e.target.value as any)}
                className="p-2 border border-neutral-300 bg-neutral-50 text-xs font-bold"
              >
                <option value="all">Visibility: All</option>
                <option value="public">Public Only</option>
                <option value="private">Private / Hidden</option>
              </select>

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="p-2 border border-neutral-300 bg-neutral-50 text-xs font-bold"
              >
                <option value="all">Category: All</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
                className="p-2 border border-neutral-300 bg-neutral-50 text-xs font-bold"
              >
                <option value="all">Status: All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="expired">Expired</option>
              </select>

              <select
                value={filterDiscountType}
                onChange={(e) => setFilterDiscountType(e.target.value as any)}
                className="p-2 border border-neutral-300 bg-neutral-50 text-xs font-bold"
              >
                <option value="all">Discount: All</option>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed (₹)</option>
              </select>

              <select
                value={filterApplicability}
                onChange={(e) => setFilterApplicability(e.target.value as any)}
                className="p-2 border border-neutral-300 bg-neutral-50 text-xs font-bold"
              >
                <option value="all">Scope: All</option>
                <option value="all">All Products</option>
                <option value="products">Specific Products</option>
                <option value="categories">Specific Categories</option>
              </select>
            </div>

            {campaignOptions.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[10px] font-bold uppercase text-neutral-500">Campaign:</span>
                <select
                  value={filterCampaign}
                  onChange={(e) => setFilterCampaign(e.target.value)}
                  className="p-1.5 border border-neutral-300 bg-neutral-50 text-xs font-bold"
                >
                  <option value="all">All Campaigns</option>
                  {campaignOptions.map((cName) => (
                    <option key={cName} value={cName}>
                      {cName}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Responsive Coupons Table */}
          <div className="bg-white border border-neutral-200 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-100 border-b border-neutral-200 text-[10px] font-black uppercase text-neutral-600">
                  <th className="p-3">Coupon Code</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Discount</th>
                  <th className="p-3">Visibility</th>
                  <th className="p-3">Applicability</th>
                  <th className="p-3">Usage</th>
                  <th className="p-3">Validity</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-neutral-500">
                      Loading coupons from database...
                    </td>
                  </tr>
                ) : filteredCoupons.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-neutral-400">
                      No coupons match the active filters.
                    </td>
                  </tr>
                ) : (
                  filteredCoupons.map((coupon) => {
                    const status = getCouponLifecycleStatus(coupon);
                    return (
                      <tr key={coupon.id} className="hover:bg-neutral-50/80 transition-colors align-top">
                        <td className="p-3">
                          <div className="font-black text-neutral-900 bg-neutral-100 border border-neutral-300 px-2 py-0.5 inline-block tracking-wider">
                            {coupon.code}
                          </div>
                          {coupon.internalName && coupon.internalName !== coupon.code && (
                            <div className="text-[10px] text-neutral-600 font-bold mt-1">
                              {coupon.internalName}
                            </div>
                          )}
                          {coupon.campaignName && (
                            <div className="text-[10px] text-neutral-400 mt-0.5">
                              Campaign: {coupon.campaignName}
                              {coupon.influencerName ? ` (${coupon.influencerName})` : ''}
                            </div>
                          )}
                        </td>

                        <td className="p-3 text-[11px] text-neutral-700 font-bold">
                          {coupon.categoryName || 'General'}
                        </td>

                        <td className="p-3">
                          <span className="font-black text-[#E51E2B]">
                            {coupon.discountType === 'percentage'
                              ? `${coupon.discountValue}% OFF`
                              : `₹${coupon.discountValue} OFF`}
                          </span>
                          <div className="text-[10px] text-neutral-500 mt-0.5">
                            Min: ₹{coupon.minimumOrderAmount || 0}
                            {coupon.maximumDiscount ? ` · Cap: ₹${coupon.maximumDiscount}` : ''}
                          </div>
                        </td>

                        <td className="p-3">
                          {coupon.visibility === 'private' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-100 text-purple-800 text-[10px] font-bold uppercase">
                              <EyeOff className="w-3 h-3" /> Private
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold uppercase">
                              <Eye className="w-3 h-3" /> Public
                            </span>
                          )}
                        </td>

                        <td className="p-3 text-[11px]">
                          {coupon.applicabilityType === 'products' ? (
                            <span className={`font-bold ${(coupon.productIds?.length || 0) === 0 ? 'text-amber-600' : 'text-neutral-800'}`}>
                              {(coupon.productIds?.length || 0) === 0
                                ? '⚠ Specific Products (0 selected)'
                                : `Specific Products (${coupon.productIds!.length})`}
                            </span>
                          ) : coupon.applicabilityType === 'categories' ? (
                            <span className={`font-bold ${(coupon.categoryKeys?.length || 0) === 0 ? 'text-amber-600' : 'text-neutral-800'}`}>
                              {(coupon.categoryKeys?.length || 0) === 0
                                ? '⚠ Specific Categories (0 selected)'
                                : `Specific Categories (${coupon.categoryKeys!.length})`}
                            </span>
                          ) : (
                            <span className="font-semibold text-neutral-700">All Products</span>
                          )}
                          {coupon.isFirstOrderOnly && (
                            <span className="block text-[9px] text-amber-700 font-bold uppercase mt-0.5">
                              First Order Only
                            </span>
                          )}
                        </td>

                        <td className="p-3 font-bold text-neutral-800">
                          {coupon.usageCount || 0} / {coupon.usageLimit || '∞'}
                          <span className="block text-[9px] font-normal text-neutral-400">
                            Per patron: {coupon.maximumUsagePerCustomer ?? '∞'}
                          </span>
                        </td>

                        <td className="p-3 text-[10px] text-neutral-600 whitespace-nowrap">
                          <div>Start: {coupon.startsAt ? new Date(coupon.startsAt).toLocaleDateString('en-IN') : 'Immediate'}</div>
                          <div>End: {coupon.expiresAt ? new Date(coupon.expiresAt).toLocaleDateString('en-IN') : 'No Expiry'}</div>
                        </td>

                        <td className="p-3">
                          <span
                            className={`text-[9px] font-black px-2 py-0.5 uppercase inline-block ${
                              status === 'active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : status === 'expired'
                                ? 'bg-amber-100 text-amber-800'
                                : status === 'exhausted'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-neutral-200 text-neutral-700'
                            }`}
                          >
                            {status}
                          </span>
                        </td>

                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopyPromoLink(coupon.code)}
                              className="p-1.5 border border-neutral-200 hover:border-neutral-900 text-neutral-600 hover:text-black cursor-pointer"
                              title="Copy Promotional Link (?coupon=...)"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditForm(coupon)}
                              className="p-1.5 border border-neutral-200 hover:border-neutral-900 text-neutral-600 hover:text-black cursor-pointer"
                              title="Edit Coupon"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openDuplicateForm(coupon)}
                              className="p-1.5 border border-neutral-200 hover:border-neutral-900 text-neutral-600 hover:text-black cursor-pointer"
                              title="Duplicate Coupon"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(coupon)}
                              className="p-1.5 border border-neutral-200 hover:border-neutral-900 text-neutral-600 hover:text-black cursor-pointer"
                              title={coupon.isActive ? 'Pause Coupon' : 'Activate Coupon'}
                            >
                              {coupon.isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(coupon)}
                              className="p-1.5 border border-neutral-200 hover:border-red-600 text-neutral-400 hover:text-red-600 cursor-pointer"
                              title="Delete Coupon"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 2: CAMPAIGN & COUPON ANALYTICS                                 */}
      {/* ===================================================================== */}
      {subTab === 'analytics' && (
        <div className="space-y-5">
          {/* Date Filter Bar */}
          <div className="bg-white border border-neutral-200 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 font-bold uppercase text-neutral-700">
              <Calendar className="w-4 h-4 text-[#E51E2B]" />
              <span>Coupon Performance Window</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: '7d', label: 'Last 7 Days' },
                { id: '30d', label: 'Last 30 Days' },
                { id: '90d', label: 'Last 90 Days' },
                { id: 'custom', label: 'Custom Range' }
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setAnalyticsRange(r.id as any)}
                  className={`px-3 py-1.5 text-[11px] font-bold uppercase border cursor-pointer ${
                    analyticsRange === r.id
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-900'
                  }`}
                >
                  {r.label}
                </button>
              ))}

              {analyticsRange === 'custom' && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="p-1.5 border border-neutral-300 text-xs"
                  />
                  <span>to</span>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="p-1.5 border border-neutral-300 text-xs"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Revenue Distinction Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="bg-white border border-neutral-200 p-4">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">Gross Order Value</span>
              <span className="text-xl font-black text-neutral-900 mt-1 block">
                ₹{Math.round(analytics?.summary?.grossOrderRevenue || 0).toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] text-neutral-500">Before promotional discounts</span>
            </div>
            <div className="bg-white border border-neutral-200 p-4">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">Total Discount Expenditure</span>
              <span className="text-xl font-black text-[#E51E2B] mt-1 block">
                -₹{Math.round(analytics?.summary?.totalDiscountGiven || 0).toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] text-neutral-500">
                Across {analytics?.summary?.totalRedemptions || 0} completed redemptions
              </span>
            </div>
            <div className="bg-white border border-neutral-200 p-4">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">Final Collected Revenue</span>
              <span className="text-xl font-black text-emerald-700 mt-1 block">
                ₹{Math.round(analytics?.summary?.collectedRevenue || 0).toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] text-neutral-500">Net collected after discounts</span>
            </div>
            <div className="bg-white border border-neutral-200 p-4">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">Promo Link Visits</span>
              <span className="text-xl font-black text-blue-700 mt-1 block">
                {analytics?.summary?.linkVisits || 0}
              </span>
              <span className="text-[10px] text-neutral-500">Tracked separately from redemptions</span>
            </div>
          </div>

          {/* Public vs Private & Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-neutral-200 p-4 space-y-3">
              <h3 className="text-xs font-black uppercase text-neutral-900 flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#E51E2B]" /> Public vs Private Performance
              </h3>
              <div className="space-y-2 text-xs">
                {(analytics?.byVisibility || []).map((v: any) => (
                  <div key={v.visibility} className="p-3 bg-neutral-50 border border-neutral-200 flex justify-between items-center">
                    <div>
                      <span className="font-black uppercase">{v.visibility} Coupons</span>
                      <span className="block text-[10px] text-neutral-500">
                        {v.couponCount} configured · {v.redemptions} redemptions
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-black text-emerald-700 block">
                        ₹{Math.round(Number(v.collectedRevenue || 0)).toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] text-[#E51E2B]">
                        Disc: -₹{Math.round(Number(v.discountGiven || 0)).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-neutral-200 p-4 space-y-3">
              <h3 className="text-xs font-black uppercase text-neutral-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#E51E2B]" /> Category Performance (Instagram, Student, etc.)
              </h3>
              <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                {(analytics?.byCategory || []).map((cat: any) => (
                  <div key={cat.categorySlug} className="p-2.5 bg-neutral-50 border border-neutral-200 flex justify-between items-center">
                    <div>
                      <span className="font-bold text-neutral-900">{cat.categoryName}</span>
                      <span className="block text-[10px] text-neutral-500">
                        {cat.couponCount} coupons · {cat.redemptions} orders
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-black text-neutral-900 block">
                        ₹{Math.round(Number(cat.collectedRevenue || 0)).toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] text-[#E51E2B]">
                        -₹{Math.round(Number(cat.discountGiven || 0)).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Top Coupons & Influencer Leaderboard */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-neutral-200 p-4 space-y-3">
              <h3 className="text-xs font-black uppercase text-neutral-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-[#E51E2B]" /> Top Redeemed Coupons
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-neutral-200 text-[10px] uppercase text-neutral-500">
                      <th className="py-2">Code</th>
                      <th className="py-2">Orders</th>
                      <th className="py-2">Clicks</th>
                      <th className="py-2">AOV</th>
                      <th className="py-2 text-right">Collected</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {(analytics?.byCoupon || []).map((row: any) => (
                      <tr key={row.id}>
                        <td className="py-2 font-black">
                          {row.code}
                          <span className="block text-[9px] font-normal text-neutral-400">
                            {row.visibility} · {row.categoryName}
                          </span>
                        </td>
                        <td className="py-2 font-bold">{row.redemptions}</td>
                        <td className="py-2 text-neutral-500">{row.linkVisits}</td>
                        <td className="py-2">₹{Math.round(Number(row.averageOrderValue || 0)).toLocaleString('en-IN')}</td>
                        <td className="py-2 text-right font-black text-emerald-700">
                          ₹{Math.round(Number(row.collectedRevenue || 0)).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-neutral-200 p-4 space-y-3">
              <h3 className="text-xs font-black uppercase text-neutral-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#E51E2B]" /> Influencer &amp; Campaign Attribution
              </h3>
              {(analytics?.byInfluencer || []).length === 0 && (analytics?.byCampaign || []).length === 0 ? (
                <p className="text-xs text-neutral-400 py-6 text-center">
                  No influencer or campaign redemptions recorded in this date window yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-neutral-200 text-[10px] uppercase text-neutral-500">
                        <th className="py-2">Campaign / Influencer</th>
                        <th className="py-2">Orders</th>
                        <th className="py-2">Discount</th>
                        <th className="py-2 text-right">Collected</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {(analytics?.byCampaign || []).map((camp: any) => (
                        <tr key={camp.id}>
                          <td className="py-2">
                            <span className="font-black text-neutral-900">{camp.campaignName}</span>
                            <span className="block text-[10px] text-neutral-500">
                              {camp.influencerName ? `Influencer: ${camp.influencerName}` : camp.source || 'Campaign'}
                              {camp.linkVisits ? ` · ${camp.linkVisits} visits` : ''}
                            </span>
                          </td>
                          <td className="py-2 font-bold">{camp.redemptions}</td>
                          <td className="py-2 text-[#E51E2B]">
                            -₹{Math.round(Number(camp.discountGiven || 0)).toLocaleString('en-IN')}
                          </td>
                          <td className="py-2 text-right font-black text-emerald-700">
                            ₹{Math.round(Number(camp.collectedRevenue || 0)).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 3: REDEMPTION LEDGER                                           */}
      {/* ===================================================================== */}
      {subTab === 'redemptions' && (
        <div className="bg-white border border-neutral-200 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-neutral-100 border-b border-neutral-200 text-[10px] font-black uppercase text-neutral-600">
                <th className="p-3">Order #</th>
                <th className="p-3">Coupon</th>
                <th className="p-3">Patron / Guest</th>
                <th className="p-3">Attribution</th>
                <th className="p-3">Eligible Amt</th>
                <th className="p-3">Discount</th>
                <th className="p-3">Order Final</th>
                <th className="p-3">Status</th>
                <th className="p-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {redemptions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-neutral-400">
                    No coupon redemptions recorded yet.
                  </td>
                </tr>
              ) : (
                redemptions.map((r) => (
                  <tr key={r.id} className="hover:bg-neutral-50">
                    <td className="p-3 font-bold text-neutral-900">{r.order_number}</td>
                    <td className="p-3 font-black">{r.coupon_code}</td>
                    <td className="p-3 text-[11px]">
                      {r.customer_email || (r.guest_identifier ? `Guest (${r.guest_identifier.slice(0, 8)}...)` : 'Patron')}
                    </td>
                    <td className="p-3 text-[10px] text-neutral-500">
                      {r.influencer_name || r.attribution_source || 'Checkout'}
                    </td>
                    <td className="p-3">₹{Number(r.eligible_amount || 0).toLocaleString('en-IN')}</td>
                    <td className="p-3 font-bold text-[#E51E2B]">
                      -₹{Number(r.discount_amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 font-bold">₹{Number(r.order_final_amount || 0).toLocaleString('en-IN')}</td>
                    <td className="p-3">
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 uppercase ${
                          r.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="p-3 text-[10px] text-neutral-500 whitespace-nowrap">
                      {new Date(r.redeemed_at).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ===================================================================== */}
      {/* CREATE / EDIT / DUPLICATE COUPON MODAL                                */}
      {/* ===================================================================== */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border-2 border-neutral-900 max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl">
            {/* Modal Header */}
            <div className="p-4 border-b border-neutral-200 bg-neutral-50 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#E51E2B] tracking-widest">
                  {formState.id ? 'EDIT PROMOTION' : 'CREATE NEW PROMOTION'}
                </span>
                <h3 className="text-base font-black uppercase text-neutral-900">
                  {formState.code ? `Coupon: ${formState.code}` : 'Configure Coupon Rules'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSaveCoupon} className="overflow-y-auto p-5 space-y-6 text-xs flex-1">
              {/* SECTION 1 – BASIC INFORMATION */}
              <section className="space-y-3 border-b border-neutral-200 pb-5">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-neutral-900">
                  1. Basic Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Coupon Code *</label>
                    <input
                      type="text"
                      value={formState.code || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                      placeholder="e.g. INSTA20"
                      className="w-full p-2 border border-neutral-300 font-black uppercase bg-neutral-50"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Internal Coupon Name</label>
                    <input
                      type="text"
                      value={formState.internalName || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, internalName: e.target.value }))}
                      placeholder="e.g. Nov Instagram Reels Drop"
                      className="w-full p-2 border border-neutral-300 bg-neutral-50"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-bold text-neutral-700 uppercase">Marketing Category</label>
                      <button
                        type="button"
                        onClick={() => setIsAddingCategory(!isAddingCategory)}
                        className="text-[10px] font-bold text-[#E51E2B] hover:underline uppercase cursor-pointer"
                      >
                        {isAddingCategory ? 'Cancel' : '+ New Category'}
                      </button>
                    </div>
                    {isAddingCategory ? (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          placeholder="Category name"
                          className="flex-1 p-2 border border-neutral-300 bg-neutral-50 text-xs"
                        />
                        <button
                          type="button"
                          onClick={handleAddCategory}
                          className="px-3 bg-neutral-900 text-white font-bold uppercase text-[10px] cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <select
                        value={formState.categoryId || ''}
                        onChange={(e) => setFormState((p) => ({ ...p, categoryId: e.target.value }))}
                        className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
                <div>
                  <label className="font-bold text-neutral-700 uppercase block mb-1">
                    Customer-Facing Description
                  </label>
                  <input
                    type="text"
                    value={formState.description || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
                    placeholder="e.g. Get 20% off on orders above ₹999"
                    className="w-full p-2 border border-neutral-300 bg-neutral-50"
                  />
                </div>
              </section>

              {/* SECTION 2 – VISIBILITY */}
              <section className="space-y-3 border-b border-neutral-200 pb-5">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-neutral-900">
                  2. Coupon Visibility <span className="font-normal text-neutral-500">(Independent of Marketing Category)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormState((p) => ({ ...p, visibility: 'public' }))}
                    className={`p-3.5 border-2 text-left cursor-pointer transition-all ${
                      formState.visibility === 'public'
                        ? 'border-neutral-900 bg-blue-50/50'
                        : 'border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black uppercase flex items-center gap-1.5 text-neutral-900">
                        <Eye className="w-4 h-4 text-blue-600" /> Public Coupon
                      </span>
                      {formState.visibility === 'public' && <Check className="w-4 h-4 text-neutral-900" />}
                    </div>
                    <p className="text-[11px] text-neutral-600 mt-1">
                      Visible in the checkout Available Offers modal when eligible. Customers can tap Apply directly.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormState((p) => ({ ...p, visibility: 'private' }))}
                    className={`p-3.5 border-2 text-left cursor-pointer transition-all ${
                      formState.visibility === 'private'
                        ? 'border-neutral-900 bg-purple-50/50'
                        : 'border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black uppercase flex items-center gap-1.5 text-neutral-900">
                        <EyeOff className="w-4 h-4 text-purple-600" /> Private / Hidden Coupon
                      </span>
                      {formState.visibility === 'private' && <Check className="w-4 h-4 text-neutral-900" />}
                    </div>
                    <p className="text-[11px] text-neutral-600 mt-1">
                      Never exposed in checkout offers or public APIs. Redeemable via manual code entry or ?coupon= links.
                    </p>
                  </button>
                </div>
              </section>

              {/* SECTION 3 – DISCOUNT CONFIGURATION */}
              <section className="space-y-3 border-b border-neutral-200 pb-5">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-neutral-900">
                  3. Discount Configuration
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Discount Type</label>
                    <select
                      value={formState.discountType || 'percentage'}
                      onChange={(e) => setFormState((p) => ({ ...p, discountType: e.target.value as any }))}
                      className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
                    >
                      <option value="percentage">Percentage Discount (%)</option>
                      <option value="fixed">Fixed Amount Discount (₹)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">
                      {formState.discountType === 'percentage' ? 'Percentage (%) *' : 'Discount Amount (₹) *'}
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={formState.discountType === 'percentage' ? 100 : 50000}
                      value={formState.discountValue ?? 10}
                      onChange={(e) => setFormState((p) => ({ ...p, discountValue: Number(e.target.value) }))}
                      className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Maximum Discount Cap (₹)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="No cap"
                      value={formState.maximumDiscount ?? ''}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          maximumDiscount: e.target.value ? Number(e.target.value) : undefined
                        }))
                      }
                      className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
                    />
                  </div>
                </div>
              </section>

              {/* SECTION 4 – PRODUCT APPLICABILITY */}
              <section className="space-y-3 border-b border-neutral-200 pb-5">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-neutral-900">
                  4. Product Applicability <span className="font-normal text-neutral-500">(Independent of Visibility &amp; Category)</span>
                </h4>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'all', label: 'All Products' },
                    { id: 'products', label: 'Specific Products' },
                    { id: 'categories', label: 'Specific Categories' }
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setFormState((p) => ({ ...p, applicabilityType: mode.id as any }))}
                      className={`p-2.5 border-2 font-bold uppercase text-center cursor-pointer ${
                        formState.applicabilityType === mode.id
                          ? 'border-neutral-900 bg-neutral-900 text-white'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-500'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {formState.applicabilityType === 'products' && (formState.productIds || []).length === 0 && (
                  <p className="text-[11px] text-amber-800 font-bold bg-amber-50 border border-amber-300 p-2.5">
                    ⚠ Select at least one product below, or switch to All Products before saving.
                  </p>
                )}

                {formState.applicabilityType === 'categories' && (formState.categoryKeys || []).length === 0 && (
                  <p className="text-[11px] text-amber-800 font-bold bg-amber-50 border border-amber-300 p-2.5">
                    ⚠ Select at least one category below, or switch to All Products before saving.
                  </p>
                )}

                {formState.applicabilityType === 'products' && (
                  <div className="border border-neutral-300 p-3 space-y-2 bg-neutral-50">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase text-neutral-600">
                        Selected Products: {(formState.productIds || []).length}
                      </span>
                      <input
                        type="text"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Search products..."
                        className="px-2.5 py-1 border border-neutral-300 bg-white text-xs w-56"
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {(dbProductRefs.length > 0 ? dbProductRefs : productsList)
                        .filter((p) => !productSearch.trim() || p.name.toLowerCase().includes(productSearch.toLowerCase()))
                        .map((prod) => {
                          const checked = (formState.productIds || []).includes(prod.id);
                          return (
                            <label
                              key={prod.id}
                              className={`flex items-center gap-2 p-2 border text-xs cursor-pointer ${
                                checked ? 'border-neutral-900 bg-white font-bold' : 'border-neutral-200 bg-white/70'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleProductSelection(prod.id)}
                              />
                              <span className="truncate flex-1">{prod.name}</span>
                              <span className="text-[10px] text-neutral-500 shrink-0">₹{prod.price}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}

                {formState.applicabilityType === 'categories' && (
                  <div className="border border-neutral-300 p-3 space-y-2 bg-neutral-50">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase text-neutral-600">
                        Selected Categories: {(formState.categoryKeys || []).length}
                      </span>
                      <input
                        type="text"
                        value={categorySearch}
                        onChange={(e) => setCategorySearch(e.target.value)}
                        placeholder="Search categories..."
                        className="px-2.5 py-1 border border-neutral-300 bg-white text-xs w-56"
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {availableProductCategories
                        .filter(
                          (cat) => !categorySearch.trim() || cat.label.toLowerCase().includes(categorySearch.toLowerCase())
                        )
                        .map((cat) => {
                          const checked = (formState.categoryKeys || []).some(
                            (ck) => ck.key.toLowerCase() === cat.key.toLowerCase()
                          );
                          return (
                            <label
                              key={cat.key}
                              className={`flex items-center gap-2 p-2 border text-xs cursor-pointer ${
                                checked ? 'border-neutral-900 bg-white font-bold' : 'border-neutral-200 bg-white/70'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleCategorySelection(cat)}
                              />
                              <span className="truncate">{cat.label}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}
              </section>

              {/* SECTION 5 – REDEMPTION CONDITIONS */}
              <section className="space-y-3 border-b border-neutral-200 pb-5">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-neutral-900">
                  5. Redemption Conditions
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Min Order Amount (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={formState.minimumOrderAmount ?? 0}
                      onChange={(e) => setFormState((p) => ({ ...p, minimumOrderAmount: Number(e.target.value) }))}
                      className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Max Total Redemptions</label>
                    <input
                      type="number"
                      min="1"
                      placeholder="Unlimited"
                      value={formState.usageLimit ?? ''}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          usageLimit: e.target.value ? Number(e.target.value) : undefined
                        }))
                      }
                      className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">
                      Max Usage Per Customer
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="Blank = Unlimited"
                      value={formState.maximumUsagePerCustomer ?? ''}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          maximumUsagePerCustomer: e.target.value ? Number(e.target.value) : null
                        }))
                      }
                      className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-neutral-700 uppercase block mb-1">
                    Restrict to Specific Customer Emails (Optional, comma-separated)
                  </label>
                  <input
                    type="text"
                    value={emailsInput}
                    onChange={(e) => setEmailsInput(e.target.value)}
                    placeholder="vip1@example.com, student@college.edu"
                    className="w-full p-2 border border-neutral-300 bg-neutral-50"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-1">
                  <label className="flex items-center gap-2 p-2.5 border border-neutral-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formState.isFirstOrderOnly)}
                      onChange={(e) => setFormState((p) => ({ ...p, isFirstOrderOnly: e.target.checked }))}
                    />
                    <span className="font-bold text-[11px]">First-Order Only</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 border border-neutral-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formState.isNewCustomerOnly)}
                      onChange={(e) => setFormState((p) => ({ ...p, isNewCustomerOnly: e.target.checked }))}
                    />
                    <span className="font-bold text-[11px]">New Customer Only</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 border border-neutral-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formState.canStack)}
                      onChange={(e) => setFormState((p) => ({ ...p, canStack: e.target.checked }))}
                    />
                    <span className="font-bold text-[11px]">Allow Stacking</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 border border-neutral-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formState.showLockedOffer !== false}
                      onChange={(e) => setFormState((p) => ({ ...p, showLockedOffer: e.target.checked }))}
                    />
                    <span className="font-bold text-[11px]">Show Locked Unlock Hint</span>
                  </label>
                </div>
              </section>

              {/* SECTION 6 – VALIDITY */}
              <section className="space-y-3 border-b border-neutral-200 pb-5">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-neutral-900">
                  6. Validity Window &amp; Status
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Start Date &amp; Time</label>
                    <input
                      type="datetime-local"
                      value={formState.startsAt || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, startsAt: e.target.value }))}
                      className="w-full p-2 border border-neutral-300 bg-neutral-50"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Expiration Date &amp; Time</label>
                    <input
                      type="datetime-local"
                      value={formState.expiresAt || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, expiresAt: e.target.value }))}
                      className="w-full p-2 border border-neutral-300 bg-neutral-50"
                    />
                  </div>
                  <label className="flex items-center gap-2 p-2.5 border border-neutral-300 bg-neutral-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formState.isActive !== false}
                      onChange={(e) => setFormState((p) => ({ ...p, isActive: e.target.checked }))}
                    />
                    <span className="font-black uppercase text-xs">Coupon Active</span>
                  </label>
                </div>
              </section>

              {/* SECTION 7 – CAMPAIGN TRACKING */}
              <section className="space-y-3">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-neutral-900">
                  7. Campaign &amp; Influencer Tracking
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Campaign Name</label>
                    <input
                      type="text"
                      value={formState.campaignName || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, campaignName: e.target.value }))}
                      placeholder="e.g. Campus Fest 2026"
                      className="w-full p-2 border border-neutral-300 bg-neutral-50"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Campaign Source</label>
                    <input
                      type="text"
                      value={formState.campaignSource || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, campaignSource: e.target.value }))}
                      placeholder="e.g. instagram, whatsapp, poster"
                      className="w-full p-2 border border-neutral-300 bg-neutral-50"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Influencer / Affiliate Name</label>
                    <input
                      type="text"
                      value={formState.influencerName || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, influencerName: e.target.value }))}
                      placeholder="e.g. HARSH"
                      className="w-full p-2 border border-neutral-300 bg-neutral-50"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-neutral-700 uppercase block mb-1">Affiliate ID</label>
                    <input
                      type="text"
                      value={formState.affiliateId || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, affiliateId: e.target.value }))}
                      placeholder="Optional ID"
                      className="w-full p-2 border border-neutral-300 bg-neutral-50"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-bold text-neutral-700 uppercase block mb-1">Internal Notes (Admin Only)</label>
                  <textarea
                    rows={2}
                    value={formState.internalNotes || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, internalNotes: e.target.value }))}
                    placeholder="Private campaign notes, commission agreements, or poster placement details..."
                    className="w-full p-2 border border-neutral-300 bg-neutral-50"
                  />
                </div>
              </section>

              {/* Modal Footer */}
              <div className="pt-4 border-t border-neutral-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 border border-neutral-300 hover:bg-neutral-100 font-bold uppercase text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#E51E2B] hover:bg-neutral-900 text-white font-black uppercase text-xs cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCouponsManager;
