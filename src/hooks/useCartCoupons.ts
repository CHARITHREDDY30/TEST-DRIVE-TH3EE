import { useState, useEffect, useCallback, useRef } from 'react';
import type { CartItem } from '../types/store';
import { couponsService } from '../services/coupons.service';

export type CouponAttributionSource = 'link' | 'public_modal' | 'manual';

export interface AppliedCouponEntry {
  code: string;
  discount: number;
  eligibleAmount: number;
  canStack: boolean;
  attributionSource: CouponAttributionSource;
  coupon: any;
}

const SELECTED_COUPONS_STORAGE_KEY = 'th3ee_selected_cart_coupons';

function readStoredSelections(): Array<{ code: string; attributionSource: CouponAttributionSource }> {
  if (typeof window === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(SELECTED_COUPONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.code === 'string' && x.code.trim())
      .map((x) => ({
        code: x.code.trim().toUpperCase(),
        attributionSource: (x.attributionSource as CouponAttributionSource) || 'manual'
      }));
  } catch {
    return [];
  }
}

function writeStoredSelections(entries: AppliedCouponEntry[]) {
  if (typeof window === 'undefined') return;
  try {
    if (entries.length === 0) {
      sessionStorage.removeItem(SELECTED_COUPONS_STORAGE_KEY);
    } else {
      sessionStorage.setItem(
        SELECTED_COUPONS_STORAGE_KEY,
        JSON.stringify(entries.map((e) => ({ code: e.code, attributionSource: e.attributionSource })))
      );
    }
  } catch {}
}

