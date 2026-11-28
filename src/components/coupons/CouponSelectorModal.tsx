import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { couponsService, type PublicAvailableCoupon } from '../../services/coupons.service';
import type { CartItem } from '../../types/store';
import type { AppliedCouponEntry, CouponAttributionSource } from '../../hooks/useCartCoupons';

interface CouponSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartSubtotal: number;
  cartItems?: CartItem[];
  appliedCoupon: any;
  appliedCoupons?: AppliedCouponEntry[];
  onApplyCoupon: (code: string, source?: CouponAttributionSource) => Promise<boolean>;
  onRemoveCoupon: (code?: string) => void;
  customerId?: string | null;
  customerEmail?: string | null;
}

export const CouponSelectorModal: React.FC<CouponSelectorModalProps> = ({
  isOpen,
  onClose,
  cartSubtotal,
  cartItems = [],
  appliedCoupon,
  appliedCoupons = [],
  onApplyCoupon,
  onRemoveCoupon,
  customerId,
  customerEmail
}) => {
  const [offers, setOffers] = useState<PublicAvailableCoupon[]>([]);
  const [offersLoading, setOffersLoading] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setErrorMessage('');
    setOffersLoading(true);
    couponsService
      .getPublicAvailableCoupons({
        items: cartItems,
        subtotal: cartSubtotal,
        customerId: customerId || null,
        customerEmail: customerEmail || null
      })
      .then((list) => {
        if (!active) return;
        setOffers(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setOffers([]);
      })
      .finally(() => {
        if (active) setOffersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, cartSubtotal, customerId, customerEmail, cartItems]);

  const appliedCodesSet = useMemo(() => {
    const s = new Set<string>();
    for (const c of appliedCoupons) {
      if (c?.code) s.add(c.code.toUpperCase());
    }
    if (appliedCoupon?.code) {
      for (const part of String(appliedCoupon.code).split('+')) {
        const clean = part.trim().toUpperCase();
        if (clean) s.add(clean);
      }
    }
    return s;
  }, [appliedCoupons, appliedCoupon]);

  const visibleOffers = useMemo(() => {
    // Show eligible coupons always.
    // Show locked/ineligible coupons when show_locked_offer=true — regardless of eligibleAmount,
    // so customers see WHY a coupon isn't applying (shortfall, no eligible products, etc.)
    return offers.filter(
      (c) => c.isEligible || (c.showLockedOffer && !c.isEligible)
    );
  }, [offers]);

  const eligibleOffersCount = useMemo(
    () => visibleOffers.filter((c) => c.isEligible).length,
    [visibleOffers]
  );

  if (!isOpen) return null;

  const handleApply = async (codeToApply: string, source: CouponAttributionSource) => {
    const clean = codeToApply.trim().toUpperCase();
    if (!clean) return;
    setLoadingCode(clean);
    setErrorMessage('');
    try {
      const success = await onApplyCoupon(clean, source);
      if (success) {
        setManualCode('');
        onClose();
      } else {
        setErrorMessage(`Coupon "${clean}" could not be applied. Check order conditions.`);
      }
    } catch {
      setErrorMessage('Could not validate coupon. Please try again.');
    } finally {
      setLoadingCode(null);
    }
  };

  const renderApplicabilityNote = (coupon: PublicAvailableCoupon) => {
    if (coupon.applicabilityType === 'products' && coupon.allowedProductNames && coupon.allowedProductNames.length > 0) {
      const preview = coupon.allowedProductNames.slice(0, 2).join(', ');
      const extra = coupon.allowedProductNames.length > 2 ? ` +${coupon.allowedProductNames.length - 2} more` : '';
      return `Applies to: ${preview}${extra}`;
    }
    if (coupon.applicabilityType === 'categories' && coupon.allowedCategoryNames && coupon.allowedCategoryNames.length > 0) {
      return `Categories: ${coupon.allowedCategoryNames.join(', ')}`;
    }
    if (coupon.applicabilityType === 'all') {
      return 'Valid for all catalog drops';
    }
    return 'Selected catalog items';
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 font-mono">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className="bg-white max-w-md w-full border-2 border-neutral-900 shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-200 bg-neutral-50 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-[#E51E2B] text-white rounded-full flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                <line x1="7" y1="7" x2="7.01" y2="7" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black uppercase text-neutral-900 tracking-wider">
                Apply Coupon
              </h3>
              <p className="text-[10px] text-neutral-500 uppercase tracking-tight">
                Current Bag: ₹{cartSubtotal.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-500 hover:text-[#E51E2B] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
          {/* Manual Input Field (Public & Private codes supported via backend validation) */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block">
              Have an Exclusive Code?
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="ENTER COUPON CODE"
                className="flex-1 px-3 py-2.5 border border-neutral-300 text-xs font-mono tracking-wider uppercase focus:outline-none focus:border-neutral-900"
              />
              <button
                type="button"
                disabled={!manualCode.trim() || loadingCode === manualCode.trim().toUpperCase()}
                onClick={() => handleApply(manualCode, 'manual')}
                className="px-4 py-2.5 bg-neutral-900 text-white text-xs font-bold uppercase tracking-wider hover:bg-[#E51E2B] transition-colors disabled:opacity-40 cursor-pointer shrink-0"
              >
                {loadingCode === manualCode.trim().toUpperCase() ? '...' : 'Apply'}
              </button>
            </div>
            {errorMessage && (
              <p className="text-[11px] text-[#E51E2B] font-bold mt-1">{errorMessage}</p>
            )}
          </div>

          {/* Currently Applied Coupon(s) Bar */}
          {appliedCoupons.length > 0 ? (
            <div className="space-y-2">
              {appliedCoupons.map((entry) => (
                <div
                  key={entry.code}
                  className="p-3 bg-emerald-50 border border-emerald-300 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-emerald-600 text-white rounded-full flex items-center justify-center shrink-0">
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                    <div>
                      <span className="font-extrabold text-emerald-900 uppercase tracking-wider">
                        {entry.code}
                      </span>
                      <span className="text-emerald-700 font-bold ml-2">
                        Applied (-₹{entry.discount.toLocaleString('en-IN')})
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveCoupon(entry.code);
                      setErrorMessage('');
                    }}
                    className="text-[11px] font-bold uppercase text-red-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : (
            appliedCoupon && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 bg-emerald-600 text-white rounded-full flex items-center justify-center shrink-0">
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <div>
                    <span className="font-extrabold text-emerald-900 uppercase tracking-wider">
                      {appliedCoupon.code}
                    </span>
                    <span className="text-emerald-700 font-bold ml-2">Applied</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onRemoveCoupon();
                    setErrorMessage('');
                  }}
                  className="text-[11px] font-bold uppercase text-red-600 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )
          )}

          {/* Available Public Offers List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-neutral-900">
                Available Offers ({eligibleOffersCount})
              </h4>
              <span className="text-[10px] text-neutral-400 uppercase">
                Tap to Apply
              </span>
            </div>

            {offersLoading ? (
              <div className="p-6 text-center text-xs text-neutral-400 border border-neutral-200">
                Checking available offers for your bag...
              </div>
            ) : visibleOffers.length === 0 ? (
              <div className="p-5 text-center text-[11px] text-neutral-500 border border-dashed border-neutral-300 bg-neutral-50">
                No public offers match your current bag. Have a promo code? Enter it above.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleOffers.map((coupon) => {
                  const isCurrent = appliedCodesSet.has(coupon.code.toUpperCase());
                  const minReq = coupon.minimumOrderAmount || 0;
                  const isEligible = coupon.isEligible;
                  const savings = coupon.savingsAmount || 0;
                  const shortfall = coupon.shortfallAmount || 0;

                  return (
                    <div
                      key={coupon.id || coupon.code}
                      className={`relative p-3.5 border transition-all ${
                        isCurrent
                          ? 'border-emerald-500 bg-emerald-50/50'
                          : isEligible
                          ? 'border-neutral-300 hover:border-neutral-900 bg-white'
                          : 'border-neutral-200 bg-neutral-50/70 opacity-85'
                      }`}
                    >
                      {/* Top Row: Coupon Code Badge & Apply Action */}
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-neutral-100 border border-dashed border-neutral-400 text-neutral-900 text-xs font-black uppercase tracking-wider">
                            <span>{coupon.code}</span>
                            <span className="text-[10px] font-bold text-[#E51E2B]">
                              {coupon.discountType === 'percentage'
                                ? `${coupon.discountValue}% OFF`
                                : `₹${coupon.discountValue} OFF`}
                            </span>
                            {coupon.canStack && (
                              <span className="text-[9px] px-1 py-0.5 bg-neutral-800 text-white font-bold">
                                STACKABLE
                              </span>
                            )}
                          </div>

                          {/* Description */}
                          {coupon.description && (
                            <p className="text-[11px] text-neutral-700 font-bold mt-1.5 leading-snug">
                              {coupon.description}
                            </p>
                          )}
                        </div>

                        {/* Action Button */}
                        <div className="shrink-0">
                          {isCurrent ? (
                            <button
                              type="button"
                              onClick={() => onRemoveCoupon(coupon.code)}
                              className="px-3 py-1.5 bg-neutral-200 hover:bg-neutral-300 text-neutral-800 text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
                            >
                              Remove
                            </button>
                          ) : isEligible ? (
                            <button
                              type="button"
                              disabled={loadingCode === coupon.code}
                              onClick={() => handleApply(coupon.code, 'public_modal')}
                              className="px-3.5 py-1.5 bg-neutral-900 hover:bg-[#E51E2B] text-white text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors shadow-xs"
                            >
                              {loadingCode === coupon.code ? '...' : 'Apply'}
                            </button>
                          ) : (
                            <span className="px-2.5 py-1 bg-neutral-200 text-neutral-500 text-[9px] font-bold uppercase tracking-wider inline-block">
                              Locked
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Savings or Locked Condition Details */}
                      <div className="mt-2.5 pt-2 border-t border-neutral-200/60 text-[10px]">
                        {isEligible ? (
                          <div className="flex items-center gap-1 text-emerald-700 font-bold">
                            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Save ₹{savings.toLocaleString('en-IN')} on this order!</span>
                            {minReq > 0 && (
                              <span className="text-neutral-400 font-normal ml-auto">
                                (Min: ₹{minReq.toLocaleString('en-IN')})
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center justify-between text-neutral-500">
                            <span className="text-amber-700 font-bold">
                              {coupon.ineligibleReason
                                ? coupon.ineligibleReason
                                : shortfall > 0
                                ? `Add items worth ₹${shortfall.toLocaleString('en-IN')} more to unlock`
                                : 'Conditions not met for your current bag'}
                            </span>
                            {minReq > 0 && shortfall > 0 && (
                              <span className="font-mono text-neutral-400">
                                Min: ₹{minReq.toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Terms notes */}
                        <div className="flex flex-wrap gap-2 text-neutral-400 text-[9px] mt-1.5">
                          <span>
                            • {coupon.maximumUsagePerCustomer ? `Max ${coupon.maximumUsagePerCustomer} use(s)/customer` : 'Multi-use eligible'}
                          </span>
                          {coupon.isFirstOrderOnly && <span>• First order only</span>}
                          {coupon.maximumDiscount && (
                            <span>• Max discount ₹{coupon.maximumDiscount}</span>
                          )}
                          <span>• {renderApplicabilityNote(coupon)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 border-t border-neutral-200 bg-neutral-50 text-center shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 bg-white border border-neutral-300 hover:border-black text-neutral-900 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
};