export function useCartCoupons(params: {
  cart: CartItem[];
  cartSubtotal: number;
  customerId?: string | null;
  customerEmail?: string | null;
  showNotification?: (data: any) => void;
}) {
  const { cart, cartSubtotal, customerId, customerEmail, showNotification } = params;

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupons, setAppliedCoupons] = useState<AppliedCouponEntry[]>([]);
  const [couponMessage, setCouponMessage] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);

  const appliedRef = useRef<AppliedCouponEntry[]>([]);
  appliedRef.current = appliedCoupons;
  const validationSeqRef = useRef(0);
  const initializedRef = useRef(false);
  const lastCartSignatureRef = useRef<string>('');

  const cartSignature = `${cartSubtotal}|${customerId || ''}|${(customerEmail || '').toLowerCase()}|${cart
    .map((it) => `${it.id}:${it.quantity}:${it.price}`)
    .join(',')}`;

  const revalidateEntries = useCallback(
    async (
      selections: Array<{ code: string; attributionSource: CouponAttributionSource }>
    ): Promise<{ validEntries: AppliedCouponEntry[]; droppedMessage: string }> => {
      const validEntries: AppliedCouponEntry[] = [];
      let droppedMessage = '';
      for (const sel of selections) {
        const alreadyCodes = validEntries.map((e) => e.code);
        const res = await couponsService.validateCoupon(
          sel.code,
          cartSubtotal,
          customerId || null,
          customerEmail || null,
          cart,
          alreadyCodes
        );
        if (res.valid) {
          validEntries.push({
            code: res.coupon?.code || sel.code,
            discount: res.discount,
            eligibleAmount: res.eligibleAmount ?? cartSubtotal,
            canStack: Boolean(res.coupon?.canStack),
            attributionSource: sel.attributionSource,
            coupon: res.coupon || { code: sel.code }
          });
        } else if (!droppedMessage) {
          droppedMessage = res.message || `Coupon ${sel.code} is no longer eligible for this bag.`;
        }
      }
      return { validEntries, droppedMessage };
    },
    [cart, cartSubtotal, customerId, customerEmail]
  );

  // Initial hydrate (from selected session coupons + pending ?coupon=CODE promo link) and dynamic revalidation
  useEffect(() => {
    if (cart.length === 0 || cartSubtotal <= 0) {
      if (appliedRef.current.length > 0) {
        setAppliedCoupons([]);
        writeStoredSelections([]);
      }
      lastCartSignatureRef.current = cartSignature;
      return;
    }

    const seq = ++validationSeqRef.current;

    const runSync = async () => {
      if (!initializedRef.current) {
        initializedRef.current = true;
        lastCartSignatureRef.current = cartSignature;

        const stored = readStoredSelections();
        let nextEntries: AppliedCouponEntry[] = [];
        let noticeMsg = '';

        if (stored.length > 0) {
          const { validEntries, droppedMessage } = await revalidateEntries(stored);
          if (seq !== validationSeqRef.current) return;
          nextEntries = validEntries;
          if (droppedMessage) noticeMsg = droppedMessage;
        }

        const pendingPromo = couponsService.getPendingPromoCode();
        if (pendingPromo) {
          couponsService.clearPendingPromoCode();
          const alreadySelected = nextEntries.some(
            (e) => e.code.toUpperCase() === pendingPromo.toUpperCase()
          );

          if (!alreadySelected) {
            const promoRes = await couponsService.validateCoupon(
              pendingPromo,
              cartSubtotal,
              customerId || null,
              customerEmail || null,
              cart,
              nextEntries.map((e) => e.code)
            );
            if (seq !== validationSeqRef.current) return;

            if (promoRes.valid) {
              nextEntries = [
                ...nextEntries,
                {
                  code: promoRes.coupon?.code || pendingPromo,
                  discount: promoRes.discount,
                  eligibleAmount: promoRes.eligibleAmount ?? cartSubtotal,
                  canStack: Boolean(promoRes.coupon?.canStack),
                  attributionSource: 'link',
                  coupon: promoRes.coupon || { code: pendingPromo }
                }
              ];
              noticeMsg = promoRes.message || `Promo link ${pendingPromo} applied (-₹${promoRes.discount})`;
              if (showNotification) {
                showNotification({
                  type: 'success',
                  message: `Promotional code ${pendingPromo} applied (-₹${promoRes.discount})`
                });
              }
            } else {
              const linkMsg =
                nextEntries.length > 0
                  ? `Promo link ${pendingPromo} could not be combined with ${nextEntries.map((e) => e.code).join(', ')}. ${promoRes.message || ''}`
                  : promoRes.message || `Promotional code ${pendingPromo} is not eligible for your current bag.`;
              noticeMsg = linkMsg.trim();
              if (showNotification) {
                showNotification({ type: 'info', message: noticeMsg });
              }
            }
          }
        }

        setAppliedCoupons(nextEntries);
        writeStoredSelections(nextEntries);
        if (noticeMsg) setCouponMessage(noticeMsg);
        return;
      }

      // Dynamic revalidation on cart / customer changes when coupons are already applied
      if (lastCartSignatureRef.current !== cartSignature) {
        lastCartSignatureRef.current = cartSignature;
        const current = appliedRef.current;
        if (current.length === 0) return;

        const { validEntries, droppedMessage } = await revalidateEntries(
          current.map((e) => ({ code: e.code, attributionSource: e.attributionSource }))
        );
        if (seq !== validationSeqRef.current) return;

        setAppliedCoupons(validEntries);
        writeStoredSelections(validEntries);
        if (droppedMessage) {
          setCouponMessage(droppedMessage);
          if (showNotification) {
            showNotification({ type: 'info', message: droppedMessage });
          }
        }
      }
    };

    runSync().catch(() => {});
  }, [cartSignature, cart.length, cartSubtotal, customerId, customerEmail, revalidateEntries, showNotification]);

  const applyCouponByCode = useCallback(
    async (code: string, source: CouponAttributionSource = 'manual'): Promise<boolean> => {
      const clean = (code || '').trim().toUpperCase();
      if (!clean) return false;

      if (appliedRef.current.some((e) => e.code.toUpperCase() === clean)) {
        setCouponMessage(`Coupon ${clean} is already applied.`);
        return true;
      }

      setCouponLoading(true);
      setCouponMessage('');
      try {
        const result = await couponsService.validateCoupon(
          clean,
          cartSubtotal,
          customerId || null,
          customerEmail || null,
          cart,
          appliedRef.current.map((e) => e.code)
        );

        if (result.valid) {
          const entry: AppliedCouponEntry = {
            code: result.coupon?.code || clean,
            discount: result.discount,
            eligibleAmount: result.eligibleAmount ?? cartSubtotal,
            canStack: Boolean(result.coupon?.canStack),
            attributionSource: source,
            coupon: result.coupon || { code: clean }
          };
          const updated = [...appliedRef.current, entry];
          setAppliedCoupons(updated);
          writeStoredSelections(updated);
          setCouponCode('');
          const msg = result.message || `Code ${clean} applied!`;
          setCouponMessage(msg);
          if (showNotification) {
            showNotification({ type: 'success', message: `Coupon ${clean} applied (-₹${result.discount})` });
          }
          return true;
        } else {
          // Never silently override existing coupon selection
          const errMsg = result.message || 'Invalid coupon code.';
          setCouponMessage(errMsg);
          if (showNotification) {
            showNotification({ type: 'error', message: errMsg });
          }
          return false;
        }
      } catch {
        setCouponMessage('Error applying coupon. Please try again.');
        return false;
      } finally {
        setCouponLoading(false);
      }
    },
    [cart, cartSubtotal, customerId, customerEmail, showNotification]
  );

  const removeCoupon = useCallback(
    (codeToRemove?: string) => {
      const updated = codeToRemove
        ? appliedRef.current.filter((e) => e.code.toUpperCase() !== codeToRemove.trim().toUpperCase())
        : [];
      setAppliedCoupons(updated);
      writeStoredSelections(updated);
      if (updated.length === 0) {
        setCouponCode('');
        setCouponMessage('');
      }
      if (showNotification) {
        showNotification({
          type: 'info',
          message: codeToRemove ? `Coupon ${codeToRemove.toUpperCase()} removed` : 'Coupon removed'
        });
      }
    },
    [showNotification]
  );

  const clearAllCoupons = useCallback(() => {
    setAppliedCoupons([]);
    writeStoredSelections([]);
    setCouponCode('');
    setCouponMessage('');
  }, []);

  const couponDiscount = appliedCoupons.reduce((acc, c) => acc + (Number(c.discount) || 0), 0);
  const appliedCoupon =
    appliedCoupons.length === 0
      ? null
      : appliedCoupons.length === 1
      ? appliedCoupons[0].coupon
      : {
          ...appliedCoupons[0].coupon,
          code: appliedCoupons.map((c) => c.code).join(' + '),
          canStack: appliedCoupons.every((c) => c.canStack)
        };
  const primaryAttributionSource: CouponAttributionSource =
    appliedCoupons[0]?.attributionSource || 'manual';

  return {
    couponCode,
    setCouponCode,
    appliedCoupons,
    appliedCoupon,
    couponDiscount,
    couponMessage,
    setCouponMessage,
    couponLoading,
    attributionSource: primaryAttributionSource,
    applyCouponByCode,
    removeCoupon,
    clearAllCoupons
  };
}
