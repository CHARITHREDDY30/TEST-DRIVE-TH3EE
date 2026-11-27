import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type {
  Product,
  ProductColor,
  HeroSlide,
  Order,
  StoreBrandConfig,
  UniverseCategory,
  RouteState,
  CartItem,
  DeliverySettings,
  DeliveryPricingRule,
  DeliveryInfo
} from './types/store';
import {
  INITIAL_OFFICIAL_DOMAIN,
  INITIAL_WHATSAPP_PHONE,
  INITIAL_WHATSAPP_DISPLAY,
  INITIAL_FREE_SHIPPING_LIMIT,
  AVAILABLE_GLOBAL_SIZES,
  INITIAL_STORE_BRAND,
  INITIAL_UNIVERSE_CATEGORIES,
  INITIAL_MASTER_PRODUCTS,
  INITIAL_HERO_SLIDES
} from './data/initialCatalog';
import {
  DEFAULT_R2_PUBLIC_BASE_URL,
  GLOBAL_DEFAULT_IMAGE,
  getR2PublicBaseUrl,
  resolveProductImageUrl,
  handleImageLoadError
} from './lib/r2';
import {
  productsService,
  ordersService,
  heroService,
  settingsService,
  authService,
  categoriesService,
  uploadService,
  couponsService,
  reportsService,
  cartService,
  deliveryService,
  customerService,
  razorpayService,
  pincodeService,
  DEFAULT_DELIVERY_SETTINGS,
  broadcastCatalogChange,
  onCatalogSync,
  shareAnalytics,
  seoService,
  analyticsService
} from './services';
import {
  getCanonicalProductUrl,
  getCanonicalCollectionUrl,
  formatProductShareMessage,
  copyToClipboardSafe,
  type ShareTargetItem
} from './lib/share';
import { CustomerAuthModal, CustomerAuthPortal, type AuthMode } from './components/auth/CustomerAuthModal';
import { CustomerAccountView } from './components/auth/CustomerAccountView';
import { BagView } from './components/bag/BagView';
import { CheckoutView } from './components/checkout/CheckoutView';
import { PaymentConfirmationReceipt } from './components/checkout/PaymentConfirmationReceipt';
import { OrderTrackingView } from './components/tracking/OrderTrackingView';
import { DeliveryPartnerView } from './components/delivery/DeliveryPartnerView';
import { AdminOrdersManager } from './components/admin/AdminOrdersManager';
import { AdminLoyaltyManager } from './components/admin/AdminLoyaltyManager';
import { AdminAnalyticsDashboard } from './components/admin/AdminAnalyticsDashboard';
import { VerifyPassView } from './components/loyalty/VerifyPassView';
import { ShareProductModal } from './components/common/ShareProductModal';
import { CustomDtfView } from './components/pages/CustomDtfView';
import { CustomiseWizard } from './components/customise/CustomiseWizard';
import { CustomOrderTrackingView } from './components/customise/CustomOrderTrackingView';
import { AdminCustomOrdersManager } from './components/admin/AdminCustomOrdersManager';
import { AdminSizeChartManager } from './components/admin/AdminSizeChartManager';
import { SizeFinderModal } from './components/sizing/SizeFinderModal';
import { AboutView } from './components/pages/AboutView';
import { NotFoundView } from './components/common/NotFoundView';
import type { AuthUser } from './types/auth';

// Self-contained zero-dependency inline SVG icons
function LayoutDashboard({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="7" height="9" x="3" y="3" rx="1"/>
      <rect width="7" height="5" x="14" y="3" rx="1"/>
      <rect width="7" height="9" x="14" y="12" rx="1"/>
      <rect width="7" height="5" x="3" y="16" rx="1"/>
    </svg>
  );
}

function Ruler({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m21.3 15.3-7.6-7.6a1 1 0 0 0-1.4 0l-7 7a1 1 0 0 0 0 1.4l7.6 7.6a1 1 0 0 0 1.4 0l7-7a1 1 0 0 0 0-1.4Z"/>
      <path d="m14.5 12.5 2-2"/>
      <path d="m11.5 15.5 2-2"/>
      <path d="m8.5 18.5 2-2"/>
    </svg>
  );
}

function Home({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  );
}

function Heart({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
    </svg>
  );
}

function Compass({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
    </svg>
  );
}

function Shirt({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>
    </svg>
  );
}

function Flame({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
    </svg>
  );
}

function Award({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="7" /><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
    </svg>
  );
}

function User({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
    </svg>
  );
}

function ShoppingBag({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>
    </svg>
  );
}

function Search({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
    </svg>
  );
}

function Mail({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L1 7"/>
    </svg>
  );
}

function Globe({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>
    </svg>
  );
}

function Upload({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>
    </svg>
  );
}

function Menu({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>
    </svg>
  );
}

function X({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
    </svg>
  );
}

function ChevronDown({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6"/>
    </svg>
  );
}

function ChevronUp({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m18 15-6-6-6 6"/>
    </svg>
  );
}

function ChevronLeft({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m15 18-6-6 6-6"/>
    </svg>
  );
}

function ChevronRight({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6"/>
    </svg>
  );
}

function Star({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
    </svg>
  );
}

function Truck({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-5l-3-4h-5v10"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>
    </svg>
  );
}

function Smartphone({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="14" height="20" x="5" y="2" rx="2" ry="2"/>
      <path d="M12 18h.01"/>
    </svg>
  );
}

function Check({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

function ArrowLeft({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>
    </svg>
  );
}

function ArrowRight({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
    </svg>
  );
}

function ArrowUpRight({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 7h10v10"/><path d="M7 17 17 7"/>
    </svg>
  );
}

function MessageCircle({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>
    </svg>
  );
}

function HelpCircle({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" x2="12.01" y1="17" y2="17"/>
    </svg>
  );
}

function Eye({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
    </svg>
  );
}

function Sparkles({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>
    </svg>
  );
}

function SlidersHorizontal({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>
    </svg>
  );
}

function Instagram({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>
    </svg>
  );
}

function Lock({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    </svg>
  );
}

function Plus({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14"/><path d="M12 5v14"/>
    </svg>
  );
}

function Trash2({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>
    </svg>
  );
}

function Edit3({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
    </svg>
  );
}

function RefreshCw({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>
    </svg>
  );
}

function Image({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
    </svg>
  );
}

function Package({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>
    </svg>
  );
}

function Layers({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>
    </svg>
  );
}

function Tag({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/>
      <path d="M7 7h.01"/>
    </svg>
  );
}

function BarChart3({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>
    </svg>
  );
}

function Download({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>
    </svg>
  );
}

function Loader2({ className = "w-4 h-4" }) {
  return (
    <svg className={className + " animate-spin"} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
    </svg>
  );
}

function CreditCard({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>
    </svg>
  );
}

function CheckCircle2({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>
    </svg>
  );
}

function Share2({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  );
}

function WhatsAppGlyph({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.23 8.23 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24m4.52 11.66c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.01-1.24-.74-.66-1.25-1.48-1.39-1.73-.14-.25-.02-.39.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45-.06-.13-.56-1.35-.77-1.85-.2-.49-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.87.85-.87 2.08 0 1.22.89 2.41 1.02 2.58.13.17 1.76 2.68 4.26 3.76.6.26 1.06.41 1.42.53.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.11-.23-.18-.48-.3" />
    </svg>
  );
}

function InstagramGlyph({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
    </svg>
  );
}

function LinkGlyph({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function TelegramGlyph({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/>
    </svg>
  );
}

function FacebookGlyph({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
    </svg>
  );
}

function ShieldCheck({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>
    </svg>
  );
}

function buildWhatsAppCartOrderUrl(cart, subtotal, discount, coupon, shipping, total, deliveryInfo, phoneNum, domain, customOrderRef?: string) {
  const targetPhone = phoneNum || INITIAL_WHATSAPP_PHONE;
  const siteDomain = domain || INITIAL_OFFICIAL_DOMAIN;
  const orderRef = customOrderRef || ("TH3EE-" + Date.now().toString(36).toUpperCase() + "-" + Math.floor(1000 + Math.random() * 9000));

  const productEntries = cart.map(function(item, idx) {
    const itemPrice = Number(item.price) || 0;
    const origPrice = Number(item.originalPrice) || 0;
    let entry = (idx + 1) + ". " + item.name + "\n   • Size: " + item.selectedSize + " | Colour: " + item.selectedColor + "\n   • Qty: " + item.quantity + " × Rs. " + itemPrice.toFixed(2);
    if (origPrice > itemPrice) {
      entry += " (MRP: Rs. " + origPrice.toFixed(2) + " — Save Rs. " + ((origPrice - itemPrice) * item.quantity).toFixed(0) + ")";
    }
    return entry;
  }).join("\n\n");

  const addressBlock = deliveryInfo && (deliveryInfo.fullName || deliveryInfo.address) ? [
    "Delivery & Contact Details:",
    "• Name: " + (deliveryInfo.fullName || "N/A"),
    "• Phone: " + (deliveryInfo.phone || "N/A"),
    "• Address: " + (deliveryInfo.address || "N/A"),
    "• City & State: " + (deliveryInfo.city ? deliveryInfo.city + ", " : "") + (deliveryInfo.state || ""),
    "• Pincode: " + (deliveryInfo.pincode || "N/A")
  ].filter(Boolean).join("\n") : "";

  const totalQty = cart.reduce(function(c, i) { return c + (Number(i.quantity) || 1); }, 0);

  const message = [
    "Hello TH3EE! I would like to place an order from " + siteDomain,
    "",
    "Order Reference: " + orderRef,
    "",
    "Bag Items (" + totalQty + " items):",
    productEntries,
    "",
    "Order Summary:",
    "• Subtotal: Rs. " + Number(subtotal).toFixed(2),
    discount > 0 ? "• Discount" + (coupon ? " (" + coupon + ")" : "") + ": -Rs. " + Number(discount).toFixed(2) : null,
    "• Shipping: " + (shipping === 0 ? "FREE EXPRESS SHIPPING" : "Rs. " + Number(shipping).toFixed(2)),
    "• Final Total: Rs. " + Number(total).toFixed(2),
    "",
    "Address & Delivery:",
    addressBlock,
    "",
    "Please confirm product availability and share the payment details."
  ].filter(Boolean).join("\n");

  return "https://wa.me/" + targetPhone + "?text=" + encodeURIComponent(message);
}

function Th3eeBrandLogo({ onClick, domain = INITIAL_OFFICIAL_DOMAIN }) {
  return (
    <div onClick={onClick} className="flex items-center space-x-1.5 sm:space-x-2 select-none cursor-pointer group shrink-0">
      <div className="bg-[#E51E2B] text-white font-black px-2 sm:px-2.5 py-0.5 text-lg sm:text-xl tracking-tighter flex items-center shadow-xs group-hover:bg-black transition-colors">
        <span>TH</span>
        <span className="text-[#E51E2B] bg-white px-0.5 mx-0.5 font-black text-sm sm:text-base">3</span>
        <span>EE</span>
      </div>
      <div className="flex flex-col border-l border-neutral-300 pl-1.5 sm:pl-2">
        <span className="text-[9px] sm:text-[10px] font-mono tracking-widest text-neutral-900 font-bold uppercase leading-none">
          {domain}
        </span>
        <span className="text-[7px] sm:text-[8px] font-mono tracking-wider text-neutral-400 uppercase leading-none mt-0.5">
          STREETWEAR
        </span>
      </div>
    </div>
  );
}

function getAppBasePath(): string {
  if (typeof window === "undefined") return "";
  const pathname = window.location.pathname || "/";
  const match = pathname.match(/^(\/[^\/]+)/);
  if (match && (match[1].toLowerCase() === "/test-drive-th3ee")) {
    return match[1];
  }
  return "";
}

function parseCurrentRoute(): RouteState {
  if (typeof window === "undefined") return { view: "home", slug: null, query: {} };
  let path = window.location.pathname || "/";
  const basePath = getAppBasePath();
  if (basePath && path.startsWith(basePath)) {
    path = path.slice(basePath.length) || "/";
  }

  // Also support hash-based routing (#/shop, #/products/..., #/atelier-admin)
  const hash = window.location.hash || "";
  if (hash.startsWith("#/")) {
    path = hash.substring(1);
  }

  const searchStr = window.location.search || (hash.indexOf("?") !== -1 ? hash.substring(hash.indexOf("?")) : "");
  const query: Record<string, string> = {};
  if (searchStr.indexOf("?") !== -1) {
    const qStr = searchStr.substring(searchStr.indexOf("?") + 1);
    const params = new URLSearchParams(qStr);
    params.forEach(function(v, k) { query[k] = v; });
  }

  // Strip query parameters and hash fragments from path before route comparison
  const queryIdx = path.indexOf("?");
  if (queryIdx !== -1) {
    path = path.substring(0, queryIdx);
  }
  const hashIdx = path.indexOf("#");
  if (hashIdx !== -1) {
    path = path.substring(0, hashIdx);
  }
  if (path.length > 1 && path.endsWith("/")) {
    path = path.slice(0, -1);
  }

  let view: RouteState["view"] = "home";
  let slug: string | null = null;

  if (path === "/" || path === "") {
    view = "home";
  } else if (path.indexOf("/products/") === 0) {
    view = "product";
    const rawSlug = path.slice("/products/".length);
    slug = decodeURIComponent(rawSlug).trim();
  } else if (path.indexOf("/shop") === 0) {
    view = "shop";
    if (path === "/shop/t-shirts") {
      query["category"] = "T-Shirts";
    } else if (path === "/shop/hoodies-sweats") {
      query["category"] = "Hoodies & Sweats";
    } else if (path === "/shop/baahubali") {
      query["universe"] = "Baahubali Universe";
    }
  } else if (path.indexOf("/customise/track/") === 0) {
    view = "customise";
    slug = decodeURIComponent(path.replace("/customise/track/", ""));
  } else if (path.indexOf("/customize/track/") === 0) {
    view = "customise";
    slug = decodeURIComponent(path.replace("/customize/track/", ""));
  } else if (path === "/customise" || path.indexOf("/customise") === 0 || path === "/customize" || path.indexOf("/customize") === 0) {
    view = "customise";
    slug = query["token"] || query["id"] || query["request"] || null;
  } else if (path.indexOf("/custom-dtf") === 0 || path.indexOf("/dtf") === 0) {
    view = "customise";
    slug = query["token"] || query["id"] || query["request"] || null;
  } else if (path.indexOf("/about") === 0) {
    view = "about";
  } else if (path === "/bag" || path.indexOf("/bag") === 0 || path === "/cart" || path.indexOf("/cart") === 0) {
    view = "bag";
  } else if (path === "/checkout" || path.indexOf("/checkout") === 0) {
    view = "checkout";
  } else if (path.indexOf("/orders/") === 0 && path.indexOf("/track") !== -1) {
    view = "order-track";
    const match = path.match(/^\/orders\/([^/]+)\/track/);
    if (match) slug = decodeURIComponent(match[1]);
  } else if (path.indexOf("/track/") === 0) {
    view = "order-track";
    slug = decodeURIComponent(path.replace("/track/", ""));
  } else if (path === "/track" || path.indexOf("/track") === 0 || path === "/order-tracking" || path.indexOf("/order-tracking") === 0) {
    view = "order-track";
    slug = query["order"] || query["id"] || null;
  } else if (path === "/orders" || path.indexOf("/orders") === 0) {
    view = "account";
    query["tab"] = "orders";
  } else if (path === "/loyalty" || path.indexOf("/loyalty") === 0) {
    view = "account";
    query["tab"] = "loyalty";
  } else if (path.indexOf("/delivery-partner") === 0 || path.indexOf("/delivery") === 0) {
    view = "delivery-partner";
  } else if (path.indexOf("/verify-pass") === 0 || path.indexOf("/pass") === 0) {
    view = "verify-pass";
  } else if (path.indexOf("/account") === 0 || path.indexOf("/profile") === 0) {
    view = "account";
  } else if (path.indexOf("/login") === 0) {
    view = "login";
  } else if (path.indexOf("/register") === 0 || path.indexOf("/signup") === 0) {
    view = "register";
  } else if (path.indexOf("/verify-email") === 0) {
    view = "verify-email";
  } else if (path.indexOf("/forgot-password") === 0) {
    view = "forgot-password";
  } else if (path.indexOf("/reset-password") === 0) {
    view = "reset-password";
  } else if (path.indexOf("/atelier-admin") === 0 || path.indexOf("/owner") === 0 || path.indexOf("/admin") === 0 || path.indexOf("/secret-atelier") === 0) {
    view = "admin";
  } else {
    view = "not-found";
  }

  return { view: view, slug: slug, query: query };
}

export default function App() {
  // Configurable Store Brand & Contact Information
  const [storeBrand, setStoreBrand] = useState<StoreBrandConfig>(INITIAL_STORE_BRAND);

  // Dynamic Product Catalog (Initialized from baseline, hydrated via InsForge service)
  const [productsList, setProductsList] = useState<Product[]>(INITIAL_MASTER_PRODUCTS);
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(true);
  const [isDirectProductLoading, setIsDirectProductLoading] = useState<boolean>(false);

  // Dynamic Hero Slides
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(INITIAL_HERO_SLIDES);

  // Dynamic Orders & Tracking (Real InsForge database records, no mock orders)
  const [ordersList, setOrdersList] = useState<Order[]>([]);

  const [universeCategoriesList, setUniverseCategoriesList] = useState<UniverseCategory[]>(INITIAL_UNIVERSE_CATEGORIES);

  // Dynamic Delivery & Shipping Configuration (Default ₹49, distance-band pricing)
  const [deliverySettings, setDeliverySettings] = useState<DeliverySettings>(DEFAULT_DELIVERY_SETTINGS);

  // Dedicated Mobile Search Overlay state
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  // Refresh catalog from database
  const refreshCatalog = useCallback(async function() {
    try {
      const prods = await productsService.getProducts();
      if (prods && prods.length > 0) {
        setProductsList(prods);
      }
    } catch (err) {
      console.warn('Catalog refresh notice:', err);
    }
  }, []);

  // Asynchronously synchronize from InsForge service layer on mount
  useEffect(function() {
    let isMounted = true;
    productsService.getProducts().then(function(prods) {
      if (isMounted && prods && prods.length > 0) setProductsList(prods);
    }).catch(function(err) { console.warn('Products fetch notice:', err); })
      .finally(function() { if (isMounted) setIsCatalogLoading(false); });

    categoriesService.getCategories().then(function(cats) {
      if (isMounted && cats && cats.length > 0) setUniverseCategoriesList(cats);
    }).catch(function(err) { console.warn('Categories fetch notice:', err); });

    heroService.getHeroSlides().then(function(slides) {
      if (isMounted && slides && slides.length > 0) setHeroSlides(slides);
    }).catch(function(err) { console.warn('Hero slides fetch notice:', err); });

    settingsService.getStoreBrandConfig().then(function(cfg) {
      if (isMounted && cfg) setStoreBrand(cfg);
    }).catch(function(err) { console.warn('Settings fetch notice:', err); });

    deliveryService.getDeliverySettings().then(function(deliv) {
      if (isMounted && deliv) setDeliverySettings(deliv);
    }).catch(function(err) { console.warn('Delivery settings fetch notice:', err); });

    ordersService.getOrders().then(function(ords) {
      if (isMounted && ords) setOrdersList(ords);
    }).catch(function(err) { console.warn('Orders fetch notice:', err); });

    return function() { isMounted = false; };
  }, []);

  // Real-time synchronization across all screens, tabs, and windows
  useEffect(function() {
    const unsubscribe = onCatalogSync(function(event) {
      if (event.type === 'STOCK_STATUS_CHANGED' && event.productId && event.inStock !== undefined) {
        setProductsList(function(prev) {
          return prev.map(function(p) {
            return p.id === event.productId ? Object.assign({}, p, { inStock: event.inStock }) : p;
          });
        });
      }
      refreshCatalog();
    });
    return unsubscribe;
  }, [refreshCatalog]);

  // Sync on window focus or tab visibility change (e.g. switching back from admin tab to shop)
  useEffect(function() {
    function handleVisibilityOrFocus() {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        refreshCatalog();
      }
    }
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return function() {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [refreshCatalog]);

  // Periodic heartbeat polling (every 15 seconds) so cross-device updates reflect automatically
  useEffect(function() {
    const intervalId = setInterval(function() {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        refreshCatalog();
      }
    }, 15000);
    return function() { clearInterval(intervalId); };
  }, [refreshCatalog]);

  const [routeState, setRouteState] = useState(function() { return parseCurrentRoute(); });

  useEffect(function() {
    function handlePopState() {
      setRouteState(parseCurrentRoute());
    }
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("hashchange", handlePopState);
    return function() { 
      window.removeEventListener("popstate", handlePopState); 
      window.removeEventListener("hashchange", handlePopState); 
    };
  }, []);

  const navigate = function(path) {
    refreshCatalog();
    const parts = (path || "/").split("?");
    let pathPart = parts[0] || "/";
    const queryPart = parts[1];
    const query = {};
    if (queryPart) {
      const params = new URLSearchParams(queryPart);
      params.forEach(function(v, k) { query[k] = v; });
    }
    const hashIdx = pathPart.indexOf("#");
    if (hashIdx !== -1) {
      pathPart = pathPart.substring(0, hashIdx);
    }
    if (pathPart.length > 1 && pathPart.endsWith("/")) {
      pathPart = pathPart.slice(0, -1);
    }
    let view: RouteState["view"] = "home";
    let slug = null;
    if (pathPart === "/" || pathPart === "") {
      view = "home";
    } else if (pathPart.indexOf("/products/") === 0) {
      view = "product";
      const rawSlug = pathPart.slice("/products/".length);
      slug = decodeURIComponent(rawSlug).trim();
    } else if (pathPart.indexOf("/shop") === 0) {
      view = "shop";
      if (pathPart === "/shop/t-shirts") {
        query["category"] = "T-Shirts";
      } else if (pathPart === "/shop/hoodies-sweats") {
        query["category"] = "Hoodies & Sweats";
      } else if (pathPart === "/shop/baahubali") {
        query["universe"] = "Baahubali Universe";
      }
    } else if (pathPart.indexOf("/customise/track/") === 0) {
      view = "customise";
      slug = decodeURIComponent(pathPart.replace("/customise/track/", ""));
    } else if (pathPart.indexOf("/customize/track/") === 0) {
      view = "customise";
      slug = decodeURIComponent(pathPart.replace("/customize/track/", ""));
    } else if (pathPart === "/customise" || pathPart.indexOf("/customise") === 0 || pathPart === "/customize" || pathPart.indexOf("/customize") === 0) {
      view = "customise";
      slug = query["token"] || query["id"] || query["request"] || null;
    } else if (pathPart.indexOf("/custom-dtf") === 0 || pathPart.indexOf("/dtf") === 0) {
      view = "customise";
      slug = query["token"] || query["id"] || query["request"] || null;
    } else if (pathPart.indexOf("/about") === 0) {
      view = "about";
    } else if (pathPart === "/bag" || pathPart.indexOf("/bag") === 0 || pathPart === "/cart" || pathPart.indexOf("/cart") === 0) {
      view = "bag";
    } else if (pathPart === "/checkout" || pathPart.indexOf("/checkout") === 0) {
      view = "checkout";
    } else if (pathPart.indexOf("/orders/") === 0 && pathPart.indexOf("/track") !== -1) {
      view = "order-track";
      const match = pathPart.match(/^\/orders\/([^/]+)\/track/);
      if (match) slug = decodeURIComponent(match[1]);
    } else if (pathPart.indexOf("/track/") === 0) {
      view = "order-track";
      slug = decodeURIComponent(pathPart.replace("/track/", ""));
    } else if (pathPart === "/track" || pathPart.indexOf("/track") === 0 || pathPart === "/order-tracking" || pathPart.indexOf("/order-tracking") === 0) {
      view = "order-track";
      slug = query["order"] || query["id"] || null;
    } else if (pathPart === "/orders" || pathPart.indexOf("/orders") === 0) {
      view = "account";
      query["tab"] = "orders";
    } else if (pathPart === "/loyalty" || pathPart.indexOf("/loyalty") === 0) {
      view = "account";
      query["tab"] = "loyalty";
    } else if (pathPart.indexOf("/delivery-partner") === 0 || pathPart.indexOf("/delivery") === 0) {
      view = "delivery-partner";
    } else if (pathPart.indexOf("/verify-pass") === 0 || pathPart.indexOf("/pass") === 0) {
      view = "verify-pass";
    } else if (pathPart.indexOf("/account") === 0 || pathPart.indexOf("/profile") === 0) {
      view = "account";
    } else if (pathPart.indexOf("/login") === 0) {
      view = "login";
    } else if (pathPart.indexOf("/register") === 0 || pathPart.indexOf("/signup") === 0) {
      view = "register";
    } else if (pathPart.indexOf("/verify-email") === 0) {
      view = "verify-email";
    } else if (pathPart.indexOf("/forgot-password") === 0) {
      view = "forgot-password";
    } else if (pathPart.indexOf("/reset-password") === 0) {
      view = "reset-password";
    } else if (pathPart.indexOf("/atelier-admin") === 0 || pathPart.indexOf("/owner") === 0 || pathPart.indexOf("/admin") === 0 || pathPart.indexOf("/secret-atelier") === 0) {
      view = "admin";
    } else {
      view = "not-found";
    }

    setRouteState({ view: view, slug: slug, query: query });
    try {
      if (typeof window !== "undefined" && window.location.href.indexOf("blob:") === -1) {
        const basePath = getAppBasePath();
        const fullPath = basePath ? `${basePath}${path.startsWith('/') ? path : '/' + path}` : path;
        window.history.pushState({}, "", fullPath);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {}
    try {
      analyticsService.trackPageView(path);
    } catch {}
  };

  const [toastNotification, setToastNotification] = useState<any>(null);
  const toastTimerRef = useRef<any>(null);
  const showNotification = useCallback(function(data: any) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    if (typeof data === "string") {
      setToastNotification({ message: data, type: "info" });
    } else {
      setToastNotification(data);
    }
    toastTimerRef.current = setTimeout(function() {
      setToastNotification(null);
    }, 4000);
  }, []);

  // Responsive Auth Handler: Full-page dedicated navigation on mobile, modal or direct page on desktop
  const openAuth = useCallback(function(mode: AuthMode = 'login') {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
    if (isMobile) {
      if (mode === 'register') {
        navigate('/register');
      } else if (mode === 'forgot-password') {
        navigate('/forgot-password');
      } else if (mode === 'reset-password') {
        navigate('/reset-password');
      } else if (mode === 'verify-email') {
        navigate('/verify-email');
      } else {
        navigate('/login');
      }
    } else {
      setAuthModalInitialMode(mode);
      setIsAuthModalOpen(true);
    }
  }, [navigate]);

  // Keyboard shortcut listener to open hidden admin: Ctrl + Shift + A (or Cmd + Shift + A)
  useEffect(function() {
    function handleKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        navigate("/atelier-admin");
        showNotification("Stealth Atelier Command Center Engaged");
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return function() { window.removeEventListener("keydown", handleKeyDown); };
  }, []);

  // Customer authentication and isolated cart state
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalInitialMode, setAuthModalInitialMode] = useState<AuthMode>('login');
  const [cart, setCart] = useState<CartItem[]>(function() {
    return cartService.loadCustomerCart(null);
  });
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isBagBumping, setIsBagBumping] = useState(false);

  // Sync isolated cart if authenticated customer signs in & listen to real-time auth changes
  useEffect(function() {
    let isMounted = true;
    authService.getCurrentUser().then(function(user) {
      if (isMounted) {
        if (user && user.id) {
          setCurrentUser(user);
          setCurrentUserId(user.id);
          try {
            analyticsService.setUserContext({
              id: user.id,
              email: user.email,
              name: user.name || (user.profile && user.profile.name)
            });
          } catch {}
          const userCart = cartService.mergeGuestCartIntoUserCart(user.id);
          setCart(userCart);
        }
        setIsAuthLoading(false);
      }
    }).catch(function() {
      if (isMounted) setIsAuthLoading(false);
    });

    const unsubscribe = authService.onAuthStateChange(function(event, user) {
      if (!isMounted) return;
      setIsAuthLoading(false);
      if (user && user.id) {
        setCurrentUser(user);
        setCurrentUserId(user.id);
        try {
          analyticsService.setUserContext({
            id: user.id,
            email: user.email,
            name: user.name || (user.profile && user.profile.name)
          });
        } catch {}
        const userCart = cartService.mergeGuestCartIntoUserCart(user.id);
        setCart(userCart);
      } else {
        setCurrentUser(null);
        setCurrentUserId(null);
        try {
          analyticsService.setUserContext(null);
        } catch {}
        setCart(cartService.loadCustomerCart(null));
      }
    });

    return function() {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Sync routeState for direct auth URLs (verification links, reset passwords)
  useEffect(function() {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      if (routeState.view === "verify-email") {
        setAuthModalInitialMode("verify-email");
      } else if (routeState.view === "forgot-password") {
        setAuthModalInitialMode("forgot-password");
      } else if (routeState.view === "reset-password") {
        setAuthModalInitialMode("reset-password");
      }
    }
  }, [routeState.view]);

  // Guard Checkout: Require login when patron continues to checkout
  useEffect(function() {
    if (routeState.view === "checkout" && !currentUser) {
      try {
        sessionStorage.setItem('th3ee_auth_redirect', '/checkout');
      } catch {}
      openAuth('login');
      showNotification({
        type: 'info',
        message: 'Please sign in or create an account to proceed to checkout.'
      });
    }
  }, [routeState.view, currentUser, showNotification, openAuth]);

  // Handle emailed verification links (insforge_status=success|error, insforge_type=verify_email)
  useEffect(function() {
    if (typeof window === "undefined") return;
    try {
      const params = new URLSearchParams(window.location.search);
      const status = params.get("insforge_status");
      const type = params.get("insforge_type");
      const err = params.get("insforge_error");

      if (type === "verify_email") {
        if (status === "success") {
          showNotification("Email verified successfully! Please sign in with your password.");
          openAuth("login");
        } else if (status === "error") {
          showNotification({
            type: "error",
            message: err || "Email verification link was invalid or has expired."
          });
          openAuth("verify-email");
        }

        // Clean up url search parameters without reloading
        const url = new URL(window.location.href);
        url.searchParams.delete("insforge_status");
        url.searchParams.delete("insforge_type");
        url.searchParams.delete("insforge_error");
        window.history.replaceState({}, "", url.pathname + (url.search || ""));
      }
    } catch (e) {
      console.warn("Auth link param detection notice:", e);
    }
  }, [showNotification]);

  const handleSignOut = async function() {
    await authService.signOut();
    setCurrentUser(null);
    setCurrentUserId(null);
    setCart(cartService.loadCustomerCart(null));
    showNotification("You have been signed out.");
    navigate("/");
  };

  // Persist cart items strictly into the customer's isolated storage
  useEffect(function() {
    cartService.saveCustomerCart(cart, currentUserId);
  }, [cart, currentUserId]);

  const cartSubtotal = useMemo(function() {
    return cart.reduce(function(acc, item) {
      return acc + (Number(item.price) || 0) * (Number(item.quantity) || 1);
    }, 0);
  }, [cart]);

  const hasFreeShipping = cartSubtotal >= (deliverySettings.freeDeliveryThreshold || storeBrand.freeShippingLimit || INITIAL_FREE_SHIPPING_LIMIT);
  const deliveryCalculation = useMemo(function() {
    return deliveryService.calculateFee(cartSubtotal, deliverySettings);
  }, [cartSubtotal, deliverySettings]);
  const deliveryCharge = hasFreeShipping || cart.length === 0 ? 0 : deliveryCalculation.fee;
  const estimatedCartTotal = cartSubtotal + deliveryCharge;

  const addToBag = useCallback(function(product: Product, size?: string, color?: string): boolean {
    if (product.inStock === false) {
      showNotification("This drop is currently sold out");
      return false;
    }
    try {
      const result = cartService.addProductToCart(cart, product, size, color);
      setCart(result.cart);

      // Trigger bag icon count bounce animation in header
      setIsBagBumping(true);
      setTimeout(function() { setIsBagBumping(false); }, 450);

      // Show smooth "Added to your bag" toast with thumbnail and view bag action
      showNotification({
        type: "bag",
        message: "Added to your bag",
        productName: product.name,
        size: result.item.selectedSize,
        color: result.item.selectedColor,
        thumbnail: result.item.thumbnail
      });

      // Track add to bag analytics
      try {
        analyticsService.trackAddToCart({
          id: product.id,
          name: product.name,
          price: Number(product.price) || 0,
          size: result.item.selectedSize,
          color: result.item.selectedColor,
          category: product.category
        });
      } catch {}

      // Maintain customer on current product page without opening drawer
      return true;
    } catch (err: any) {
      showNotification(err?.message || "Failed to add to bag");
      return false;
    }
  }, [cart, showNotification]);

  const adjustBagQuantity = useCallback(function(productId: string, size: string, color: string, delta: number) {
    setCart(function(prev) {
      return cartService.adjustVariantQuantity(prev, productId, size, color, delta);
    });
  }, []);

  const removeBagItem = useCallback(function(productId: string, size: string, color: string) {
    try {
      const it = cart.find(function(c) { return c.id === productId && c.selectedSize === size && c.selectedColor === color; });
      if (it) {
        analyticsService.trackRemoveFromCart({ id: it.id, name: it.name, price: Number(it.price) || 0 });
      }
    } catch {}
    setCart(function(prev) {
      return cartService.removeVariantFromCart(prev, productId, size, color);
    });
  }, [cart]);

  const [selectedUniverseModal, setSelectedUniverseModal] = useState(null);
  const [quickViewItem, setQuickViewItem] = useState(null);
  const [shareProductItem, setShareProductItem] = useState<Product | null>(null);
  const [shareCustomItem, setShareCustomItem] = useState<ShareTargetItem | null>(null);

  const handleShareProduct = useCallback((product: Product) => {
    shareAnalytics.trackShareClicked({
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      channel: 'native_sheet'
    });

    const isMobile = typeof window !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile && typeof navigator !== 'undefined' && navigator.share) {
      const canonicalUrl = getCanonicalProductUrl(product, storeBrand?.domain);
      const text = formatProductShareMessage(product, storeBrand?.domain);
      navigator.share({
        title: product.name,
        text: text,
        url: canonicalUrl
      }).then(() => {
        shareAnalytics.trackShareCompleted({
          productId: product.id,
          productSlug: product.slug,
          productName: product.name,
          channel: 'native_sheet'
        });
      }).catch((err) => {
        if (err.name !== 'AbortError') {
          setShareProductItem(product);
        }
      });
    } else {
      setShareProductItem(product);
    }
  }, [storeBrand?.domain]);

  const handleShareCollection = useCallback((params: { category?: string; universe?: string }) => {
    const title = params.category 
      ? `${params.category} Collection` 
      : params.universe 
        ? `${params.universe} Drop` 
        : 'All Streetwear Drops';
    const canonicalUrl = getCanonicalCollectionUrl(params, storeBrand?.domain);

    shareAnalytics.trackCollectionShared({
      collectionName: title,
      channel: 'native_sheet'
    });

    const isMobile = typeof window !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile && typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({
        title: `${title} — TH3EE Streetwear`,
        text: `Explore the ${title} on TH3EE! Discover heavyweight archive drops here: ${canonicalUrl}`,
        url: canonicalUrl
      }).then(() => {
        shareAnalytics.trackShareCompleted({
          channel: 'native_sheet',
          itemType: 'collection'
        });
      }).catch((err) => {
        if (err.name !== 'AbortError') {
          setShareCustomItem({
            type: 'collection',
            title: title,
            subtitle: `Heavyweight Archive Drops on ${storeBrand?.domain || 'th3ee.in'}`,
            description: `Explore the ${title} on TH3EE Streetwear. Heavyweight loopback fleece & custom silhouettes.`,
            url: canonicalUrl
          });
        }
      });
    } else {
      setShareCustomItem({
        type: 'collection',
        title: title,
        subtitle: `Heavyweight Archive Drops on ${storeBrand?.domain || 'th3ee.in'}`,
        description: `Explore the ${title} on TH3EE Streetwear. Heavyweight loopback fleece & custom silhouettes.`,
        url: canonicalUrl
      });
    }
  }, [storeBrand?.domain]);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isMobileCategoryOpen, setIsMobileCategoryOpen] = useState(false);
  const [isCategoriesDropdownOpen, setIsCategoriesDropdownOpen] = useState(false);
  const [isCategoriesPopupOpen, setIsCategoriesPopupOpen] = useState(false);
  const categoriesDropdownRef = useRef(null);

  const [navSearchQuery, setNavSearchQuery] = useState("");
  const [isNavSearchFocused, setIsNavSearchFocused] = useState(false);
  const searchContainerRef = useRef(null);

  const liveSearchSuggestions = useMemo(function() {
    if (!navSearchQuery.trim()) return [];
    const q = navSearchQuery.toLowerCase().trim();
    return productsList.filter(function(p) {
      return p.name.toLowerCase().indexOf(q) !== -1 || 
        p.category.toLowerCase().indexOf(q) !== -1 || 
        (p.subcategory && p.subcategory.toLowerCase().indexOf(q) !== -1);
    }).slice(0, 5);
  }, [navSearchQuery, productsList]);

  const handleNavSearchSubmit = function(e) {
    e.preventDefault();
    if (!navSearchQuery.trim()) return;
    navigate("/shop?search=" + encodeURIComponent(navSearchQuery.trim()));
    setIsNavSearchFocused(false);
  };

  useEffect(function() {
    function handleClickOutside(e) {
      if (categoriesDropdownRef.current && !categoriesDropdownRef.current.contains(e.target)) {
        setIsCategoriesDropdownOpen(false);
      }
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setIsNavSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return function() { document.removeEventListener("mousedown", handleClickOutside); };
  }, []);

  const currentProduct = useMemo(function() {
    if (!routeState.slug) return null;
    const target = routeState.slug.trim();
    const targetNorm = target.toLowerCase().replace(/[\s_]+/g, '-');

    return productsList.find(function(p) {
      if (p.slug === target) return true;
      const pSlugNorm = (p.slug || '').toLowerCase().replace(/[\s_]+/g, '-');
      if (pSlugNorm === targetNorm) return true;
      const pNameNorm = (p.name || '').toLowerCase().replace(/[\s_]+/g, '-');
      if (pNameNorm === targetNorm) return true;
      if (p.sku && p.sku.toLowerCase() === target.toLowerCase()) return true;
      if (String(p.id) === target) return true;
      return false;
    }) || null;
  }, [routeState.slug, productsList]);

  // Dedicated single-product fallback fetch when user navigates directly to a cold product URL
  useEffect(function() {
    if (routeState.view === 'product' && routeState.slug && !currentProduct) {
      let isMounted = true;
      setIsDirectProductLoading(true);
      productsService.getProductBySlug(routeState.slug)
        .then(function(fetched) {
          if (isMounted && fetched) {
            setProductsList(function(prev) {
              const cleanFetchedSlug = (fetched.slug || '').toLowerCase().replace(/[\s_]+/g, '-');
              if (prev.some(function(p) { 
                return p.id === fetched.id || 
                       (p.slug || '').toLowerCase().replace(/[\s_]+/g, '-') === cleanFetchedSlug; 
              })) {
                return prev;
              }
              return [fetched].concat(prev);
            });
          }
        })
        .catch(function(err) {
          console.warn('Direct product cold-fetch notice:', err);
        })
        .finally(function() {
          if (isMounted) setIsDirectProductLoading(false);
        });
      return function() { isMounted = false; };
    }
  }, [routeState.view, routeState.slug, currentProduct]);

  // Synchronize dynamic Open Graph & Twitter Card metadata with current route and product
  useEffect(function() {
    if (routeState.view === 'product' && currentProduct) {
      seoService.setProductSEO(currentProduct, storeBrand?.domain);
    } else if (routeState.view === 'shop') {
      const categoryName = routeState.query.category || routeState.query.universe;
      seoService.setCollectionSEO(categoryName, undefined, storeBrand?.domain);
    } else if (routeState.view === 'customise' || routeState.view === 'custom-dtf') {
      seoService.setCustomiseSEO(storeBrand?.domain);
    } else if (routeState.view === 'about') {
      seoService.setAboutSEO(storeBrand?.domain);
    } else if (routeState.view === 'home') {
      seoService.setDefaultSEO(storeBrand?.domain);
    }
  }, [routeState.view, routeState.query.category, routeState.query.universe, currentProduct, storeBrand?.domain]);

  // Triple-click on footer copyright triggers admin modal
  const footerClickRef = useRef({ count: 0, timer: null });
  const handleFooterSecretClick = function() {
    footerClickRef.current.count += 1;
    if (footerClickRef.current.timer) clearTimeout(footerClickRef.current.timer);
    if (footerClickRef.current.count >= 3) {
      footerClickRef.current.count = 0;
      navigate("/atelier-admin");
      showNotification("Secret Studio Unlocked via Triple-Click");
    } else {
      footerClickRef.current.timer = setTimeout(function() {
        footerClickRef.current.count = 0;
      }, 700);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#121212] antialiased flex flex-col justify-between selection:bg-[#E51E2B] selection:text-white overflow-x-hidden w-full">
      <style>{`
        *, html, body, button, input, textarea, select {
          font-family: 'Nunito Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
        }
        html, body {
          max-width: 100vw;
          overflow-x: hidden;
        }
        input, textarea, select {
          font-size: 16px;
        }
        @media (min-width: 640px) {
          input, textarea, select {
            font-size: inherit;
          }
        }
      `}</style>

      <AnimatePresence>
        {toastNotification && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="fixed bottom-4 sm:bottom-6 right-4 sm:right-6 z-50 bg-[#121212] text-white p-3 sm:p-4 shadow-2xl flex items-center space-x-3 text-[11px] sm:text-xs font-mono tracking-wide border-l-4 border-[#E51E2B] rounded-r-lg max-w-[92vw] sm:max-w-md border-t border-r border-b border-neutral-800"
          >
            {typeof toastNotification === "object" && toastNotification.type === "bag" ? (
              <>
                {toastNotification.thumbnail && (
                  <img
                    src={resolveProductImageUrl(toastNotification.thumbnail)}
                    onError={handleImageLoadError}
                    alt={toastNotification.productName || "Product"}
                    className="w-10 h-12 object-cover bg-neutral-800 border border-neutral-700 rounded-xs shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0 pr-1">
                  <div className="flex items-center gap-1.5 font-bold text-white uppercase text-[11px]">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <span>Added to your bag</span>
                  </div>
                  <div className="text-neutral-300 text-[10px] truncate mt-0.5">
                    {toastNotification.productName} ({toastNotification.size} • {toastNotification.color})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={function() {
                    setToastNotification(null);
                    navigate("/bag");
                  }}
                  className="bg-white text-black hover:bg-[#E51E2B] hover:text-white px-3 py-1.5 text-[10px] font-bold uppercase rounded-full transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-[#E51E2B]"
                >
                  VIEW BAG
                </button>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-[#E51E2B] shrink-0" />
                <span className="truncate">{typeof toastNotification === "object" ? toastNotification.message : toastNotification}</span>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary Storefront Navigation & Announcement Banner */}
            {/* Announcement Banner */}
            <div className="bg-[#111111] text-white text-[10px] sm:text-[11px] font-mono tracking-wider py-1.5 sm:py-2 px-3 sm:px-4 border-b border-neutral-800">
              <div className="max-w-7xl mx-auto flex items-center justify-between">
                <span className="hidden md:inline-flex items-center gap-1.5 text-neutral-400">
                  <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                  Official WhatsApp Atelier: {storeBrand.whatsappDisplay} • {storeBrand.domain}
                </span>
                <p className="w-full md:w-auto text-center font-medium truncate">
                  {storeBrand.announcementText}
                </p>
                <div className="hidden md:flex items-center space-x-4">
                  <button 
                    type="button"
                    onClick={function() { window.open("https://wa.me/" + storeBrand.whatsappPhone + "?text=Hi%20TH3EE%2C%20I%20need%20help%20with%20an%20order", "_blank"); }}
                    className="text-neutral-400 hover:text-white flex items-center gap-1 text-[10px] uppercase font-bold transition-colors"
                  >
                    <Truck className="w-3.5 h-3.5 text-[#E51E2B]" />
                    <span>Order Support</span>
                  </button>
                  <a href="https://instagram.com/th3ee.verse" target="_blank" rel="noreferrer" className="text-neutral-400 hover:text-white flex items-center gap-1 transition-colors">
                    <Instagram className="w-3.5 h-3.5 text-[#E51E2B]" />
                    <span>@th3ee.verse</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Navigation Header */}
            <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200">
              <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 xl:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 lg:gap-3 xl:gap-6 flex-nowrap min-w-0 w-full">
                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <button 
                    type="button"
                    onClick={function() { setIsMobileNavOpen(true); }}
                    className="lg:hidden p-1.5 sm:p-2 text-neutral-700 hover:text-black"
                    aria-label="Open Mobile Menu"
                  >
                    <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
                  </button>
                  <Th3eeBrandLogo onClick={function() { navigate("/"); }} domain={storeBrand.domain} />
                </div>

          <nav className="hidden lg:flex items-center gap-3 xl:gap-5 2xl:gap-7 font-mono text-xs uppercase tracking-wider font-bold shrink-0 whitespace-nowrap">
            <button 
              type="button"
              onClick={function() { navigate("/"); }} 
              className={`py-5 xl:py-6 relative transition-colors whitespace-nowrap ${routeState.view === "home" ? "text-[#E51E2B]" : "text-neutral-700 hover:text-black"}`}
            >
              Home
              {routeState.view === "home" && (
                <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#E51E2B]" />
              )}
            </button>
            <button 
              type="button"
              onClick={function() { navigate("/shop"); }} 
              className={`py-5 xl:py-6 relative transition-colors whitespace-nowrap ${routeState.view === "shop" && !routeState.query.category && !routeState.query.universe ? "text-[#E51E2B]" : "text-neutral-700 hover:text-black"}`}
            >
              Shop All
              {routeState.view === "shop" && !routeState.query.category && !routeState.query.universe && (
                <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#E51E2B]" />
              )}
            </button>
            <button 
              type="button"
              onClick={function() { navigate("/shop?category=T-Shirts"); }} 
              className={`py-5 xl:py-6 relative transition-colors whitespace-nowrap ${routeState.query.category === "T-Shirts" ? "text-[#E51E2B]" : "text-neutral-700 hover:text-black"}`}
            >
              T-Shirts
              {routeState.query.category === "T-Shirts" && (
                <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#E51E2B]" />
              )}
            </button>
            <button 
              type="button"
              onClick={function() { navigate("/shop?category=Hoodies & Sweats"); }} 
              className={`py-5 xl:py-6 relative transition-colors whitespace-nowrap ${routeState.query.category === "Hoodies & Sweats" ? "text-[#E51E2B]" : "text-neutral-700 hover:text-black"}`}
            >
              Hoodies & Sweats
              {routeState.query.category === "Hoodies & Sweats" && (
                <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#E51E2B]" />
              )}
            </button>

            <div className="relative py-5 xl:py-6" ref={categoriesDropdownRef}>
              <button 
                type="button"
                onClick={function() { setIsCategoriesDropdownOpen(!isCategoriesDropdownOpen); }}
                className={`flex items-center gap-1.5 transition-colors whitespace-nowrap ${isCategoriesDropdownOpen ? "text-[#E51E2B]" : "text-neutral-800 hover:text-[#E51E2B]"}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#E51E2B] inline-block" />
                <span>Categories</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isCategoriesDropdownOpen ? "rotate-180 text-[#E51E2B]" : ""}`} />
              </button>

              {isCategoriesDropdownOpen && (
                <div className="absolute top-full left-0 mt-0 w-72 bg-white border border-neutral-200 shadow-2xl p-3 z-50 divide-y divide-neutral-100">
                  <div className="pb-2 text-[10px] font-mono font-bold uppercase text-neutral-400 tracking-wider">
                    Franchise Universes ({universeCategoriesList.length})
                  </div>
                  <div className="pt-2 max-h-80 overflow-y-auto space-y-1">
                    {universeCategoriesList.map(function(cat) {
                      return (
                        <button
                          type="button"
                          key={cat.id}
                          onClick={function() {
                            setIsCategoriesDropdownOpen(false);
                            navigate("/shop?universe=" + cat.id);
                          }}
                          className="w-full text-left px-2.5 py-1.5 hover:bg-neutral-50 flex items-center justify-between group transition-colors"
                        >
                          <span className="text-xs font-bold text-neutral-800 group-hover:text-[#E51E2B]">{cat.title}</span>
                          <span className="text-[10px] text-neutral-400 font-mono">{cat.subtitle}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 xl:gap-3 shrink-0 flex-nowrap">
            <div className="relative hidden md:block" ref={searchContainerRef}>
              <form onSubmit={handleNavSearchSubmit} className="relative flex items-center">
                <div className="relative flex items-center bg-white border border-neutral-300 rounded-full shadow-2xs hover:border-neutral-400 focus-within:border-black focus-within:ring-1 focus-within:ring-black transition-all">
                  <Search className="w-3.5 h-3.5 text-neutral-400 ml-2.5 sm:ml-3 shrink-0" />
                  <input 
                    type="text" 
                    placeholder="Search products..." 
                    value={navSearchQuery}
                    onChange={function(e) { setNavSearchQuery(e.target.value); }}
                    onFocus={function() { setIsNavSearchFocused(true); }}
                    className="w-28 sm:w-32 lg:w-36 xl:w-44 focus:w-40 xl:focus:w-52 pl-2 pr-7 py-1.5 text-xs font-sans text-neutral-900 placeholder:text-neutral-400 bg-transparent rounded-full focus:outline-none transition-all duration-200"
                  />
                  {navSearchQuery && (
                    <button 
                      type="button" 
                      onClick={function() { setNavSearchQuery(""); }}
                      className="absolute right-2 p-0.5 text-neutral-400 hover:text-black"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </form>

              {isNavSearchFocused && liveSearchSuggestions.length > 0 && (
                <div className="absolute top-full right-0 mt-2 min-w-[280px] bg-white border border-neutral-200 rounded-xl shadow-2xl p-2 z-50 font-mono">
                  <div className="text-[10px] font-bold text-neutral-400 uppercase px-2 py-1">Quick Matches</div>
                  {liveSearchSuggestions.map(function(item) {
                    return (
                      <div 
                        key={item.id}
                        onClick={function() {
                          navigate("/products/" + item.slug);
                          setIsNavSearchFocused(false);
                        }}
                        className="flex items-center gap-2.5 p-2 hover:bg-neutral-50 cursor-pointer border-b border-neutral-100 last:border-0"
                      >
                        <img 
                          src={resolveProductImageUrl((item.images && item.images[0]) || (item.colors && item.colors[0] && item.colors[0].images && item.colors[0].images[0]))} 
                          onError={handleImageLoadError}
                          alt="" 
                          className="w-9 h-11 object-cover object-center bg-neutral-100 shrink-0" 
                        />
                        <div className="flex-1 truncate">
                          <div className="text-xs font-bold uppercase truncate">{item.name}</div>
                          <div className="text-[10px] text-neutral-900 font-bold">
                            Rs. {Number(item.price).toFixed(2)}
                            {item.originalPrice && Number(item.originalPrice) > Number(item.price) && (
                              <span className="text-neutral-400 line-through font-normal ml-1.5">
                                Rs. {Number(item.originalPrice).toFixed(2)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="hidden xl:block h-5 w-px bg-neutral-200 shrink-0" aria-hidden="true" />

            <button 
              type="button"
              onClick={function() { window.open("https://wa.me/" + storeBrand.whatsappPhone + "?text=Hi%20TH3EE%2C%20I%20need%20help%20with%20an%20order", "_blank"); }}
              className="hidden xl:flex text-neutral-700 hover:text-[#E51E2B] text-xs font-mono uppercase tracking-wider font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Truck className="w-3.5 h-3.5 text-[#E51E2B]" />
              <span>Order Support</span>
            </button>

            {/* Mobile Search Button */}
            <button 
              type="button"
              onClick={function() { setIsMobileSearchOpen(true); }}
              className="md:hidden p-2 text-neutral-700 hover:text-black rounded-full hover:bg-neutral-100 transition-colors"
              aria-label="Search silhouettes"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Customer Account / Sign In Button */}
            <button
              type="button"
              onClick={function() {
                if (currentUser) {
                  navigate("/account");
                } else {
                  openAuth("login");
                }
              }}
              className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-mono uppercase tracking-wider text-neutral-800 hover:text-[#E51E2B] rounded-full hover:bg-neutral-100 transition-colors shrink-0 whitespace-nowrap"
              title={currentUser ? `Account: ${currentUser.name || currentUser.email}` : "Sign In to TH3EE"}
              aria-label={currentUser ? "Customer Account" : "Sign In"}
            >
              <div className="relative">
                <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                {currentUser && (
                  <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-emerald-500 rounded-full ring-1 ring-white" />
                )}
              </div>
              <span className="hidden sm:inline font-bold">
                {currentUser ? (currentUser.name ? currentUser.name.split(' ')[0] : 'ACCOUNT') : 'SIGN IN'}
              </span>
            </button>

            <motion.button
              type="button"
              onClick={function() { navigate("/bag"); }}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.95 }}
              className="flex items-center space-x-1.5 bg-neutral-900 text-white hover:bg-[#E51E2B] px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs font-mono uppercase tracking-wider transition-colors shadow-xs shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-[#E51E2B] focus:ring-offset-1 whitespace-nowrap cursor-pointer"
              aria-label="Shopping Bag"
              title="Shopping Bag"
            >
              <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <motion.span
                key={cart.reduce(function(count, item) { return count + item.quantity; }, 0)}
                animate={isBagBumping ? { scale: [1, 1.45, 0.9, 1.1, 1] } : { scale: 1 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="bg-white text-black font-extrabold text-[9px] sm:text-[10px] px-1.5 py-0.2 rounded-full inline-block min-w-4 text-center"
              >
                {cart.reduce(function(count, item) { return count + item.quantity; }, 0)}
              </motion.span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {isMobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div onClick={function() { setIsMobileNavOpen(false); }} className="absolute inset-0 bg-black/60 backdrop-blur-xs" />
          <div className="fixed inset-y-0 left-0 max-w-[85vw] w-80 bg-white shadow-2xl p-5 sm:p-6 flex flex-col justify-between font-mono z-10 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
                <Th3eeBrandLogo onClick={function() { setIsMobileNavOpen(false); navigate("/"); }} domain={storeBrand.domain} />
                <button type="button" onClick={function() { setIsMobileNavOpen(false); }} className="p-1.5 text-neutral-600 hover:text-[#E51E2B]"><X className="w-5 h-5" /></button>
              </div>

              <div className="mt-6 space-y-2 text-xs uppercase font-bold tracking-wider">
                {/* 1. HOME */}
                <button 
                  type="button" 
                  onClick={function() { setIsMobileNavOpen(false); navigate("/"); }} 
                  className={`flex items-center justify-between w-full text-left py-2.5 hover:text-[#E51E2B] border-b border-neutral-100 transition-colors ${
                    routeState.view === "home" ? "text-[#E51E2B]" : "text-neutral-900"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Home className="w-4 h-4 text-[#FF2E2E]" />
                    <span>HOME</span>
                  </span>
                  {routeState.view === "home" && <span className="w-1.5 h-1.5 rounded-full bg-[#E51E2B]" />}
                </button>

                {/* 2. SHOP ALL */}
                <button 
                  type="button" 
                  onClick={function() { setIsMobileNavOpen(false); navigate("/shop"); }} 
                  className={`flex items-center justify-between w-full text-left py-2.5 hover:text-[#E51E2B] border-b border-neutral-100 transition-colors ${
                    routeState.view === "shop" && !routeState.query.category && !routeState.query.universe ? "text-[#E51E2B]" : "text-neutral-900"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#FF2E2E]" />
                    <span>SHOP ALL</span>
                  </span>
                  {routeState.view === "shop" && !routeState.query.category && !routeState.query.universe && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#E51E2B]" />
                  )}
                </button>

                {/* 3. CATEGORY */}
                <button 
                  type="button" 
                  onClick={function() { 
                    setIsMobileNavOpen(false); 
                    setIsCategoriesPopupOpen(true); 
                  }} 
                  className="flex items-center justify-between w-full text-left py-2.5 hover:text-[#E51E2B] border-b border-neutral-100 transition-colors text-neutral-900"
                >
                  <span className="flex items-center gap-2.5">
                    <Layers className="w-4 h-4 text-[#FF2E2E]" />
                    <span>CATEGORY</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-neutral-400" />
                </button>

                {/* 4. TSHIRT */}
                <button 
                  type="button" 
                  onClick={function() { setIsMobileNavOpen(false); navigate("/shop?category=T-Shirts"); }} 
                  className={`flex items-center justify-between w-full text-left py-2.5 hover:text-[#E51E2B] border-b border-neutral-100 transition-colors ${
                    routeState.query.category === "T-Shirts" ? "text-[#E51E2B]" : "text-neutral-900"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Shirt className="w-4 h-4 text-[#FF2E2E]" />
                    <span>TSHIRT</span>
                  </span>
                  {routeState.query.category === "T-Shirts" && <span className="w-1.5 h-1.5 rounded-full bg-[#E51E2B]" />}
                </button>

                {/* 5. HODDIES & SWEATS */}
                <button 
                  type="button" 
                  onClick={function() { setIsMobileNavOpen(false); navigate("/shop?category=Hoodies & Sweats"); }} 
                  className={`flex items-center justify-between w-full text-left py-2.5 hover:text-[#E51E2B] border-b border-neutral-100 transition-colors ${
                    routeState.query.category === "Hoodies & Sweats" ? "text-[#E51E2B]" : "text-neutral-900"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Flame className="w-4 h-4 text-[#FF2E2E]" />
                    <span>HODDIES & SWEATS</span>
                  </span>
                  {routeState.query.category === "Hoodies & Sweats" && <span className="w-1.5 h-1.5 rounded-full bg-[#E51E2B]" />}
                </button>

                {/* 5. CUSTOMISE */}
                <button 
                  type="button" 
                  onClick={function() { 
                    setIsMobileNavOpen(false); 
                    navigate("/customise");
                  }} 
                  className={`flex items-center justify-between w-full text-left py-2.5 hover:text-[#E51E2B] border-b border-neutral-100 transition-colors ${routeState.view === "customise" ? "text-[#E51E2B] font-bold" : "text-neutral-900"}`}
                >
                  <span className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#FF2E2E]" />
                    <span>CUSTOMISE</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-neutral-400" />
                </button>

                {/* 6. HELP */}
                <button 
                  type="button" 
                  onClick={function() { 
                    setIsMobileNavOpen(false); 
                    window.open("https://wa.me/" + storeBrand.whatsappPhone + "?text=Hi%20TH3EE%2C%20I%20need%20help", "_blank"); 
                  }} 
                  className="flex items-center justify-between w-full text-left py-2.5 hover:text-[#E51E2B] transition-colors text-neutral-900"
                >
                  <span className="flex items-center gap-2.5">
                    <HelpCircle className="w-4 h-4 text-[#FF2E2E]" />
                    <span>HELP</span>
                  </span>
                </button>
              </div>
            </div>

            {/* Bottom Section: SIGNIN/REGISTER and Brand Copyright */}
            <div className="pt-4 border-t border-neutral-200 space-y-3 font-mono text-xs uppercase font-bold tracking-wider">
              <button 
                type="button" 
                onClick={function() { 
                  setIsMobileNavOpen(false); 
                  if (currentUser) {
                    navigate("/account");
                  } else {
                    navigate("/login");
                  }
                }} 
                className={`flex items-center justify-between w-full text-left py-2 hover:text-[#E51E2B] transition-colors ${
                  routeState.view === "account" || routeState.view === "login" || routeState.view === "register" ? "text-[#E51E2B]" : "text-neutral-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <User className="w-4 h-4 text-[#FF2E2E]" />
                  <span>{currentUser ? `MY ACCOUNT (${currentUser.name ? currentUser.name.split(' ')[0] : 'PATRON'})` : 'SIGNIN/REGISTER'}</span>
                </span>
                {currentUser && <span className="w-2 h-2 bg-emerald-500 rounded-full" />}
              </button>

              <div className="text-[10px] text-neutral-400 font-normal">
                © {new Date().getFullYear()} {storeBrand.domain} STREETWEAR
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main View Router */}
      {(() => {
        const isAuthView = ["login", "register", "forgot-password", "reset-password", "verify-email"].includes(routeState.view);

        return (
          <main className="flex-1 w-full overflow-x-hidden pb-16 lg:pb-0">
            {routeState.view === "home" && (
              <HomePageView 
                productsList={productsList}
                universeCategoriesList={universeCategoriesList}
                heroSlides={heroSlides}
                storeBrand={storeBrand}
                navigate={navigate}
                addToBag={addToBag}
                setQuickViewItem={setQuickViewItem}
                setSelectedUniverseModal={setSelectedUniverseModal}
                onOpenCategoriesPopup={function() { setIsCategoriesPopupOpen(true); }}
                onShare={handleShareProduct}
                onShareCollection={handleShareCollection}
              />
            )}

            {isAuthView && (
              <CustomerAuthPortal 
                initialMode={routeState.view as AuthMode}
                onSuccess={function(user) {
                  setCurrentUser(user);
                  setCurrentUserId(user.id);
                  const target = sessionStorage.getItem('th3ee_auth_redirect') || '/account';
                  try { sessionStorage.removeItem('th3ee_auth_redirect'); } catch {}
                  navigate(target);
                }}
                showNotification={showNotification}
                navigate={navigate}
              />
            )}

        {routeState.view === "shop" && (
          <ShopAllView 
            productsList={productsList}
            universeCategoriesList={universeCategoriesList}
            initialQuery={routeState.query}
            storeBrand={storeBrand}
            navigate={navigate}
            addToBag={addToBag}
            setQuickViewItem={setQuickViewItem}
            onShare={handleShareProduct}
            onShareCollection={handleShareCollection}
          />
        )}

        {routeState.view === "product" && (
          <ProductDetailPageView 
            product={currentProduct}
            allProducts={productsList}
            storeBrand={storeBrand}
            initialColor={routeState.query.color}
            navigate={navigate}
            addToBag={addToBag}
            onShare={handleShareProduct}
            showNotification={showNotification}
            isLoading={isCatalogLoading || isDirectProductLoading}
          />
        )}

        {routeState.view === "admin" && (
          <SecretAtelierAdminView 
            productsList={productsList}
            setProductsList={setProductsList}
            heroSlides={heroSlides}
            setHeroSlides={setHeroSlides}
            ordersList={ordersList}
            setOrdersList={setOrdersList}
            storeBrand={storeBrand}
            setStoreBrand={setStoreBrand}
            universeCategoriesList={universeCategoriesList}
            setUniverseCategoriesList={setUniverseCategoriesList}
            deliverySettings={deliverySettings}
            setDeliverySettings={setDeliverySettings}
            navigate={navigate}
            showNotification={showNotification}
          />
        )}

        {routeState.view === "verify-pass" && (
          <VerifyPassView 
            navigate={navigate}
          />
        )}

        {routeState.view === "account" && (
          <CustomerAccountView 
            currentUser={currentUser}
            isAuthLoading={isAuthLoading}
            initialTab={(routeState.query?.tab as any) || 'orders'}
            onSignOut={handleSignOut}
            onOpenAuth={function(mode) {
              setAuthModalInitialMode(mode || 'login');
              setIsAuthModalOpen(true);
            }}
            navigate={navigate}
            showNotification={showNotification}
            onUserUpdated={function(updatedUser) {
              setCurrentUser(updatedUser);
            }}
          />
        )}

        {routeState.view === "bag" && (
          <BagView 
            cart={cart}
            currentUser={currentUser}
            cartSubtotal={cartSubtotal}
            deliveryCharge={deliveryCharge}
            hasFreeShipping={hasFreeShipping}
            freeShippingLimit={deliverySettings.freeDeliveryThreshold || storeBrand.freeShippingLimit || INITIAL_FREE_SHIPPING_LIMIT}
            onAdjustQty={function(id, color, size, delta) { adjustBagQuantity(id, size, color, delta); }}
            onRemoveItem={function(id, color, size) { removeBagItem(id, size, color); }}
            onClearBag={function() {
              setCart([]);
              cartService.clearCustomerCart(currentUser?.id || null);
            }}
            navigate={navigate}
            showNotification={showNotification}
            onOpenAuthModal={function() {
              setAuthModalInitialMode('login');
              setIsAuthModalOpen(true);
            }}
            onShareItem={function(item) {
              const prod = productsList.find(function(p) { return p.id === item.id; });
              if (prod) {
                handleShareProduct(prod);
              } else {
                handleShareProduct({
                  id: item.id,
                  name: item.name,
                  slug: (item as any).slug || item.id,
                  price: item.price,
                  image: item.thumbnail || (item.images && item.images[0]) || '',
                  images: item.images || [],
                  category: (item as any).category || 'Drop'
                } as any);
              }
            }}
          />
        )}

        {routeState.view === "checkout" && (
          <CheckoutView 
            cart={cart}
            currentUser={currentUser}
            cartSubtotal={cartSubtotal}
            deliveryCharge={deliveryCharge}
            hasFreeShipping={hasFreeShipping}
            freeShippingLimit={deliverySettings.freeDeliveryThreshold || storeBrand.freeShippingLimit || INITIAL_FREE_SHIPPING_LIMIT}
            deliverySettings={deliverySettings}
            onClearBag={function() {
              setCart([]);
              cartService.clearCustomerCart(currentUser?.id || null);
            }}
            navigate={navigate}
            showNotification={showNotification}
            onOpenAuthModal={function() {
              setAuthModalInitialMode('login');
              setIsAuthModalOpen(true);
            }}
          />
        )}

        {routeState.view === "order-track" && (
          <OrderTrackingView 
            orderIdentifier={routeState.slug || routeState.query.order || routeState.query.id || ""}
            navigate={navigate}
            showNotification={showNotification}
          />
        )}

        {routeState.view === "delivery-partner" && (
          <DeliveryPartnerView 
            navigate={navigate}
            showNotification={showNotification}
          />
        )}

        {(routeState.view === "customise" || routeState.view === "custom-dtf") && routeState.slug && (
          <CustomOrderTrackingView 
            token={routeState.slug}
            navigate={navigate}
            showNotification={showNotification}
            currentUser={currentUser}
          />
        )}

        {(routeState.view === "customise" || routeState.view === "custom-dtf") && !routeState.slug && (
          <>
            {/* Mobile View: Active Customise Studio */}
            <div className="block md:hidden">
              <CustomiseWizard 
                navigate={navigate}
                currentUser={currentUser}
                showNotification={showNotification}
              />
            </div>

            {/* Desktop and Other Views: Clean mobile-exclusive notice */}
            <div className="hidden md:flex flex-col items-center justify-center min-h-[65vh] px-4 py-16 text-center bg-[#FAFAFA]">
              <div className="max-w-md w-full bg-white border border-neutral-200 rounded-3xl p-8 sm:p-10 shadow-sm flex flex-col items-center">
                <div className="w-16 h-16 rounded-2xl bg-neutral-100 border border-neutral-200 flex items-center justify-center mb-5 text-[#FF2E2E]">
                  <Smartphone className="w-8 h-8" />
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#E51E2B] mb-1">
                  Mobile Exclusive Experience
                </span>
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-neutral-900 mb-2">
                  Custom Studio
                </h2>
                <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed mb-6">
                  The TH3EE Custom Apparel Studio is designed exclusively for mobile view. Please open this page on your smartphone or switch your browser to mobile view to design your custom piece.
                </p>
                <div className="flex flex-col w-full gap-2.5">
                  <button
                    type="button"
                    onClick={() => navigate('/shop')}
                    className="w-full py-3 bg-neutral-900 hover:bg-[#E51E2B] text-white text-xs font-mono font-bold uppercase tracking-wider rounded-xl transition-colors cursor-pointer"
                  >
                    Explore Ready Drops
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="w-full py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-mono font-semibold uppercase tracking-wider rounded-xl transition-colors cursor-pointer"
                  >
                    Back to Home
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {routeState.view === "about" && (
          <AboutView 
            navigate={navigate}
          />
        )}

        {routeState.view === "not-found" && (
          <NotFoundView 
            navigate={navigate}
          />
        )}
      </main>
    );
  })()}

      {/* Universe Subcategories Modal */}
      {selectedUniverseModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white max-w-lg w-full p-4 sm:p-6 relative shadow-2xl font-mono max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4 pb-3 border-b border-neutral-200">
              <div>
                <span className="text-[9px] sm:text-[10px] font-bold uppercase text-[#E51E2B] tracking-wider">{selectedUniverseModal.subtitle}</span>
                <h3 className="text-xl sm:text-2xl font-black uppercase text-neutral-900">{selectedUniverseModal.title}</h3>
                <p className="text-[11px] sm:text-xs text-neutral-500 mt-0.5">Select a saga to explore dedicated catalog drops:</p>
              </div>
              <button type="button" onClick={function() { setSelectedUniverseModal(null); }} className="p-1.5 hover:text-[#E51E2B] text-neutral-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-72 sm:max-h-80 overflow-y-auto pr-1">
              {(selectedUniverseModal.subcategories || []).map(function(sub) {
                return (
                  <button
                    type="button"
                    key={sub.name}
                    onClick={function() {
                      setSelectedUniverseModal(null);
                      navigate("/shop?universe=" + selectedUniverseModal.id + "&subcategory=" + encodeURIComponent(sub.name));
                      showNotification("Filtered: " + sub.name);
                    }}
                    className="bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 p-2.5 sm:p-3 flex flex-col items-start justify-between text-left transition-all group"
                  >
                    <div className={"w-7 h-7 sm:w-8 sm:h-8 " + (sub.color || "bg-neutral-900") + " " + (sub.text || "text-white") + " font-bold text-[10px] sm:text-xs flex items-center justify-center mb-2"}>
                      {sub.code}
                    </div>
                    <span className="text-[11px] sm:text-xs font-bold uppercase group-hover:text-[#E51E2B] transition-colors truncate w-full">{sub.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ALL CATEGORIES DIRECTORY POPUP MODAL (Clean luxury card with background images, NO subcategories) */}
      <AnimatePresence>
        {isCategoriesPopupOpen && (
          <div 
            className="fixed inset-0 z-[75] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={function() { setIsCategoriesPopupOpen(false); }}
          >
            <motion.div
              initial={{ opacity: 0, y: 36, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 36, scale: 0.96 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              onClick={function(e) { e.stopPropagation(); }}
              className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-neutral-200 w-full max-w-md sm:max-w-xl p-5 sm:p-6 space-y-4 max-h-[85vh] flex flex-col font-sans"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <div>
                  <h3 className="text-xl sm:text-2xl font-black uppercase text-neutral-900 leading-none">
                    All Categories
                  </h3>
                  <span className="text-[10px] sm:text-xs font-mono text-neutral-500 font-bold uppercase mt-1.5 block tracking-wider">
                    {universeCategoriesList.length} Categories Available
                  </span>
                </div>
                <button
                  type="button"
                  onClick={function() { setIsCategoriesPopupOpen(false); }}
                  className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-700 flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Grid of Categories with Background Images (NO subcategories) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 overflow-y-auto pr-1 py-1 max-h-[58vh]">
                {universeCategoriesList.map(function(cat) {
                  const focalClass = cat.focalPoint === 'top' ? 'object-top' : (cat.focalPoint === 'bottom' ? 'object-bottom' : 'object-center');
                  const overlayOp = typeof cat.overlayOpacity === 'number' ? cat.overlayOpacity : 0.65;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={function() {
                        setIsCategoriesPopupOpen(false);
                        navigate("/shop?universe=" + cat.id);
                        showNotification("Filtered: " + cat.title);
                      }}
                      style={{ backgroundColor: cat.bgColor || '#171717' }}
                      className="group relative h-24 sm:h-28 rounded-2xl overflow-hidden cursor-pointer shadow-xs hover:shadow-md border border-neutral-200/80 active:scale-[0.98] transition-all text-left flex flex-col justify-end p-2.5 sm:p-3"
                    >
                      {/* Background Image */}
                      {cat.image ? (
                        <img
                          src={resolveProductImageUrl(cat.image)}
                          onError={handleImageLoadError}
                          alt={cat.title}
                          className={"absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 " + focalClass}
                        />
                      ) : (
                        <div className="absolute inset-0" style={{ backgroundColor: cat.bgColor || '#171717' }} />
                      )}

                      {/* Dark Gradient Overlay for contrast */}
                      <div
                        className={"absolute inset-0 bg-gradient-to-t " + (cat.bgGradient || "from-neutral-950 via-neutral-900/80 to-neutral-950/40")}
                        style={{ opacity: overlayOp }}
                      />

                      {/* Content on top */}
                      <div className="relative z-10 w-full">
                        <span className="text-[7px] sm:text-[8px] font-mono uppercase tracking-widest text-neutral-300 font-semibold leading-none truncate block">
                          {cat.subtitle}
                        </span>
                        <h4 className="text-xs sm:text-sm font-black uppercase tracking-tight text-white mt-0.5 leading-tight truncate group-hover:text-[#E51E2B] transition-colors">
                          {cat.title}
                        </h4>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Footer Option */}
              <div className="pt-2 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={function() {
                    setIsCategoriesPopupOpen(false);
                    navigate("/shop");
                  }}
                  className="w-full py-2.5 bg-neutral-900 hover:bg-[#E51E2B] text-white text-[11px] font-mono font-bold uppercase tracking-wider rounded-xl transition-colors cursor-pointer text-center"
                >
                  Browse All Drops & Products →
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Quick View Item Modal */}
      {quickViewItem && (
        <QuickViewModal 
          product={quickViewItem}
          onClose={function() { setQuickViewItem(null); }}
          onNavigate={function(url) { setQuickViewItem(null); navigate(url); }}
          onAddToBag={function(p, size, color) { addToBag(p, size, color); setQuickViewItem(null); }}
          onShare={handleShareProduct}
        />
      )}

      {/* Product Social & Universal Share Modal */}
      <ShareProductModal
        product={shareProductItem}
        customItem={shareCustomItem}
        isOpen={Boolean(shareProductItem || shareCustomItem)}
        onClose={function() { 
          setShareProductItem(null); 
          setShareCustomItem(null);
        }}
        storeBrand={storeBrand}
        showNotification={showNotification}
      />

      {/* Dedicated Interactive Mobile Search Modal */}
      <MobileSearchModal 
        isOpen={isMobileSearchOpen}
        onClose={function() { setIsMobileSearchOpen(false); }}
        productsList={productsList}
        navigate={navigate}
      />


      {/* Customer Identity & Authentication Modal */}
      <CustomerAuthModal 
        isOpen={isAuthModalOpen}
        onClose={function() { 
          setIsAuthModalOpen(false); 
        }}
        initialMode={authModalInitialMode}
        onSuccess={function(user) {
          setCurrentUser(user);
          setCurrentUserId(user.id);
        }}
        showNotification={showNotification}
        navigate={navigate}
      />

      {/* Route-Aware Single Storefront Footer & Persistent Mobile Bottom Navigation */}
      {(() => {
        const isAuthView = ["login", "register", "forgot-password", "reset-password", "verify-email"].includes(routeState.view);

        return (
          <>
            {/* Persistent Mobile Bottom Navigation Bar */}
            <nav 
              aria-label="Mobile Bottom Navigation"
              className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-neutral-200 lg:hidden shadow-[0_-4px_16px_rgba(0,0,0,0.06)] pb-[max(0.4rem,env(safe-area-inset-bottom))]"
            >
              <div className="grid grid-cols-5 h-14 items-center px-1">
                {/* 1. Home */}
                <button
                  type="button"
                  onClick={function() { navigate("/"); }}
                  className={`flex flex-col items-center justify-center py-1 transition-colors ${
                    routeState.view === "home" ? "text-[#FF2E2E] font-bold" : "text-neutral-500 hover:text-neutral-900"
                  }`}
                  aria-label="Home"
                >
                  <Home className="w-5 h-5" />
                  <span className="text-[10px] tracking-tight mt-0.5 font-sans">Home</span>
                </button>

                {/* 2. Explore / Universes */}
                <button
                  type="button"
                  onClick={function() { navigate("/shop"); }}
                  className={`flex flex-col items-center justify-center py-1 transition-colors ${
                    routeState.view === "shop" && !isCategoriesPopupOpen ? "text-[#FF2E2E] font-bold" : "text-neutral-500 hover:text-neutral-900"
                  }`}
                  aria-label="Explore Universes"
                >
                  <Compass className="w-5 h-5" />
                  <span className="text-[10px] tracking-tight mt-0.5 font-sans">Explore</span>
                </button>

                {/* 3. Category */}
                <button
                  type="button"
                  onClick={function() { setIsCategoriesPopupOpen(true); }}
                  className={`flex flex-col items-center justify-center py-1 transition-colors ${
                    isCategoriesPopupOpen ? "text-[#FF2E2E] font-bold" : "text-neutral-500 hover:text-neutral-900"
                  }`}
                  aria-label="Category"
                >
                  <Layers className="w-5 h-5" />
                  <span className="text-[10px] tracking-tight mt-0.5 font-sans">Category</span>
                </button>

                {/* 5. Bag */}
                <button
                  type="button"
                  onClick={function() { navigate("/bag"); }}
                  className={`flex flex-col items-center justify-center py-1 relative transition-colors ${
                    routeState.view === "bag" || routeState.view === "checkout" ? "text-[#FF2E2E] font-bold" : "text-neutral-500 hover:text-neutral-900"
                  }`}
                  aria-label="Shopping Bag"
                >
                  <div className="relative">
                    <ShoppingBag className="w-5 h-5" />
                    {cart.length > 0 && (
                      <span className="absolute -top-1.5 -right-2 bg-[#FF2E2E] text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center leading-none">
                        {cart.reduce(function(c, i) { return c + (i.quantity || 1); }, 0)}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] tracking-tight mt-0.5 font-sans">Bag</span>
                </button>

                {/* 6. Profile */}
                <button
                  type="button"
                  onClick={function() {
                    if (currentUser) {
                      navigate("/account");
                    } else {
                      navigate("/login");
                    }
                  }}
                  className={`flex flex-col items-center justify-center py-1 relative transition-colors ${
                    routeState.view === "account" || routeState.view === "login" || routeState.view === "register" ? "text-[#FF2E2E] font-bold" : "text-neutral-500 hover:text-neutral-900"
                  }`}
                  aria-label="Profile Account"
                >
                  <div className="relative">
                    <User className="w-5 h-5" />
                    {currentUser && (
                      <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-500 rounded-full ring-1 ring-white" />
                    )}
                  </div>
                  <span className="text-[10px] tracking-tight mt-0.5 font-sans">Profile</span>
                </button>
              </div>
            </nav>

            {!isAuthView && (
              <StoreFooter 
                isHomePage={routeState.view === "home"}
                storeBrand={storeBrand}
                navigate={navigate}
                onSecretClick={handleFooterSecretClick}
              />
            )}
          </>
        );
      })()}
    </div>
  );
}

function HomePageView({ 
  productsList, 
  universeCategoriesList, 
  heroSlides, 
  storeBrand,
  navigate, 
  addToBag, 
  setQuickViewItem, 
  setSelectedUniverseModal,
  onOpenCategoriesPopup,
  onShare = function() {},
  onShareCollection
}: any) {
  const [mobileHeroSlide, setMobileHeroSlide] = useState(0);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const touchStartXRef = useRef(0);

  useEffect(function() {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches || isCarouselPaused || !heroSlides.length) return;

    const timer = setInterval(function() {
      setMobileHeroSlide(function(prev) { return (prev + 1) % heroSlides.length; });
    }, 4500);

    return function() { clearInterval(timer); };
  }, [isCarouselPaused, heroSlides.length]);

  const handleMobileTouchStart = function(e) {
    setIsCarouselPaused(true);
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleMobileTouchEnd = function(e) {
    setIsCarouselPaused(false);
    const diff = touchStartXRef.current - e.changedTouches[0].clientX;
    if (diff > 45 && heroSlides.length > 0) {
      setMobileHeroSlide(function(prev) { return (prev + 1) % heroSlides.length; });
    } else if (diff < -45 && heroSlides.length > 0) {
      setMobileHeroSlide(function(prev) { return (prev - 1 + heroSlides.length) % heroSlides.length; });
    }
  };

  return (
    <div className="w-full overflow-x-hidden">
      {/* MOBILE-ONLY HERO CAROUSEL */}
      <section 
        className="block md:hidden bg-neutral-950 text-white relative overflow-hidden select-none"
        onTouchStart={handleMobileTouchStart}
        onTouchEnd={handleMobileTouchEnd}
      >
        <div className="relative min-h-[460px] xs:min-h-[500px] flex items-end">
          {heroSlides.map(function(slide, idx) {
            const isActive = idx === mobileHeroSlide;
            return (
              <div
                key={slide.id || idx}
                className={"absolute inset-0 transition-opacity duration-700 ease-in-out " + (
                  isActive ? "opacity-100 z-10 pointer-events-auto" : "opacity-0 z-0 pointer-events-none"
                )}
              >
                <img 
                  src={resolveProductImageUrl(slide.mobileImage || slide.image)} 
                  onError={handleImageLoadError}
                  alt={slide.title} 
                  className="w-full h-full object-cover object-[center_20%]" 
                />
                <div className={"absolute inset-0 bg-gradient-to-t " + (slide.bgGradient || "from-neutral-950 to-transparent") + " opacity-35 mix-blend-multiply"} />
                <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/40 to-transparent" />

                <div className="absolute inset-0 p-5 xs:p-6 flex flex-col justify-end text-left space-y-2.5 z-20">
                  <span className={"inline-block self-start " + (slide.badgeColor || "bg-[#E51E2B]") + " text-white font-mono text-[9px] font-bold px-2 py-0.5 uppercase tracking-wider shadow-xs"}>
                    {slide.tag}
                  </span>
                  
                  <h2 className="text-2xl xs:text-3xl font-black uppercase tracking-tight text-white leading-tight font-mono drop-shadow-md">
                    {slide.title} <br />
                    <span className="text-[#E51E2B]">{slide.highlight}</span>
                  </h2>

                  <p className="text-[11px] xs:text-xs text-neutral-200 font-sans leading-relaxed line-clamp-2 max-w-sm drop-shadow-xs">
                    {slide.desc}
                  </p>

                  <div className="pt-1.5 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={function() { navigate(slide.target || "/shop"); }}
                      className="bg-[#E51E2B] hover:bg-black text-white font-mono font-bold text-xs uppercase px-5 py-2.5 tracking-wider transition-colors shadow-xs flex items-center gap-1.5"
                    >
                      <span>{slide.cta || "EXPLORE"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={function() {
                        const el = document.getElementById("universes-section");
                        if (el) el.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="bg-black/40 backdrop-blur-xs border border-white/30 text-white font-mono font-bold text-xs uppercase px-3.5 py-2.5 transition-colors"
                    >
                      CATEGORIES
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          <div className="absolute bottom-3 right-5 z-30 flex items-center gap-1.5 pointer-events-auto">
            {heroSlides.map(function(_, dotIdx) {
              return (
                <button
                  key={dotIdx}
                  type="button"
                  onClick={function() { setMobileHeroSlide(dotIdx); }}
                  className={"h-1.5 rounded-full transition-all " + (
                    dotIdx === mobileHeroSlide ? "w-6 bg-[#E51E2B]" : "w-1.5 bg-white/40"
                  )}
                  aria-label={"Go to slide " + (dotIdx + 1)}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* DESKTOP & TABLET HERO */}
      <section className="hidden md:block bg-white pt-8 pb-10 sm:pt-14 sm:pb-16 overflow-hidden w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-2xl xs:text-3xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight text-neutral-900 leading-[1.12] sm:leading-[1.08]">
            DEFINE YOUR STYLE. <br />
            <span className="text-[#E51E2B]">WEAR YOUR WORLD.</span>
          </h1>
          <p className="mt-2.5 sm:mt-3 text-neutral-600 text-xs sm:text-sm font-sans max-w-xl mx-auto leading-relaxed px-2">
            Discover statement pieces, explore new drops, and find the designs that match your identity on {storeBrand.domain}. Engineered with 180 to 350 GSM loopback cottons.
          </p>
          <div className="mt-5 sm:mt-6 flex flex-wrap justify-center gap-2.5 sm:gap-3">
            <button 
              type="button"
              onClick={function() { navigate("/shop"); }} 
              className="bg-[#E51E2B] hover:bg-black text-white font-mono font-bold text-xs uppercase px-5 sm:px-7 py-3 sm:py-3.5 tracking-wider transition-colors shadow-xs flex items-center gap-2"
            >
              <span>SHOP NEW DROPS</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button 
              type="button"
              onClick={function() {
                const el = document.getElementById("universes-section");
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }} 
              className="bg-neutral-900 hover:bg-neutral-800 text-white font-mono font-bold text-xs uppercase px-5 sm:px-7 py-3 sm:py-3.5 tracking-wider transition-colors shadow-xs flex items-center gap-2"
            >
              <span>EXPLORE CATEGORIES</span>
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 sm:gap-4 items-end max-w-6xl mx-auto mt-8 sm:mt-10">
            <div className="bg-[#FF6F3C] rounded-2xl sm:rounded-3xl overflow-hidden aspect-[3/4.2] shadow-xs">
              <img src="https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=700&auto=format&fit=crop&q=80" alt="TH3EE Oversized Streetwear Graphic Drop 01" className="w-full h-full object-cover object-center mix-blend-multiply opacity-95 hover:scale-105 transition-transform duration-500" />
            </div>
            <div className="bg-[#2EB872] rounded-2xl sm:rounded-3xl overflow-hidden aspect-[3/5] shadow-xs">
              <img src="https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=700&auto=format&fit=crop&q=80" alt="TH3EE Heavyweight Streetwear Tee Drop 02" className="w-full h-full object-cover object-center mix-blend-multiply opacity-95 hover:scale-105 transition-transform duration-500" />
            </div>
            <div className="col-span-2 md:col-span-1 space-y-2.5 sm:space-y-3 flex flex-col items-center">
              <div className="w-full bg-[#E5B824] rounded-2xl sm:rounded-3xl overflow-hidden aspect-[3/4] shadow-xs">
                <img src={resolveProductImageUrl("tshirts/IMg 1.jpeg")} onError={handleImageLoadError} alt="TH3EE Baahubali Cult Oversized Graphic Tee" className="w-full h-full object-cover object-center mix-blend-multiply opacity-90 hover:scale-105 transition-transform duration-500" />
              </div>
              <button 
                type="button"
                onClick={function() { navigate("/shop"); }} 
                className="w-full bg-neutral-950 hover:bg-[#E51E2B] text-white py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors shadow-xs"
              >
                <span>View Full Catalog</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="bg-[#4895EF] rounded-2xl sm:rounded-3xl overflow-hidden aspect-[3/5] hidden md:block shadow-xs">
              <img src="https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=700&auto=format&fit=crop&q=80" alt="TH3EE Premium Unisex Graphic Streetwear Tee" className="w-full h-full object-cover object-center mix-blend-multiply opacity-95 hover:scale-105 transition-transform duration-500" />
            </div>
            <div className="bg-[#9BF6FF] rounded-2xl sm:rounded-3xl overflow-hidden aspect-[3/4.2] hidden md:block shadow-xs">
              <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=700&auto=format&fit=crop&q=80" alt="TH3EE Signature High-Density Graphic Streetwear Tee" className="w-full h-full object-cover object-center mix-blend-multiply opacity-90 hover:scale-105 transition-transform duration-500" />
            </div>
          </div>
        </div>
      </section>

      {/* Universes */}
      <section id="universes-section" className="bg-[#F8F8F8] border-b border-neutral-200 py-10 sm:py-16 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 sm:mb-8 gap-3 sm:gap-4">
            <div>
              <div className="inline-flex items-center space-x-2 bg-white border border-neutral-200 px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] font-mono text-[#E51E2B] uppercase tracking-wider font-bold mb-2">
                <span className="w-2 h-2 bg-[#E51E2B] rounded-full animate-pulse" />
                <span>FRANCHISE & REALM FOLIOS</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-mono">
                Explore by Universe
              </h2>
              <p className="text-xs sm:text-sm font-sans text-neutral-600 mt-1">
                Explore your interests. Tap any franchise card to open the subcategories directory modal.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button 
                type="button"
                onClick={function() { navigate("/shop"); }}
                className="bg-white hover:bg-neutral-100 border border-neutral-300 text-[11px] sm:text-xs font-mono font-bold px-3 sm:px-3.5 py-1.5 uppercase transition-colors"
              >
                Browse All
              </button>
              <span className="bg-neutral-900 text-white text-[10px] sm:text-xs font-mono font-bold px-2.5 sm:px-3.5 py-1.5 uppercase">
                {universeCategoriesList.length} UNIVERSES AVAILABLE
              </span>
            </div>
          </div>

          {/* MOBILE ONLY: 2x2 compact grid showing first 4 universes + More button */}
          <div className="block sm:hidden">
            <div className="grid grid-cols-2 gap-2">
              {universeCategoriesList.slice(0, 4).map(function(univ) {
                const focalClass = univ.focalPoint === 'top' ? 'object-top' : (univ.focalPoint === 'bottom' ? 'object-bottom' : 'object-center');
                const overlayOp = typeof univ.overlayOpacity === 'number' ? univ.overlayOpacity : 0.85;
                return (
                  <div
                    key={univ.id}
                    onClick={function() { setSelectedUniverseModal(univ); }}
                    style={{ backgroundColor: univ.bgColor || '#171717' }}
                    className="group relative h-17 xs:h-18 rounded-xl overflow-hidden cursor-pointer shadow-2xs border border-neutral-200/80 active:scale-[0.98] transition-all duration-200"
                  >
                    {univ.image ? (
                      <img 
                        src={resolveProductImageUrl(univ.image)} 
                        onError={handleImageLoadError}
                        alt={univ.title} 
                        className={"w-full h-full object-cover " + focalClass} 
                      />
                    ) : (
                      <div className="w-full h-full" style={{ backgroundColor: univ.bgColor || '#171717' }} />
                    )}
                    <div 
                      className={"absolute inset-0 bg-gradient-to-t " + (univ.bgGradient || "from-neutral-950 via-neutral-900 to-neutral-950")} 
                      style={{ opacity: overlayOp }}
                    />
                    <div className="absolute inset-0 p-2 flex flex-col justify-end text-white">
                      <span className="text-[7px] font-mono uppercase tracking-widest text-neutral-300 font-semibold leading-none truncate">{univ.subtitle}</span>
                      <h3 className="text-[11px] font-black uppercase tracking-tight text-white mt-0.5 leading-tight truncate">{univ.title}</h3>
                      <div className="flex items-center justify-between text-[7px] font-mono text-neutral-400 mt-0.5 pt-0.5 border-t border-white/10">
                        <span>{univ.subcategories ? univ.subcategories.length : 0} Sagas</span>
                        <ChevronRight className="w-2.5 h-2.5 text-neutral-300 shrink-0" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenCategoriesPopup || function() { navigate("/shop"); }}
              className="mt-2.5 w-full py-2 rounded-xl bg-white border border-neutral-300 hover:border-black active:bg-neutral-50 text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-900 flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
            >
              <span>More Universes ({universeCategoriesList.length})</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#E51E2B]" />
            </button>
          </div>

          {/* TABLET & DESKTOP: Full grid showing all universes */}
          <div className="hidden sm:grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-4">
            {universeCategoriesList.map(function(univ) {
              const focalClass = univ.focalPoint === 'top' ? 'object-top' : (univ.focalPoint === 'bottom' ? 'object-bottom' : 'object-center');
              const overlayOp = typeof univ.overlayOpacity === 'number' ? univ.overlayOpacity : 0.85;
              return (
                <div
                  key={univ.id}
                  onClick={function() { setSelectedUniverseModal(univ); }}
                  style={{ backgroundColor: univ.bgColor || '#171717' }}
                  className="group relative h-26 sm:h-32 rounded-2xl overflow-hidden cursor-pointer shadow-xs hover:shadow-md border border-neutral-200/80 hover:border-neutral-400 transition-all duration-300 transform hover:-translate-y-0.5"
                >
                  {univ.image ? (
                    <img 
                      src={resolveProductImageUrl(univ.image)} 
                      onError={handleImageLoadError}
                      alt={univ.title} 
                      className={"w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 " + focalClass} 
                    />
                  ) : (
                    <div className="w-full h-full" style={{ backgroundColor: univ.bgColor || '#171717' }} />
                  )}
                  <div 
                    className={"absolute inset-0 bg-gradient-to-t " + (univ.bgGradient || "from-neutral-950 via-neutral-900 to-neutral-950")} 
                    style={{ opacity: overlayOp }}
                  />
                  <div className="absolute inset-0 p-2.5 sm:p-3 flex flex-col justify-end text-white">
                    <span className="text-[8px] sm:text-[9px] font-mono uppercase tracking-widest text-neutral-300 font-semibold leading-none truncate">{univ.subtitle}</span>
                    <h3 className="text-xs sm:text-base font-black uppercase tracking-tight text-white mt-1 group-hover:text-[#E51E2B] transition-colors leading-tight truncate">{univ.title}</h3>
                    <div className="flex items-center justify-between text-[8px] sm:text-[9px] font-mono text-neutral-400 mt-1 pt-1 border-t border-white/10">
                      <span>{univ.subcategories ? univ.subcategories.length : 0} Sagas</span>
                      <ChevronRight className="w-3 h-3 text-neutral-300 group-hover:translate-x-1 transition-transform shrink-0" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Drops */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 w-full">
        <div className="flex justify-between items-center mb-6 sm:mb-8">
          <div>
            <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-widest text-[#E51E2B] font-bold block mb-1">CURATED ATELIER SELECTION</span>
            <h2 className="text-xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-mono">Featured Heavyweight Drops</h2>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            {onShareCollection && (
              <button 
                type="button"
                onClick={function() { onShareCollection({}); }} 
                className="text-xs font-mono font-bold uppercase text-neutral-600 hover:text-[#E51E2B] flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Share Drops"
                aria-label="Share Drops"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Share Drops</span>
              </button>
            )}
            <button 
              type="button"
              onClick={function() { navigate("/shop"); }} 
              className="text-xs font-mono font-bold uppercase text-neutral-900 hover:text-[#E51E2B] flex items-center gap-1 transition-colors shrink-0"
            >
              <span>View All ({productsList.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 xs:gap-3.5 sm:gap-8 items-stretch">
          {productsList.slice(0, 6).map(function(prod, idx) {
            return (
              <div key={prod.id} className={idx >= 4 ? "block sm:hidden h-full" : "h-full"}>
                <ProductCard 
                  product={prod} 
                  navigate={navigate} 
                  addToBag={addToBag} 
                  onQuickView={setQuickViewItem}
                  onShare={onShare}
                />
              </div>
            );
          })}
        </div>
      </section>

      <EditorialTriFoldSection navigate={navigate} domain={storeBrand.domain} />
    </div>
  );
}

function ShopAllView({ 
  productsList, 
  universeCategoriesList, 
  initialQuery, 
  storeBrand,
  navigate, 
  addToBag, 
  setQuickViewItem,
  onShare = function() {},
  onShareCollection
}: any) {
  if (!initialQuery) initialQuery = {};
  const [selectedCategory, setSelectedCategory] = useState(initialQuery.category || "All");
  const [selectedUniverse, setSelectedUniverse] = useState(initialQuery.universe || "All");
  const [selectedSubcategory, setSelectedSubcategory] = useState(initialQuery.subcategory || "All");
  const [sortBy, setSortBy] = useState("featured");
  const [expandedUniverseAccordion, setExpandedUniverseAccordion] = useState(initialQuery.universe || null);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  useEffect(function() {
    if (initialQuery.category) setSelectedCategory(initialQuery.category);
    if (initialQuery.universe) {
      setSelectedUniverse(initialQuery.universe);
      setExpandedUniverseAccordion(initialQuery.universe);
    }
    if (initialQuery.subcategory) setSelectedSubcategory(initialQuery.subcategory);
  }, [initialQuery]);

  const filteredProducts = useMemo(function() {
    return productsList.filter(function(item) {
      if (selectedCategory !== "All" && item.category !== selectedCategory) return false;
      if (selectedUniverse !== "All" && item.universeId !== selectedUniverse) return false;
      if (selectedSubcategory !== "All" && item.subcategory !== selectedSubcategory) return false;
      if (inStockOnly && !item.inStock) return false;
      if (initialQuery.search) {
        const q = initialQuery.search.toLowerCase();
        const matches = item.name.toLowerCase().indexOf(q) !== -1 || 
                        item.category.toLowerCase().indexOf(q) !== -1 || 
                        (item.subcategory && item.subcategory.toLowerCase().indexOf(q) !== -1);
        if (!matches) return false;
      }
      return true;
    }).sort(function(a, b) {
      if (sortBy === "price-low") return a.price - b.price;
      if (sortBy === "price-high") return b.price - a.price;
      if (sortBy === "rating") return (b.rating || 0) - (a.rating || 0);
      return 0;
    });
  }, [productsList, selectedCategory, selectedUniverse, selectedSubcategory, inStockOnly, sortBy, initialQuery.search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 font-mono space-y-6 w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-neutral-200 gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-neutral-900">
            ALL STREETWEAR DROPS ({filteredProducts.length})
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">Heavyweight 180 to 350 GSM loopback garments available on {storeBrand.domain}.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <button
            type="button"
            onClick={function() { setIsMobileFilterOpen(true); }}
            className="lg:hidden flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 text-white text-xs uppercase font-bold"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
          </button>

          <div className="flex items-center gap-2.5">
            <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer select-none">
              <input 
                type="checkbox" 
                checked={inStockOnly} 
                onChange={function(e) { setInStockOnly(e.target.checked); }} 
                className="accent-[#E51E2B]" 
              />
              <span className="hidden xs:inline">In Stock Only</span>
              <span className="xs:hidden">In Stock</span>
            </label>

            <select 
              value={sortBy} 
              onChange={function(e) { setSortBy(e.target.value); }}
              className="p-1.5 border border-neutral-300 bg-white text-xs font-mono font-bold focus:outline-none"
            >
              <option value="featured">Featured</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="rating">Top Rated</option>
            </select>

            {onShareCollection && (
              <button
                type="button"
                onClick={function() {
                  onShareCollection({
                    category: selectedCategory !== "All" ? selectedCategory : undefined,
                    universe: selectedUniverse !== "All" ? selectedUniverse : undefined
                  });
                }}
                className="flex items-center gap-1.5 p-1.5 border border-neutral-300 hover:border-neutral-900 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-mono font-bold transition-colors cursor-pointer"
                title="Share Collection"
                aria-label="Share Collection"
              >
                <Share2 className="w-3.5 h-3.5 text-[#E51E2B]" />
                <span className="hidden sm:inline">Share Collection</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="hidden lg:block space-y-6">
          <div className="space-y-2">
            <div className="flex justify-between items-center pb-1 border-b border-neutral-200">
              <span className="text-xs font-black uppercase text-neutral-900">Franchise Universes</span>
              {(selectedUniverse !== "All" || selectedSubcategory !== "All") && (
                <button 
                  type="button"
                  onClick={function() { setSelectedUniverse("All"); setSelectedSubcategory("All"); }}
                  className="text-[10px] text-[#E51E2B] font-bold uppercase hover:underline"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="space-y-1.5 max-h-[60vh] overflow-y-auto pr-1">
              <button
                type="button"
                onClick={function() { setSelectedUniverse("All"); setSelectedSubcategory("All"); }}
                className={"w-full text-left py-1.5 px-2 text-xs font-bold " + (
                  selectedUniverse === "All" ? "bg-neutral-900 text-white" : "hover:bg-neutral-100 text-neutral-800"
                )}
              >
                All Universes
              </button>

              {universeCategoriesList.map(function(univ) {
                return (
                  <div key={univ.id} className="border border-neutral-200">
                    <div className="flex items-center justify-between p-2 bg-neutral-50">
                      <button
                        type="button"
                        onClick={function() {
                          setSelectedUniverse(univ.id);
                          setSelectedSubcategory("All");
                          setExpandedUniverseAccordion(expandedUniverseAccordion === univ.id ? null : univ.id);
                        }}
                        className={"text-xs font-bold uppercase truncate text-left flex-1 " + (
                          selectedUniverse === univ.id ? "text-[#E51E2B]" : "text-neutral-800"
                        )}
                      >
                        {univ.title}
                      </button>
                      <button
                        type="button"
                        onClick={function() { setExpandedUniverseAccordion(expandedUniverseAccordion === univ.id ? null : univ.id); }}
                        className="p-1 text-neutral-400 hover:text-black"
                      >
                        {expandedUniverseAccordion === univ.id ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {expandedUniverseAccordion === univ.id && (
                      <div className="p-2 space-y-1 bg-white border-t border-neutral-200">
                        {(univ.subcategories || []).map(function(sub) {
                          return (
                            <button
                              key={sub.name}
                              type="button"
                              onClick={function() {
                                setSelectedUniverse(univ.id);
                                setSelectedSubcategory(sub.name);
                              }}
                              className={"w-full text-left text-[11px] p-1 font-bold truncate flex items-center justify-between " + (
                                selectedSubcategory === sub.name ? "text-[#E51E2B] bg-red-50" : "text-neutral-600 hover:text-black"
                              )}
                            >
                              <span>{sub.name}</span>
                              <span className="text-[9px] text-neutral-400 font-mono">{sub.code}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-black uppercase text-neutral-900 block pb-1 border-b border-neutral-200">
              Upper Garment Type
            </span>
            <div className="flex flex-col space-y-1 text-xs">
              {["All", "T-Shirts", "Hoodies & Sweats", "Jackets & Outerwear"].map(function(cat) {
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={function() { setSelectedCategory(cat); }}
                    className={"text-left py-1.5 px-2 font-bold transition-colors " + (
                      selectedCategory === cat ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"
                    )}
                  >
                    {cat === "All" ? "All Garments" : cat}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {isMobileFilterOpen && (
          <div className="fixed inset-0 z-50 lg:hidden font-mono">
            <div onClick={function() { setIsMobileFilterOpen(false); }} className="absolute inset-0 bg-black/60 backdrop-blur-xs" />
            <div className="fixed inset-y-0 right-0 max-w-[85vw] w-80 bg-white p-5 shadow-2xl z-10 flex flex-col justify-between overflow-y-auto">
              <div className="space-y-5">
                <div className="flex justify-between items-center pb-3 border-b border-neutral-200">
                  <span className="text-xs font-bold uppercase">Filter Drops</span>
                  <button type="button" onClick={function() { setIsMobileFilterOpen(false); }} className="p-1"><X className="w-5 h-5" /></button>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase text-neutral-700 block">Garment Type</span>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {["All", "T-Shirts", "Hoodies & Sweats", "Jackets & Outerwear"].map(function(cat) {
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={function() { setSelectedCategory(cat); }}
                          className={"p-2 border text-left text-[11px] font-bold " + (
                            selectedCategory === cat ? "bg-neutral-900 text-white border-neutral-900" : "bg-neutral-50 text-neutral-800"
                          )}
                        >
                          {cat === "All" ? "All Types" : cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase text-neutral-700 block">Universes</span>
                  <div className="space-y-1 max-h-60 overflow-y-auto pr-1">
                    <button
                      type="button"
                      onClick={function() { setSelectedUniverse("All"); setSelectedSubcategory("All"); }}
                      className={"w-full text-left p-2 text-[11px] font-bold border " + (selectedUniverse === "All" ? "bg-neutral-900 text-white" : "bg-neutral-50")}
                    >
                      All Universes
                    </button>
                    {universeCategoriesList.map(function(univ) {
                      return (
                        <button
                          key={univ.id}
                          type="button"
                          onClick={function() { setSelectedUniverse(univ.id); setSelectedSubcategory("All"); }}
                          className={"w-full text-left p-2 text-[11px] font-bold border " + (selectedUniverse === univ.id ? "bg-[#E51E2B] text-white border-[#E51E2B]" : "bg-neutral-50 text-neutral-800")}
                        >
                          {univ.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={function() { setIsMobileFilterOpen(false); }}
                  className="w-full bg-neutral-900 text-white py-2.5 uppercase font-bold text-xs"
                >
                  Apply Filters ({filteredProducts.length})
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="lg:col-span-3">
          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-neutral-200 p-8 sm:p-12 text-center space-y-3">
              <span className="text-xs sm:text-sm font-bold uppercase text-neutral-500">No drops match the selected filter.</span>
              <div>
                <button 
                  type="button"
                  onClick={function() { setSelectedCategory("All"); setSelectedUniverse("All"); setSelectedSubcategory("All"); }}
                  className="bg-neutral-900 text-white px-4 py-2 text-xs font-bold uppercase"
                >
                  Clear All Filters
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 xs:gap-3.5 sm:gap-6">
              {filteredProducts.map(function(prod) {
                return (
                  <ProductCard 
                    key={prod.id} 
                    product={prod} 
                    navigate={navigate} 
                    addToBag={addToBag} 
                    onQuickView={setQuickViewItem}
                    onShare={onShare}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface AddToBagButtonProps {
  product: Product;
  selectedSize: string;
  selectedColor: string;
  onAdd: (product: Product, size: string, color: string) => boolean | Promise<boolean>;
  variant?: 'pdp' | 'card' | 'quickview';
  price?: number;
  className?: string;
}

function AddToBagButton({
  product,
  selectedSize,
  selectedColor,
  onAdd,
  variant = 'card',
  price,
  className = ''
}: AddToBagButtonProps) {
  const [btnState, setBtnState] = useState<'idle' | 'loading' | 'success'>('idle');
  const timerRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (btnState !== 'idle' || product.inStock === false) return;

    setBtnState('loading');
    await new Promise((r) => setTimeout(r, 180));

    try {
      const ok = await onAdd(product, selectedSize, selectedColor);
      if (ok) {
        setBtnState('success');
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          setBtnState('idle');
        }, 1800);
      } else {
        setBtnState('idle');
      }
    } catch {
      setBtnState('idle');
    }
  };

  if (product.inStock === false) {
    return (
      <button
        type="button"
        disabled
        className={`w-full bg-neutral-200 text-neutral-400 font-mono font-bold uppercase tracking-wider cursor-not-allowed rounded-full flex items-center justify-center gap-1.5 ${
          variant === 'pdp' ? 'py-3.5 sm:py-4 text-xs' : variant === 'card' ? 'py-1.5 text-[9px] xs:text-[10px]' : 'py-2 text-xs'
        } ${className}`}
      >
        <ShoppingBag className="w-3.5 h-3.5 opacity-50" />
        <span>OUT OF STOCK</span>
      </button>
    );
  }

  const baseClasses = variant === 'pdp'
    ? 'w-full py-3.5 sm:py-4 text-xs uppercase font-bold tracking-wider rounded-full flex items-center justify-center gap-2 transition-all shadow-xs focus:outline-none focus:ring-2 focus:ring-[#FF002B] focus:ring-offset-2'
    : variant === 'card'
    ? 'w-full py-1.5 text-[9px] xs:text-[10px] font-mono font-bold uppercase tracking-wider rounded-full flex items-center justify-center gap-1.5 transition-all shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#E51E2B] focus:ring-offset-1'
    : 'flex-1 py-2 text-xs font-mono font-bold uppercase tracking-wider rounded-full flex items-center justify-center gap-1.5 transition-all focus:outline-none focus:ring-2 focus:ring-[#E51E2B] focus:ring-offset-1';

  const stateClasses = btnState === 'success'
    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
    : variant === 'pdp'
    ? 'bg-[#FF002B] hover:bg-[#E00026] active:bg-[#CC0022] text-white shadow-sm hover:shadow-md'
    : 'bg-neutral-900 hover:bg-[#E51E2B] text-white';

  return (
    <motion.button
      type="button"
      onClick={handleClick}
      disabled={btnState === 'loading'}
      whileHover={{ scale: 1.015, y: -1 }}
      whileTap={{ scale: 0.98 }}
      className={`${baseClasses} ${stateClasses} ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {btnState === 'loading' ? (
          <motion.span
            key="loading"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.15 }}
            className="flex items-center gap-1.5 font-bold"
          >
            <Loader2 className="w-3.5 h-3.5 text-white" />
            <span>ADDING...</span>
          </motion.span>
        ) : btnState === 'success' ? (
          <motion.span
            key="success"
            initial={{ opacity: 0, scale: 0.85, y: 2 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: -2 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-1.5 font-bold"
          >
            <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
            <span>ADDED TO BAG</span>
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="flex items-center gap-1.5"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0 text-white" />
            {variant === 'pdp' ? (
              <span>ADD TO BAG · RS. {(price ?? product.price).toFixed(2)}</span>
            ) : variant === 'card' ? (
              <span>Add to Bag ({selectedSize || 'L'})</span>
            ) : (
              <span>Add to Bag</span>
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

function OrderViaWhatsAppButton({
  onClick,
  label = "Order via WhatsApp",
  displayPhone,
  className = "",
  disabled = false
}: {
  onClick: () => void;
  label?: string;
  displayPhone?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileHover={disabled ? undefined : { scale: 1.015, y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      className={`w-full bg-[#25D366] hover:bg-[#1EBE5D] disabled:bg-neutral-300 disabled:cursor-not-allowed text-white py-3 px-4 rounded-full font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-xs focus:outline-none focus:ring-2 focus:ring-[#25D366] focus:ring-offset-2 ${className}`}
    >
      <MessageCircle className="w-4 h-4 fill-white shrink-0" />
      <span className="truncate">
        {label} {displayPhone ? `(${displayPhone})` : ''}
      </span>
    </motion.button>
  );
}

function ProductCard({ product, navigate, addToBag, onQuickView = function() {}, onShare = function() {} }: any) {
  const [selectedColor, setSelectedColor] = useState((product.colors && product.colors[0] && product.colors[0].name) || "Standard");
  const [selectedSize, setSelectedSize] = useState("L");
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const touchStartXRef = useRef(0);

  const colorObj = (product.colors && product.colors.find(function(c: any) { return c.name === selectedColor; })) || (product.colors && product.colors[0]);

  // Aggregate all available images for this product and selected color
  const productImages: string[] = useMemo(function() {
    let imgs: string[] = [];
    if (colorObj && Array.isArray(colorObj.images) && colorObj.images.length > 0) {
      imgs = colorObj.images.filter(function(img: any) { return typeof img === 'string' && img.trim().length > 0; });
    }
    if (imgs.length === 0 && Array.isArray(product.images) && product.images.length > 0) {
      imgs = product.images.filter(function(img: any) { return typeof img === 'string' && img.trim().length > 0; });
    }
    if (imgs.length === 0 && product.image) {
      imgs = [product.image];
    }
    return imgs.length > 0 ? imgs : [GLOBAL_DEFAULT_IMAGE];
  }, [colorObj, product.images, product.image]);

  useEffect(function() {
    setActiveImageIdx(0);
  }, [selectedColor, product.id]);

  const currentCardImage = productImages[activeImageIdx] || productImages[0] || product.image;
  const hasMultipleImages = productImages.length > 1;

  const sellingPrice = Number(product.price);
  const originalPrice = product.originalPrice != null && Number(product.originalPrice) > 0 ? Number(product.originalPrice) : null;
  const hasDiscount = originalPrice !== null && originalPrice > sellingPrice;
  const isOutOfStock = product.inStock === false;

  const handlePrevImage = function(e: React.MouseEvent) {
    e.stopPropagation();
    setActiveImageIdx(function(prev) { return (prev - 1 + productImages.length) % productImages.length; });
  };

  const handleNextImage = function(e: React.MouseEvent) {
    e.stopPropagation();
    setActiveImageIdx(function(prev) { return (prev + 1) % productImages.length; });
  };

  const handleTouchStart = function(e: React.TouchEvent) {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = function(e: React.TouchEvent) {
    if (!hasMultipleImages) return;
    const diff = touchStartXRef.current - e.changedTouches[0].clientX;
    if (diff > 35) {
      setActiveImageIdx(function(prev) { return (prev + 1) % productImages.length; });
    } else if (diff < -35) {
      setActiveImageIdx(function(prev) { return (prev - 1 + productImages.length) % productImages.length; });
    }
  };

  return (
    <div className="group flex flex-col justify-between bg-white border border-neutral-200 hover:border-neutral-400 transition-all font-mono shadow-2xs h-full w-full overflow-hidden rounded-2xl">
      <div>
        <div 
          onClick={function() { navigate("/products/" + product.slug + "?color=" + encodeURIComponent(selectedColor)); }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="aspect-[3/4] overflow-hidden bg-neutral-100 cursor-pointer relative w-full select-none"
        >
          <img 
            key={currentCardImage}
            src={resolveProductImageUrl(currentCardImage)} 
            onError={handleImageLoadError}
            alt={product.name} 
            loading="lazy"
            className={"w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 block " + (isOutOfStock ? "opacity-80 grayscale-[25%]" : "")} 
          />
          {product.badge && (
            <span className="absolute top-2 sm:top-2.5 left-2 sm:left-2.5 bg-[#E51E2B] text-white text-[8px] sm:text-[9px] font-bold px-1.5 sm:px-2 py-0.5 uppercase tracking-wider rounded-md z-10 shadow-2xs">
              {product.badge}
            </span>
          )}

          {isOutOfStock && (
            <span className="absolute top-2 sm:top-2.5 right-2 sm:right-2.5 bg-neutral-900/90 text-white text-[8px] sm:text-[9px] font-bold px-1.5 sm:px-2 py-0.5 uppercase tracking-wider backdrop-blur-xs z-10 rounded-md">
              OUT OF STOCK
            </span>
          )}

          {/* Product Image Carousel Controls (< and > arrows) */}
          {hasMultipleImages && (
            <>
              <button
                type="button"
                onClick={handlePrevImage}
                className="absolute left-1.5 sm:left-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/90 hover:bg-white text-neutral-800 shadow-md border border-neutral-200/80 flex items-center justify-center transition-all opacity-85 sm:opacity-0 sm:group-hover:opacity-100 hover:scale-105 active:scale-95 cursor-pointer"
                title="Previous image"
                aria-label="Previous product image"
              >
                <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-neutral-800" />
              </button>

              <button
                type="button"
                onClick={handleNextImage}
                className="absolute right-1.5 sm:right-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/90 hover:bg-white text-neutral-800 shadow-md border border-neutral-200/80 flex items-center justify-center transition-all opacity-85 sm:opacity-0 sm:group-hover:opacity-100 hover:scale-105 active:scale-95 cursor-pointer"
                title="Next image"
                aria-label="Next product image"
              >
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-neutral-800" />
              </button>

              {/* Centered Pagination Dots (exactly like dzcommune.com) */}
              <div className="absolute bottom-2 inset-x-0 flex items-center justify-center z-20 pointer-events-none">
                <div className="flex items-center gap-1 bg-black/40 backdrop-blur-xs px-2 py-0.5 rounded-full pointer-events-auto shadow-2xs">
                  {productImages.map(function(_, idx) {
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={function(e) {
                          e.stopPropagation();
                          setActiveImageIdx(idx);
                        }}
                        className={"transition-all rounded-full cursor-pointer " + (
                          idx === activeImageIdx
                            ? "w-3 sm:w-3.5 h-1.5 bg-white shadow-xs"
                            : "w-1.5 h-1.5 bg-white/50 hover:bg-white/80"
                        )}
                        aria-label={"View image " + (idx + 1)}
                      />
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Action buttons (Share & Quick View) */}
          <div className="absolute bottom-2 sm:bottom-2.5 right-2 sm:right-2.5 flex items-center gap-1 sm:gap-1.5 z-20">
            {onShare && (
              <button 
                type="button"
                onClick={function(e) { e.stopPropagation(); onShare(product); }}
                className="bg-white/95 hover:bg-[#E51E2B] hover:text-white text-neutral-800 p-1.5 sm:p-2 shadow-xs transition-colors cursor-pointer rounded-lg opacity-85 sm:opacity-0 sm:group-hover:opacity-100"
                title="Share Drop"
                aria-label="Share Drop"
              >
                <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            )}
            {onQuickView && (
              <button 
                type="button"
                onClick={function(e) { e.stopPropagation(); onQuickView(product); }}
                className="bg-white/95 hover:bg-[#E51E2B] hover:text-white text-neutral-800 p-1.5 sm:p-2 shadow-xs transition-colors cursor-pointer rounded-lg opacity-85 sm:opacity-0 sm:group-hover:opacity-100"
                title="Quick View"
                aria-label="Quick View"
              >
                <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="p-2.5 xs:p-3 sm:p-4 space-y-1.5">
          <div className="flex items-center space-x-1 text-[9px] xs:text-[10px] sm:text-[11px] font-mono text-neutral-500">
            <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-500 fill-amber-500" />
            <span className="font-bold text-neutral-700">{product.rating || 5.0}</span>
            <span>({product.reviewsCount || 0})</span>
          </div>

          <h3 
            onClick={function() { navigate("/products/" + product.slug + "?color=" + encodeURIComponent(selectedColor)); }} 
            className="text-[11px] xs:text-xs font-bold uppercase tracking-tight text-neutral-900 group-hover:text-[#E51E2B] transition-colors line-clamp-1 cursor-pointer"
          >
            {product.name}
          </h3>

          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-0.5 font-mono">
            <span className="text-xs sm:text-sm font-extrabold text-neutral-900 whitespace-nowrap">
              Rs. {sellingPrice.toFixed(2)}
            </span>
            {hasDiscount && (
              <span className="text-[10px] sm:text-xs text-neutral-400 line-through whitespace-nowrap">
                Rs. {originalPrice.toFixed(2)}
              </span>
            )}
            {isOutOfStock && (
              <span className="text-[9px] sm:text-[10px] font-mono font-bold text-red-600 uppercase tracking-wider">
                • SOLD OUT
              </span>
            )}
          </div>

          {product.colors && product.colors.length > 0 && (
            <div className="flex items-center gap-1.5 pt-1 overflow-x-auto">
              <span className="text-[8px] sm:text-[9px] font-mono uppercase text-neutral-400 font-bold shrink-0">COLORS:</span>
              <div className="flex items-center gap-1.5">
                {product.colors.map(function(col) {
                  const isCurrent = selectedColor === col.name;
                  return (
                    <button
                      key={col.name}
                      type="button"
                      onClick={function() { setSelectedColor(col.name); }}
                      className={"w-3.5 h-3.5 rounded-full border transition-all shrink-0 " + (isCurrent ? "ring-2 ring-black scale-110 border-white" : "border-neutral-300 hover:scale-105")}
                      style={{ backgroundColor: col.hex }}
                      title={col.name}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="p-2.5 xs:p-3 sm:p-4 pt-0 space-y-2">
        <div className={"grid grid-cols-5 gap-0.5 xs:gap-1 pt-2 border-t border-neutral-100 " + (isOutOfStock ? "opacity-60" : "")}>
          {(product.availableSizes || ["S", "M", "L", "XL", "XXL"]).map(function(size) {
            const isSelected = selectedSize === size;
            return (
              <button
                key={size}
                type="button"
                disabled={isOutOfStock}
                onClick={function(e) {
                  e.stopPropagation();
                  if (!isOutOfStock) setSelectedSize(size);
                }}
                className={"border py-1 text-[8px] xs:text-[9px] sm:text-[10px] font-mono font-bold transition-all uppercase text-center " + (
                  isOutOfStock
                    ? "bg-neutral-100 text-neutral-400 border-neutral-200 cursor-not-allowed line-through"
                    : isSelected
                    ? "bg-neutral-900 text-white border-neutral-900 shadow-xs"
                    : "bg-neutral-50 hover:bg-neutral-100 text-neutral-700 border-neutral-200"
                )}
                title={isOutOfStock ? "Drop currently out of stock" : "Select size " + size}
              >
                {size}
              </button>
            );
          })}
        </div>

        <AddToBagButton
          product={product}
          selectedSize={selectedSize}
          selectedColor={selectedColor}
          onAdd={addToBag}
          variant="card"
        />
      </div>
    </div>
  );
}

function ProductDetailPageView({ 
  product, 
  allProducts, 
  storeBrand, 
  initialColor, 
  navigate, 
  addToBag,
  onShare = function() {},
  showNotification,
  isLoading = false
}: any) {
  if (!product) {
    if (isLoading) {
      return (
        <div className="min-h-[55vh] flex flex-col items-center justify-center p-6 font-mono text-center space-y-3">
          <div className="w-8 h-8 border-2 border-neutral-300 border-t-[#E51E2B] rounded-full animate-spin" />
          <h2 className="text-xs uppercase font-bold text-neutral-600 tracking-wider">
            Loading Drop Silhouette...
          </h2>
        </div>
      );
    }
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 font-mono text-center space-y-3">
        <h2 className="text-lg font-bold uppercase">Drop Not Found</h2>
        <button 
          type="button" 
          onClick={function() { navigate("/shop"); }} 
          className="bg-neutral-900 text-white px-5 py-2 text-xs uppercase font-bold"
        >
          Back to Shop All
        </button>
      </div>
    );
  }

  return (
    <ProductDetailInner
      key={product.id}
      product={product}
      allProducts={allProducts}
      storeBrand={storeBrand}
      initialColor={initialColor}
      navigate={navigate}
      addToBag={addToBag}
      onShare={onShare}
      showNotification={showNotification}
    />
  );
}

function ProductDetailInner({ 
  product, 
  allProducts, 
  storeBrand, 
  initialColor, 
  navigate, 
  addToBag,
  onShare = function() {},
  showNotification
}: any) {
  const [chosenColor, setChosenColor] = useState(initialColor || (product.colors && product.colors[0] && product.colors[0].name) || "Standard");
  const [chosenSize, setChosenSize] = useState("L");
  const [isSizeFinderOpen, setIsSizeFinderOpen] = useState(false);
  const [sizeFinderInitialTab, setSizeFinderInitialTab] = useState<'finder' | 'chart'>('finder');
  const [selectedImgIdx, setSelectedImgIdx] = useState(0);

  const activeColorObj = (product.colors && product.colors.find(function(c) { return c.name === chosenColor; })) || (product.colors && product.colors[0]);
  const activeImages = (activeColorObj && activeColorObj.images && activeColorObj.images.length) ? activeColorObj.images : (product.images || []);

  const sellingPrice = Number(product.price);
  const originalPrice = product.originalPrice != null && Number(product.originalPrice) > 0 ? Number(product.originalPrice) : null;
  const hasDiscount = originalPrice !== null && originalPrice > sellingPrice;
  const discountPercent = hasDiscount ? Math.round(((originalPrice - sellingPrice) / originalPrice) * 100) : 0;

  useEffect(function() {
    if (product && (product.id || product.slug)) {
      try {
        analyticsService.trackProductView({
          id: product.id,
          slug: product.slug,
          name: product.name,
          price: Number(product.price) || 0,
          category: product.category
        });
      } catch {}
    }
  }, [product?.id, product?.slug]);

  const relatedProducts = useMemo(function() {
    return allProducts
      .filter(function(p) {
        return p.id !== product.id && (p.universeId === product.universeId || p.category === product.category);
      })
      .slice(0, 4);
  }, [allProducts, product]);

  const touchStartX = useRef(0);
  const handleTouchStart = function(e) { touchStartX.current = e.touches[0].clientX; };
  const handleTouchEnd = function(e) {
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (diff > 50 && selectedImgIdx < activeImages.length - 1) setSelectedImgIdx(selectedImgIdx + 1);
    else if (diff < -50 && selectedImgIdx > 0) setSelectedImgIdx(selectedImgIdx - 1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 font-mono space-y-10 sm:space-y-16 w-full overflow-x-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
        <div className="space-y-3 sm:space-y-4 w-full">
          <div 
            className="aspect-[4/5] bg-neutral-50/90 border border-neutral-200 overflow-hidden relative group flex items-center justify-center p-2 select-none w-full rounded-2xl"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <img 
              src={resolveProductImageUrl(activeImages[selectedImgIdx] || activeImages[0])} 
              onError={handleImageLoadError}
              alt={product.name} 
              className="max-w-full max-h-full w-auto h-auto object-contain object-center transition-all duration-300 block" 
            />

            {product.badge && (
              <span className="absolute top-2.5 sm:top-3 left-2.5 sm:left-3 bg-[#E51E2B] text-white text-[9px] sm:text-[10px] font-bold px-2 sm:px-2.5 py-0.5 uppercase tracking-wider rounded-md">
                {product.badge}
              </span>
            )}
            <span className="absolute bottom-2.5 sm:bottom-3 left-2.5 sm:left-3 bg-black/85 text-white text-[9px] sm:text-[10px] px-2 py-0.5 uppercase font-bold rounded-xs">
              ANGLE {selectedImgIdx + 1} / {activeImages.length || 1}
            </span>

            {activeImages.length > 1 && (
              <div>
                <button 
                  type="button" 
                  onClick={function() { setSelectedImgIdx(function(prev) { return prev > 0 ? prev - 1 : activeImages.length - 1; }); }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/90 p-1.5 sm:p-2 hover:bg-white text-black shadow-md opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity rounded-full"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <button 
                  type="button" 
                  onClick={function() { setSelectedImgIdx(function(prev) { return prev < activeImages.length - 1 ? prev + 1 : 0; }); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/90 p-1.5 sm:p-2 hover:bg-white text-black shadow-md opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity rounded-full"
                  aria-label="Next image"
                >
                  <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>
            )}
          </div>

          {activeImages.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1 max-w-full">
              {activeImages.map(function(imgRef, i) {
                return (
                  <button 
                    key={i} 
                    type="button"
                    onClick={function() { setSelectedImgIdx(i); }}
                    className={"w-14 sm:w-16 h-18 sm:h-20 border-2 shrink-0 overflow-hidden bg-neutral-100 rounded-xl " + (selectedImgIdx === i ? "border-[#E51E2B]" : "border-neutral-200")}
                  >
                    <img 
                      src={resolveProductImageUrl(imgRef)} 
                      onError={handleImageLoadError}
                      alt="" 
                      className="w-full h-full object-cover object-center" 
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-5 sm:space-y-6 w-full">
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#E51E2B]">
                  <span>{product.category}</span>
                  <span>•</span>
                  <span>{product.subcategory || "Original Release"}</span>
                </div>
                <h1 className="text-xl sm:text-3xl font-black uppercase text-neutral-900 tracking-tight leading-snug">{product.name}</h1>
              </div>
              {onShare && (
                <button
                  type="button"
                  onClick={function() { onShare(product); }}
                  className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-full border border-neutral-300 hover:border-neutral-900 bg-white hover:bg-neutral-50 text-neutral-700 hover:text-[#E51E2B] transition-all shrink-0 shadow-2xs group cursor-pointer flex items-center justify-center gap-1.5"
                  title="Share Drop"
                  aria-label="Share Drop"
                >
                  <Share2 className="w-4 h-4 sm:w-4.5 sm:h-4.5 group-hover:scale-110 transition-transform" />
                  <span className="hidden sm:inline text-xs font-mono font-bold uppercase tracking-wider text-neutral-800 group-hover:text-[#E51E2B]">
                    Share
                  </span>
                </button>
              )}
            </div>
            
            <div className="flex items-center gap-2 pt-1">
              {!product.inStock ? (
                <span className="bg-neutral-900 text-white text-[9px] sm:text-[10px] font-mono font-bold px-2.5 py-0.5 uppercase tracking-wider">
                  OUT OF STOCK
                </span>
              ) : (
                <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] sm:text-[10px] font-mono font-bold px-2.5 py-0.5 uppercase tracking-wider">
                  IN STOCK • READY TO SHIP
                </span>
              )}
            </div>

            <div className="flex items-baseline space-x-2.5 sm:space-x-3 pt-2">
              <span className="text-xl sm:text-2xl font-bold text-neutral-900">
                Rs. {sellingPrice.toFixed(2)}
              </span>
              {hasDiscount && (
                <span className="text-sm sm:text-base text-neutral-400 line-through">
                  Rs. {originalPrice.toFixed(2)}
                </span>
              )}
              {discountPercent > 0 && (
                <span className="bg-[#E51E2B]/10 text-[#E51E2B] text-[10px] sm:text-xs font-mono font-bold px-2 py-0.5 rounded-xs">
                  {discountPercent}% OFF
                </span>
              )}
            </div>
          </div>

          {product.colors && product.colors.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-neutral-200">
              <span className="text-xs uppercase font-bold text-neutral-700 block">COLOUR: {chosenColor}</span>
              <div className="flex flex-wrap gap-2">
                {product.colors.map(function(col) {
                  return (
                    <button
                      key={col.name}
                      type="button"
                      onClick={function() { setChosenColor(col.name); setSelectedImgIdx(0); }}
                      className={"flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 border text-xs transition-all " + (
                        chosenColor === col.name ? "border-black bg-neutral-900 text-white font-bold" : "border-neutral-300 hover:border-black"
                      )}
                    >
                      <span className="w-3.5 h-3.5 rounded-full border border-neutral-300 shrink-0" style={{ backgroundColor: col.hex }} />
                      <span className="truncate">{col.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-neutral-200">
            <div className="flex justify-between items-center">
              <span className="text-xs uppercase font-bold text-neutral-700 block">SELECT SIZE</span>
              <div className="flex items-center gap-3">
                {!product.inStock && (
                  <span className="text-[10px] font-mono font-bold text-red-600 uppercase">ALL SIZES CURRENTLY OUT OF STOCK</span>
                )}
                <button
                  type="button"
                  onClick={function() {
                    setSizeFinderInitialTab('chart');
                    setIsSizeFinderOpen(true);
                  }}
                  className="text-[11px] font-mono font-bold uppercase text-neutral-600 hover:text-black hover:text-[#E51E2B] transition-colors flex items-center gap-1 cursor-pointer underline underline-offset-2"
                  title="View flat garment measurement specs"
                >
                  <Ruler className="w-3 h-3" />
                  <span>Size Guide</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {AVAILABLE_GLOBAL_SIZES.map(function(s) {
                const isAvailable = product.inStock && (product.availableSizes || AVAILABLE_GLOBAL_SIZES).indexOf(s) !== -1;
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={!isAvailable}
                    onClick={function() { setChosenSize(s); }}
                    className={"py-2 sm:py-2.5 text-xs font-bold border transition-colors " + (
                      !isAvailable ? "opacity-30 line-through cursor-not-allowed border-neutral-200" :
                      chosenSize === s ? "bg-[#E51E2B] text-white border-[#E51E2B]" : "border-neutral-300 hover:border-black"
                    )}
                  >
                    {s}
                  </button>
                );
              })}
            </div>

            {/* PHASE 1: Premium FIND MY SIZE option */}
            <div className="pt-2">
              <button
                type="button"
                onClick={function() {
                  setSizeFinderInitialTab('finder');
                  setIsSizeFinderOpen(true);
                }}
                className="w-full bg-[#FAF9F5] hover:bg-[#F5F4EE] active:bg-[#ECEBE4] border border-neutral-300 hover:border-black rounded-2xl p-3 sm:p-3.5 flex items-center justify-between transition-all group cursor-pointer text-left shadow-2xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-white border border-neutral-200 flex items-center justify-center text-neutral-900 group-hover:text-[#E51E2B] transition-colors shrink-0 shadow-2xs">
                    <Ruler className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-900 group-hover:text-[#E51E2B] transition-colors">
                        Find My Size
                      </span>
                      <span className="bg-[#E51E2B]/10 text-[#E51E2B] text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-sm uppercase tracking-wider">
                        Smart Fit
                      </span>
                    </div>
                    <p className="text-[11px] font-sans text-neutral-500 truncate mt-0.5">
                      Not sure about your size? Let us help you find your perfect fit.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-neutral-400 group-hover:text-neutral-900 transition-colors pl-2 shrink-0">
                  <span className="hidden sm:inline text-[10px] font-mono font-bold uppercase tracking-wider">
                    Measure
                  </span>
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            </div>
          </div>

          <div className="space-y-2.5 sm:space-y-3 pt-4 border-t border-neutral-200">
            {!product.inStock ? (
              <>
                <button
                  type="button"
                  disabled
                  className="w-full bg-neutral-200 text-neutral-500 py-3.5 sm:py-4 text-xs uppercase font-bold tracking-wider cursor-not-allowed shadow-none"
                >
                  OUT OF STOCK • DROP CURRENTLY UNAVAILABLE
                </button>
                <button
                  type="button"
                  onClick={function() {
                    const restockMsg = encodeURIComponent(
                      `Hi ${storeBrand.name}, I would like to inquire about restock availability for "${product.name}" (${chosenColor}) [${storeBrand.domain}/products/${product.slug}]. Please notify me when available!`
                    );
                    window.open(`https://wa.me/${storeBrand.whatsappPhone}?text=${restockMsg}`, "_blank");
                  }}
                  className="w-full bg-neutral-900 hover:bg-neutral-800 text-white py-3 px-4 rounded-full text-[11px] sm:text-xs uppercase font-bold tracking-wider flex items-center justify-center gap-1.5 sm:gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2"
                >
                  <MessageCircle className="w-4 h-4 fill-white shrink-0" />
                  <span className="truncate">NOTIFY ME ON WHATSAPP WHEN RESTOCKED ({storeBrand.whatsappDisplay})</span>
                </button>
              </>
            ) : (
              <>
                <AddToBagButton
                  product={product}
                  selectedSize={chosenSize}
                  selectedColor={chosenColor}
                  onAdd={addToBag}
                  variant="pdp"
                  price={sellingPrice}
                />
                <button
                  type="button"
                  onClick={function() {
                    const added = addToBag(product, chosenSize, chosenColor);
                    if (added) {
                      navigate("/checkout");
                    }
                  }}
                  className="w-full bg-[#171717] hover:bg-black active:bg-[#0d0d0d] active:scale-[0.99] text-white py-3.5 sm:py-4 px-4 rounded-full font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#171717] focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CreditCard className="w-4 h-4 text-white shrink-0" />
                  <span>BUY NOW · PROCEED TO CHECKOUT</span>
                </button>
              </>
            )}
          </div>

          {/* Social Share Squad Bar: WhatsApp, Instagram, Copy Link */}
          <div className="p-3 sm:p-3.5 bg-neutral-50 border border-neutral-200/90 rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5 text-[#E51E2B]" />
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-neutral-900">
                  Share drop with friends
                </span>
              </div>
              {onShare && (
                <button
                  type="button"
                  onClick={function() { onShare(product); }}
                  className="text-[10px] font-mono font-bold text-[#E51E2B] hover:underline uppercase cursor-pointer"
                >
                  All options →
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={function() {
                  const url = getCanonicalProductUrl(product, storeBrand?.domain);
                  const msg = formatProductShareMessage(product, storeBrand?.domain);
                  shareAnalytics.trackShareClicked({
                    productId: product.id,
                    productSlug: product.slug,
                    productName: product.name,
                    channel: 'whatsapp'
                  });
                  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                }}
                className="flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 sm:px-2 rounded-xl bg-white hover:bg-[#25D366]/10 border border-neutral-200 hover:border-[#25D366]/50 text-neutral-800 text-[10px] sm:text-xs font-bold transition-all cursor-pointer group"
                title="Share on WhatsApp"
              >
                <WhatsAppGlyph className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#25D366] group-hover:scale-110 transition-transform shrink-0" />
                <span className="truncate">WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={async function() {
                  const url = getCanonicalProductUrl(product, storeBrand?.domain);
                  shareAnalytics.trackShareClicked({
                    productId: product.id,
                    productSlug: product.slug,
                    productName: product.name,
                    channel: 'instagram'
                  });
                  await copyToClipboardSafe(url);
                  shareAnalytics.trackLinkCopied({
                    productId: product.id,
                    productSlug: product.slug,
                    productName: product.name
                  });
                  if (showNotification) {
                    showNotification({ type: 'success', message: 'Product link copied! Share via Instagram Story or DM.' });
                  }
                  if (typeof navigator !== 'undefined' && navigator.share) {
                    try {
                      await navigator.share({
                        title: product.name,
                        text: formatProductShareMessage(product, storeBrand?.domain),
                        url: url,
                      });
                      shareAnalytics.trackShareCompleted({
                        productId: product.id,
                        productSlug: product.slug,
                        productName: product.name,
                        channel: 'instagram'
                      });
                      return;
                    } catch {}
                  }
                  window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
                }}
                className="flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 sm:px-2 rounded-xl bg-white hover:bg-pink-50 border border-neutral-200 hover:border-pink-300 text-neutral-800 text-[10px] sm:text-xs font-bold transition-all cursor-pointer group"
                title="Share on Instagram"
              >
                <InstagramGlyph className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-pink-600 group-hover:scale-110 transition-transform shrink-0" />
                <span className="truncate">Instagram</span>
              </button>

              <button
                type="button"
                onClick={function() {
                  const url = getCanonicalProductUrl(product, storeBrand?.domain);
                  const msg = formatProductShareMessage(product, storeBrand?.domain);
                  shareAnalytics.trackShareClicked({
                    productId: product.id,
                    productSlug: product.slug,
                    productName: product.name,
                    channel: 'telegram'
                  });
                  window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                }}
                className="flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 sm:px-2 rounded-xl bg-white hover:bg-sky-50 border border-neutral-200 hover:border-sky-300 text-neutral-800 text-[10px] sm:text-xs font-bold transition-all cursor-pointer group"
                title="Share on Telegram"
              >
                <TelegramGlyph className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0088cc] group-hover:scale-110 transition-transform shrink-0" />
                <span className="truncate">Telegram</span>
              </button>

              <button
                type="button"
                onClick={async function() {
                  const url = getCanonicalProductUrl(product, storeBrand?.domain);
                  const success = await copyToClipboardSafe(url);
                  if (success) {
                    shareAnalytics.trackLinkCopied({
                      productId: product.id,
                      productSlug: product.slug,
                      productName: product.name
                    });
                    if (showNotification) {
                      showNotification({ type: 'success', message: 'Product link copied to clipboard!' });
                    }
                  }
                }}
                className="flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 sm:px-2 rounded-xl bg-white hover:bg-neutral-100 border border-neutral-200 hover:border-neutral-400 text-neutral-800 text-[10px] sm:text-xs font-bold transition-all cursor-pointer group"
                title="Copy Link"
              >
                <LinkGlyph className="w-3.5 h-3.5 text-neutral-700 group-hover:scale-110 transition-transform shrink-0" />
                <span className="truncate">Copy Link</span>
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-200 space-y-3 text-xs">
            <p className="text-neutral-600 leading-relaxed">{product.description}</p>
            {product.specs && product.specs.length > 0 && (
              <div className="bg-neutral-50 p-3 border border-neutral-200 space-y-1">
                <span className="font-bold uppercase text-neutral-800 block mb-1">Specifications:</span>
                {product.specs.map(function(sp, idx) {
                  return (
                    <div key={idx} className="text-neutral-600 flex items-center gap-1.5">
                      <Check className="w-3 h-3 text-[#E51E2B] shrink-0" />
                      <span>{sp}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="pt-8 sm:pt-10 border-t border-neutral-200 space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div>
            <h3 className="text-lg sm:text-xl font-black uppercase text-neutral-900">VERIFIED CUSTOMER REVIEWS</h3>
            <p className="text-xs text-neutral-500 mt-0.5">Real feedback verified directly through WhatsApp order references on {storeBrand.domain}.</p>
          </div>
          <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs font-bold text-amber-800 self-start sm:self-auto">
            <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500 fill-amber-500" />
            <span>{product.rating || 5.0} / 5.0 ({product.reviewsCount || 0} VERIFIED)</span>
          </div>
        </div>

        <div className="bg-neutral-50 border border-neutral-200 p-6 sm:p-8 text-center space-y-2">
          <Star className="w-6 h-6 sm:w-8 sm:h-8 text-neutral-300 mx-auto" />
          <h4 className="text-xs font-bold uppercase text-neutral-700">Genuine Customer Reviews</h4>
          <p className="text-xs text-neutral-500 max-w-md mx-auto">
            Reviews are submitted exclusively by verified buyers following parcel delivery.
          </p>
        </div>
      </section>

      {relatedProducts.length > 0 && (
        <section className="pt-8 sm:pt-10 border-t border-neutral-200 space-y-4 sm:space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-lg sm:text-xl font-black uppercase text-neutral-900">YOU MAY ALSO LIKE</h3>
            <button type="button" onClick={function() { navigate("/shop"); }} className="text-xs font-bold uppercase text-[#E51E2B] hover:underline">
              View All
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 xs:gap-3.5 sm:gap-6">
            {relatedProducts.map(function(rp) {
              return (
                <ProductCard 
                  key={rp.id} 
                  product={rp} 
                  navigate={navigate} 
                  addToBag={addToBag} 
                  onQuickView={function() {}} 
                  onShare={onShare}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Smart Size Finder & Fit Recommendation System */}
      <SizeFinderModal
        isOpen={isSizeFinderOpen}
        onClose={function() { setIsSizeFinderOpen(false); }}
        product={product}
        selectedColor={chosenColor}
        currentSelectedSize={chosenSize}
        initialTab={sizeFinderInitialTab}
        onSelectSize={function(size) {
          setChosenSize(size);
          if (showNotification) {
            showNotification(`Size ${size} selected based on your fit recommendation.`, 'success');
          }
        }}
      />
    </div>
  );
}

function QuickViewModal({ product, onClose, onNavigate, onAddToBag, onShare = function() {} }: any) {
  const [size, setSize] = useState("L");
  const [color, setColor] = useState((product.colors && product.colors[0] && product.colors[0].name) || "Standard");

  const colorObj = (product.colors && product.colors.find(function(c) { return c.name === color; })) || (product.colors && product.colors[0]);
  const img = (colorObj && colorObj.images && colorObj.images[0]) || (product.images && product.images[0]) || product.image;

  const sellingPrice = Number(product.price);
  const originalPrice = product.originalPrice != null && Number(product.originalPrice) > 0 ? Number(product.originalPrice) : null;
  const hasDiscount = originalPrice !== null && originalPrice > sellingPrice;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white max-w-lg w-full p-4 sm:p-6 relative shadow-2xl font-mono space-y-4 max-h-[90vh] overflow-y-auto rounded-2xl">
        <div className="flex justify-between items-start pb-2 border-b">
          <h3 className="text-xs sm:text-sm font-black uppercase text-neutral-900 truncate pr-3">{product.name}</h3>
          <div className="flex items-center gap-1.5 shrink-0">
            {onShare && (
              <button 
                type="button" 
                onClick={function() { onShare(product); }} 
                className="p-1 hover:text-[#E51E2B] text-neutral-700 transition-colors cursor-pointer rounded-md"
                title="Share Drop"
                aria-label="Share Drop"
              >
                <Share2 className="w-4 h-4" />
              </button>
            )}
            <button type="button" onClick={onClose} className="p-1 hover:text-red-600 transition-colors cursor-pointer rounded-md" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="flex flex-col sm:row gap-4">
          <div className="w-full sm:w-32 h-44 sm:h-40 bg-neutral-100 shrink-0 overflow-hidden rounded-xl">
            <img 
              src={resolveProductImageUrl(img)} 
              onError={handleImageLoadError}
              alt="" 
              className="w-full h-full object-cover object-center" 
            />
          </div>
          <div className="space-y-3 flex-1 text-xs">
            <div className="flex items-baseline space-x-2">
              <span className="font-bold text-sm sm:text-base text-neutral-900">Rs. {sellingPrice.toFixed(2)}</span>
              {hasDiscount && (
                <span className="text-[11px] sm:text-xs text-neutral-400 line-through">Rs. {originalPrice.toFixed(2)}</span>
              )}
              {product.inStock === false && (
                <span className="text-[10px] font-mono font-bold text-red-600 uppercase">OUT OF STOCK</span>
              )}
            </div>

            {product.colors && (
              <div>
                <span className="text-[10px] uppercase font-bold text-neutral-500 block">Color</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {product.colors.map(function(c) {
                    return (
                      <button 
                        key={c.name} 
                        type="button"
                        onClick={function() { setColor(c.name); }}
                        className={"w-4 h-4 rounded-full border " + (color === c.name ? "ring-2 ring-black" : "")}
                        style={{ backgroundColor: c.hex }} 
                      />
                    );
                  })}
                </div>
              </div>
            )}
            <div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] uppercase font-bold text-neutral-500 block">Size</span>
                {product.inStock === false && (
                  <span className="text-[9px] font-mono font-bold text-red-600 uppercase">Sold Out</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {AVAILABLE_GLOBAL_SIZES.map(function(s) {
                  const isAvailable = product.inStock !== false && (product.availableSizes || AVAILABLE_GLOBAL_SIZES).indexOf(s) !== -1;
                  return (
                    <button 
                      key={s} 
                      type="button"
                      disabled={!isAvailable}
                      onClick={function() { setSize(s); }}
                      className={"px-2 py-1 border text-[10px] font-bold " + (
                        !isAvailable ? "opacity-30 line-through cursor-not-allowed border-neutral-200" :
                        size === s ? "bg-[#E51E2B] text-white" : ""
                      )}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        <div className="flex gap-2 pt-2 border-t">
          <button
            type="button"
            onClick={function() { onNavigate("/products/" + product.slug); }}
            className="flex-1 py-2 border font-bold text-xs uppercase rounded-full hover:bg-neutral-50 transition-colors"
          >
            Full Details
          </button>
          {onShare && (
            <button
              type="button"
              onClick={function() { onShare(product); }}
              className="py-2 px-3 border border-neutral-300 hover:border-black font-bold text-xs uppercase rounded-full hover:bg-neutral-50 transition-colors flex items-center justify-center gap-1.5 text-neutral-800 cursor-pointer"
              title="Share Drop"
              aria-label="Share Drop"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Share</span>
            </button>
          )}
          <AddToBagButton
            product={product}
            selectedSize={size}
            selectedColor={color}
            onAdd={onAddToBag}
            variant="quickview"
          />
        </div>
      </div>
    </div>
  );
}

function MobileSearchModal({ 
  isOpen, 
  onClose, 
  productsList, 
  navigate 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  productsList: Product[]; 
  navigate: (path: string) => void; 
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(function() {
    if (isOpen) {
      setTimeout(function() {
        if (inputRef.current) inputRef.current.focus();
      }, 60);
    } else {
      setQuery("");
    }
  }, [isOpen]);

  const searchResults = useMemo(function() {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return productsList.filter(function(p) {
      const matchName = (p.name || "").toLowerCase().includes(q);
      const matchId = (p.id || "").toLowerCase().includes(q) || (p.sku || "").toLowerCase().includes(q);
      const matchCat = (p.category || "").toLowerCase().includes(q);
      const matchSub = (p.subcategory || "").toLowerCase().includes(q);
      const matchUniv = (p.universeId || "").toLowerCase().includes(q);
      const matchBadge = (p.badge || "").toLowerCase().includes(q);
      const matchDesc = (p.description || "").toLowerCase().includes(q);
      return matchName || matchId || matchCat || matchSub || matchUniv || matchBadge || matchDesc;
    });
  }, [query, productsList]);

  if (!isOpen) return null;

  const handleSelectProduct = function(p: Product) {
    onClose();
    navigate("/products/" + p.slug);
  };

  const handleSubmitSearch = function(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    onClose();
    navigate("/shop?query=" + encodeURIComponent(query.trim()));
  };

  const quickChips = ["Baahubali", "T-Shirts", "Anime", "Hoodies", "Oversized", "Cult"];

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col font-mono text-neutral-900">
      {/* Search Header */}
      <div className="p-3.5 border-b border-neutral-200 bg-white flex items-center gap-2.5">
        <button 
          type="button" 
          onClick={onClose}
          className="p-1.5 -ml-1 text-neutral-600 hover:text-black transition-colors"
          aria-label="Close search"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <form onSubmit={handleSubmitSearch} className="flex-1 relative flex items-center">
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={function(e) { setQuery(e.target.value); }}
            placeholder="Search silhouettes, sagas, GSM..."
            className="w-full pl-9 pr-8 py-2 bg-neutral-100 rounded-full text-xs font-mono focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#E51E2B] transition-all"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
          />
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          {query && (
            <button
              type="button"
              onClick={function() { setQuery(""); if (inputRef.current) inputRef.current.focus(); }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        <button
          type="button"
          onClick={onClose}
          className="text-xs font-bold uppercase text-neutral-500 hover:text-black"
        >
          Cancel
        </button>
      </div>

      {/* Quick Search Suggestion Chips */}
      <div className="px-3 py-2 bg-neutral-50 border-b border-neutral-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="text-[10px] text-neutral-400 uppercase font-bold shrink-0">Tags:</span>
        {quickChips.map(function(chip) {
          return (
            <button
              key={chip}
              type="button"
              onClick={function() { setQuery(chip); }}
              className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-white border border-neutral-200 text-neutral-700 hover:border-black shrink-0 transition-colors"
            >
              {chip}
            </button>
          );
        })}
      </div>

      {/* Results Content Area */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {query.trim() === "" ? (
          <div className="py-12 text-center text-neutral-400 space-y-2">
            <Search className="w-8 h-8 mx-auto text-neutral-300" />
            <p className="text-xs uppercase font-bold text-neutral-600">Type to search catalog</p>
            <p className="text-[11px] max-w-xs mx-auto leading-relaxed">
              Find cult cinema drops, anime sagas, fabric GSM weights, or garment identifiers.
            </p>
          </div>
        ) : searchResults.length === 0 ? (
          <div className="py-12 text-center text-neutral-400 space-y-2">
            <p className="text-xs font-bold uppercase text-neutral-700">No drops matching "{query}"</p>
            <p className="text-[11px] max-w-xs mx-auto leading-relaxed">
              Try searching for general keywords like "T-Shirt", "Baahubali", "Anime", or "Cult".
            </p>
            <button
              type="button"
              onClick={function() { onClose(); navigate("/shop"); }}
              className="mt-3 px-4 py-2 bg-neutral-900 text-white text-[11px] font-bold uppercase"
            >
              Browse Full Catalog
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-neutral-500 font-bold mb-2">
              Found {searchResults.length} {searchResults.length === 1 ? "Drop" : "Drops"}
            </div>
            {searchResults.map(function(p) {
              const thumb = (p.images && p.images[0]) || (p.colors && p.colors[0]?.images?.[0]) || (p as any).image;
              const originalPrice = p.originalPrice != null && Number(p.originalPrice) > Number(p.price) ? Number(p.originalPrice) : null;
              return (
                <div
                  key={p.id}
                  onClick={function() { handleSelectProduct(p); }}
                  className="flex items-center gap-3 p-2 bg-white border border-neutral-200 hover:border-neutral-400 active:bg-neutral-50 rounded-lg cursor-pointer transition-colors"
                >
                  <img
                    src={resolveProductImageUrl(thumb)}
                    onError={handleImageLoadError}
                    alt={p.name}
                    className="w-12 h-15 object-cover bg-neutral-100 rounded-xs shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[8px] font-bold uppercase px-1.5 py-0.2 bg-neutral-100 text-neutral-600 rounded-xs">
                        {p.category}
                      </span>
                      {p.badge && (
                        <span className="text-[8px] font-bold uppercase px-1.5 py-0.2 bg-[#E51E2B] text-white rounded-xs">
                          {p.badge}
                        </span>
                      )}
                    </div>
                    <h4 className="text-xs font-black uppercase text-neutral-900 truncate mt-0.5">
                      {p.name}
                    </h4>
                    <div className="flex items-center gap-2 mt-0.5 text-xs">
                      <span className="font-bold text-neutral-900">Rs. {Number(p.price).toFixed(2)}</span>
                      {originalPrice && (
                        <span className="text-[10px] text-neutral-400 line-through">
                          Rs. {originalPrice.toFixed(2)}
                        </span>
                      )}
                      {p.inStock === false && (
                        <span className="text-[9px] font-bold text-red-600 uppercase ml-auto">
                          Out of stock
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function StoreFooter({ 
  isHomePage, 
  storeBrand, 
  navigate, 
  onSecretClick 
}: { 
  isHomePage: boolean; 
  storeBrand: StoreBrandConfig; 
  navigate: (path: string) => void; 
  onSecretClick: () => void; 
}) {
  if (!isHomePage) {
    return (
      <footer className="bg-white border-t border-neutral-200 py-4 px-4 sm:px-6 lg:px-8 text-neutral-600 font-mono text-xs w-full">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex items-center gap-3">
            <Th3eeBrandLogo onClick={function() { navigate("/"); }} domain={storeBrand.domain} />
            <span className="hidden sm:inline text-neutral-300">|</span>
            <span 
              onClick={onSecretClick}
              className="text-[11px] text-neutral-500 hover:text-neutral-700 cursor-pointer select-none"
              title="Stealth Trigger: Triple-click to open Atelier Master Studio"
            >
              © {new Date().getFullYear()} TH3EE. ALL RIGHTS RESERVED.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-[11px]">
            <a 
              href="mailto:support@th3ee.in?subject=TH3EE%20Support%20Inquiry"
              className="text-neutral-800 hover:text-[#E51E2B] font-bold flex items-center gap-1.5 transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-[#E51E2B]" />
              <span>support@th3ee.in</span>
            </a>
            <span className="text-neutral-300">•</span>
            <button 
              type="button" 
              onClick={function() { navigate("/shop"); }}
              className="text-neutral-600 hover:text-[#E51E2B] uppercase font-semibold transition-colors"
            >
              Catalog
            </button>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="bg-white border-t border-neutral-200 pt-8 sm:pt-10 pb-6 sm:pb-8 text-neutral-600 font-mono text-xs w-full overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 pb-6 sm:pb-8 border-b border-neutral-200">
          {/* Column 1: Brand & Identity */}
          <div className="space-y-3">
            <Th3eeBrandLogo onClick={function() { navigate("/"); }} domain={storeBrand.domain} />
            <p className="text-neutral-600 text-xs max-w-sm leading-relaxed">
              Discover TH3EE streetwear — oversized graphic T-shirts and hoodies designed for everyday self-expression. Shop the latest drops at th3ee.in.
            </p>
            <div className="flex flex-col space-y-1.5 pt-1 text-xs">
              <a 
                href="mailto:support@th3ee.in?subject=TH3EE%20Storefront%20Support"
                className="text-neutral-800 hover:text-[#E51E2B] font-bold flex items-center gap-1.5 transition-colors"
              >
                <Mail className="w-4 h-4 text-[#E51E2B]" />
                <span>support@th3ee.in</span>
              </a>
              <div className="flex items-center gap-2 text-[#E51E2B] font-semibold">
                <Instagram className="w-4 h-4" />
                <a href="https://instagram.com/th3ee.verse" target="_blank" rel="noreferrer" className="hover:underline">
                  @th3ee.verse
                </a>
              </div>
            </div>
          </div>

          {/* Column 2: Collections & Studio */}
          <div className="space-y-2">
            <span className="font-bold uppercase tracking-wider text-neutral-900 block mb-2 text-[11px]">Collections & Studio</span>
            <div className="flex flex-col space-y-2 text-neutral-600 font-medium">
              <button type="button" onClick={function() { navigate("/customise"); }} className="text-left text-[#E51E2B] font-bold hover:underline transition-colors block md:hidden">Customise Apparel Studio</button>
              <button type="button" onClick={function() { navigate("/about"); }} className="text-left hover:text-[#E51E2B] transition-colors">About TH3EE Label</button>
              <button type="button" onClick={function() { navigate("/shop?universe=tfi&subcategory=Baahubali"); }} className="text-left hover:text-[#E51E2B] transition-colors">Baahubali & TFI Cult Cinema</button>
              <button type="button" onClick={function() { navigate("/shop?universe=anime"); }} className="text-left hover:text-[#E51E2B] transition-colors">Anime Shonen Saga Drops</button>
              <button type="button" onClick={function() { navigate("/shop?category=T-Shirts"); }} className="text-left hover:text-[#E51E2B] transition-colors">Heavyweight T-Shirts (180–240 GSM)</button>
              <button type="button" onClick={function() { navigate("/shop?category=Hoodies & Sweats"); }} className="text-left hover:text-[#E51E2B] transition-colors">French Terry Hoodies (300–350 GSM)</button>
              <button type="button" onClick={function() { navigate("/track"); }} className="text-left hover:text-[#E51E2B] transition-colors flex items-center gap-1 font-bold text-neutral-800 pt-1">
                <Truck className="w-3.5 h-3.5 text-[#E51E2B]" />
                <span>Track Your Order</span>
              </button>
              <button type="button" onClick={function() { navigate("/delivery-partner"); }} className="text-left hover:text-[#E51E2B] transition-colors text-[10px] text-neutral-400">
                Delivery Partner Portal
              </button>
            </div>
          </div>

          {/* Column 3: Customer Desk & WhatsApp Hotline */}
          <div className="space-y-3">
            <span className="font-bold uppercase tracking-wider text-neutral-900 block text-[11px]">Customer Desk</span>
            <p className="text-neutral-600 text-xs leading-relaxed">
              Need sizing guidance or order status assistance? Connect directly with our atelier on WhatsApp or email our support desk.
            </p>
            <div className="space-y-2 pt-1">
              <button 
                type="button"
                onClick={function() { window.open("https://wa.me/" + storeBrand.whatsappPhone + "?text=Hi%20TH3EE%20Support", "_blank"); }}
                className="w-full bg-[#25D366] hover:bg-[#1EBE5D] text-white py-2.5 font-bold uppercase flex items-center justify-center gap-2 transition-colors text-xs tracking-wider rounded-xs"
              >
                <MessageCircle className="w-4 h-4 fill-white shrink-0" />
                <span className="truncate">WhatsApp: {storeBrand.whatsappDisplay}</span>
              </button>
              <a
                href="mailto:support@th3ee.in?subject=TH3EE%20Order%20Support"
                className="w-full bg-neutral-900 hover:bg-[#E51E2B] text-white py-2 font-bold uppercase flex items-center justify-center gap-2 transition-colors text-xs tracking-wider rounded-xs"
              >
                <Mail className="w-4 h-4 text-white shrink-0" />
                <span>Email: support@th3ee.in</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-5 sm:pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 sm:gap-4 text-[11px]">
          <div 
            onClick={onSecretClick}
            className="font-medium text-neutral-500 text-center sm:text-left select-none cursor-pointer hover:text-neutral-700 transition-colors"
          >
            © {new Date().getFullYear()} TH3EE ({storeBrand.domain}). ALL RIGHTS RESERVED.
          </div>
          <div className="flex flex-wrap items-center justify-center space-x-2 sm:space-x-4 font-semibold text-[9px] sm:text-[10px] tracking-wider uppercase text-neutral-400">
            <span className="hover:text-black cursor-pointer">TERMS OF SERVICE</span>
            <span>•</span>
            <span className="hover:text-black cursor-pointer">PRIVACY POLICY</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function ShoppingBagDrawer({ 
  cart, 
  currentUser,
  onClose, 
  onAdjustQty, 
  onRemoveItem,
  onClearBag,
  navigate,
  showNotification,
  cartSubtotal, 
  deliveryCharge, 
  estimatedCartTotal, 
  hasFreeShipping,
  freeShippingLimit,
  whatsappPhone,
  domain,
  deliverySettings
}: any) {
  const [deliveryInfo, setDeliveryInfo] = useState<DeliveryInfo>(function() {
    try {
      const saved = localStorage.getItem("th3ee_customer_address");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return { 
      fullName: "", 
      phone: "", 
      houseNo: "", 
      street: "", 
      area: "", 
      city: "", 
      state: "", 
      pincode: "", 
      landmark: "" 
    };
  });

  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [isPayingOnline, setIsPayingOnline] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    amount: number;
    paymentId?: string;
    channel: 'online' | 'whatsapp';
  } | null>(null);

  // Pre-fill delivery details from authenticated customer's profile / saved addresses
  useEffect(function() {
    if (currentUser) {
      customerService.getSavedAddresses(currentUser).then(function(addrs) {
        if (Array.isArray(addrs) && addrs.length > 0) {
          setSavedAddresses(addrs);
          const def = addrs.find(function(a: any) { return a.isDefault; }) || addrs[0];
          if (def) {
            setSelectedAddressId(def.id);
            setDeliveryInfo({
              fullName: def.fullName || currentUser.name || '',
              phone: def.phone || currentUser.phone || '',
              houseNo: def.houseNo || '',
              street: def.street || '',
              area: def.area || '',
              landmark: def.landmark || '',
              city: def.city || '',
              state: def.state || '',
              pincode: def.pincode || '',
              address: `${def.houseNo ? def.houseNo + ', ' : ''}${def.street || ''}`
            });
            return;
          }
        }
      }).catch(function() {});

      setDeliveryInfo(function(prev) {
        return Object.assign({}, prev, {
          fullName: prev.fullName || currentUser.name || '',
          phone: prev.phone || currentUser.phone || ''
        });
      });
    } else {
      setSavedAddresses([]);
      setSelectedAddressId('');
    }
  }, [currentUser]);

  const handleSelectSavedAddress = function(addrId: string) {
    setSelectedAddressId(addrId);
    if (addrId === 'new') {
      setDeliveryInfo({
        fullName: currentUser?.name || '',
        phone: currentUser?.phone || '',
        houseNo: '',
        street: '',
        area: '',
        landmark: '',
        city: '',
        state: '',
        pincode: '',
        address: ''
      });
      return;
    }
    const found = savedAddresses.find(function(a: any) { return a.id === addrId; });
    if (found) {
      setDeliveryInfo({
        fullName: found.fullName || currentUser?.name || '',
        phone: found.phone || currentUser?.phone || '',
        houseNo: found.houseNo || '',
        street: found.street || '',
        area: found.area || '',
        landmark: found.landmark || '',
        city: found.city || '',
        state: found.state || '',
        pincode: found.pincode || '',
        address: `${found.houseNo ? found.houseNo + ', ' : ''}${found.street || ''}`
      });
      setAddressErrors({});
    }
  };

  const [addressErrors, setAddressErrors] = useState<Record<string, string>>({});
  const [showAddressForm, setShowAddressForm] = useState(true);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMessage, setCouponMessage] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [isCouponOpen, setIsCouponOpen] = useState(false);
  const [drawerPinState, setDrawerPinState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [drawerPinInfo, setDrawerPinInfo] = useState<any>(null);
  const [drawerPinError, setDrawerPinError] = useState('');
  const [drawerResolvedFee, setDrawerResolvedFee] = useState<number | null>(hasFreeShipping ? 0 : null);
  const drawerPinReqRef = useRef<number>(0);
  const drawerPinTimerRef = useRef<any>(null);

  const runDrawerPinLookup = useCallback(async function(pin: string) {
    const clean = (pin || '').replace(/\D/g, '');
    const reqId = ++drawerPinReqRef.current;
    if (clean.length !== 6 || clean.startsWith('0')) {
      setDrawerPinState('idle');
      setDrawerPinInfo(null);
      setDrawerPinError('');
      setDrawerResolvedFee(hasFreeShipping ? 0 : null);
      return;
    }
    setDrawerPinState('loading');
    setDrawerPinError('');
    try {
      const res = await pincodeService.lookupPincode(clean);
      if (reqId !== drawerPinReqRef.current) return;
      if (!res.success || !res.data || res.data.distanceKm === null) {
        setDrawerPinState('error');
        setDrawerPinError(res.error || 'Unable to calculate delivery distance for this PIN.');
        setDrawerPinInfo(null);
        setDrawerResolvedFee(hasFreeShipping ? 0 : null);
        return;
      }
      setDrawerPinInfo(res.data);
      setDrawerPinState('success');
      if (hasFreeShipping) {
        setDrawerResolvedFee(0);
      } else {
        const calc = deliveryService.calculateFee(cartSubtotal, deliverySettings || DEFAULT_DELIVERY_SETTINGS, res.data.distanceKm);
        setDrawerResolvedFee(calc.fee);
      }
    } catch {
      if (reqId !== drawerPinReqRef.current) return;
      setDrawerPinState('error');
      setDrawerPinError('PIN code lookup failed.');
      setDrawerPinInfo(null);
      setDrawerResolvedFee(hasFreeShipping ? 0 : null);
    }
  }, [cartSubtotal, deliverySettings, hasFreeShipping]);

  useEffect(function() {
    if (hasFreeShipping) {
      setDrawerResolvedFee(0);
    } else if (drawerPinInfo?.distanceKm !== undefined && drawerPinInfo?.distanceKm !== null) {
      const calc = deliveryService.calculateFee(cartSubtotal, deliverySettings || DEFAULT_DELIVERY_SETTINGS, drawerPinInfo.distanceKm);
      setDrawerResolvedFee(calc.fee);
    } else {
      setDrawerResolvedFee(null);
    }
  }, [cartSubtotal, hasFreeShipping, drawerPinInfo, deliverySettings]);

  useEffect(function() {
    const clean = (deliveryInfo.pincode || '').replace(/\D/g, '');
    if (clean.length === 6) {
      runDrawerPinLookup(clean);
    }
  }, [deliveryInfo.pincode]);

  const handleApplyCoupon = async function() {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    setCouponMessage("");
    const result = await couponsService.validateCoupon(
      couponCode, 
      cartSubtotal, 
      currentUser?.id || null, 
      currentUser?.email || null
    );
    setCouponLoading(false);
    if (result.valid) {
      setAppliedCoupon(result.coupon || { code: couponCode.trim().toUpperCase() });
      setCouponDiscount(result.discount);
      setCouponMessage(result.message);
    } else {
      setAppliedCoupon(null);
      setCouponDiscount(0);
      setCouponMessage(result.message || "Invalid coupon code");
    }
  };

  const handleRemoveCoupon = function() {
    setAppliedCoupon(null);
    setCouponDiscount(0);
    setCouponCode("");
    setCouponMessage("");
  };

  const handleAddressChange = function(field: string, val: string) {
    const updated = Object.assign({}, deliveryInfo, { [field]: val });
    setDeliveryInfo(updated);
    if (addressErrors[field]) {
      const nextErr = Object.assign({}, addressErrors);
      delete nextErr[field];
      setAddressErrors(nextErr);
    }
    try { localStorage.setItem("th3ee_customer_address", JSON.stringify(updated)); } catch (e) {}
  };

  const limit = freeShippingLimit || INITIAL_FREE_SHIPPING_LIMIT;
  const effectiveDrawerDeliveryCharge = hasFreeShipping ? 0 : drawerResolvedFee;
  const finalCartTotal = Math.max(0, cartSubtotal - couponDiscount + (effectiveDrawerDeliveryCharge ?? 0));

  // Address compulsory validation
  const validateDeliveryAddress = function(): boolean {
    const errs: Record<string, string> = {};
    if (!deliveryInfo.fullName || !deliveryInfo.fullName.trim()) {
      errs.fullName = "Full name is required";
    }
    const cleanPhone = (deliveryInfo.phone || "").replace(/\D/g, "");
    const phoneToTest = cleanPhone.length > 10 && cleanPhone.startsWith("91") ? cleanPhone.slice(2) : cleanPhone;
    if (!deliveryInfo.phone || !deliveryInfo.phone.trim()) {
      errs.phone = "Mobile number is required";
    } else if (!/^[6-9]\d{9}$/.test(phoneToTest)) {
      errs.phone = "Enter a valid 10-digit Indian mobile number (e.g. 9876543210)";
    }

    if (!deliveryInfo.houseNo || !deliveryInfo.houseNo.trim()) {
      errs.houseNo = "House / Flat No. & Street is required";
    }
    if (!deliveryInfo.area || !deliveryInfo.area.trim()) {
      errs.area = "Area / Locality is required";
    }
    if (!deliveryInfo.city || !deliveryInfo.city.trim()) {
      errs.city = "City / Town is required";
    }
    if (!deliveryInfo.state || !deliveryInfo.state.trim()) {
      errs.state = "State is required";
    }
    const cleanPin = (deliveryInfo.pincode || "").replace(/\D/g, "");
    if (!deliveryInfo.pincode || !deliveryInfo.pincode.trim()) {
      errs.pincode = "6-digit PIN code is required";
    } else if (!/^\d{6}$/.test(cleanPin)) {
      errs.pincode = "PIN code must be exactly 6 digits";
    }

    setAddressErrors(errs);
    const keys = Object.keys(errs);
    if (keys.length > 0) {
      setShowAddressForm(true);
      setTimeout(function() {
        const firstEl = document.getElementById("field-" + keys[0]);
        if (firstEl) {
          firstEl.focus();
          firstEl.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 50);
      return false;
    }
    return true;
  };

  const handleProceedWhatsApp = async function() {
    if (cart.length === 0 || isPlacingOrder || isPayingOnline) return;
    
    // Address is strictly compulsory
    if (!validateDeliveryAddress()) {
      return;
    }
    if (drawerPinState === 'loading') {
      setOrderError('Please wait while we verify your PIN code...');
      return;
    }
    if (!hasFreeShipping && (effectiveDrawerDeliveryCharge === null || drawerPinState === 'error')) {
      setOrderError(drawerPinError || 'Please enter a valid 6-digit PIN code to calculate delivery charges.');
      return;
    }

    setIsPlacingOrder(true);
    setOrderError(null);

    // Validate customer record prior to order creation for authenticated customers
    let resolvedCustomerId: string | null = null;
    if (currentUser) {
      try {
        resolvedCustomerId = await customerService.ensureCustomerRecord(currentUser, {
          name: deliveryInfo.fullName || currentUser.name,
          phone: deliveryInfo.phone || currentUser.phone
        });
        if (!resolvedCustomerId) {
          throw new Error('Unable to resolve verified customer profile. Please refresh and try again.');
        }
      } catch (custErr: any) {
        console.error('Customer profile validation error:', custErr);
        setOrderError(custErr?.message || 'Customer account verification failed. Please try again.');
        setIsPlacingOrder(false);
        return;
      }
    }

    const uniqueOrderNumber = "TH3EE-WA-" + Date.now().toString(36).toUpperCase() + "-" + Math.floor(1000 + Math.random() * 9000);

    const itemsSummary = cart.map(function(it: any) {
      return `${it.name} (${it.selectedColor}/${it.selectedSize}) x${it.quantity}`;
    }).join(', ');

    try {
      await ordersService.createOrder({
        orderNumber: uniqueOrderNumber,
        customerId: resolvedCustomerId || currentUser?.id, // customerId: currentUser?.id
        customerEmail: currentUser?.email,
        customerName: deliveryInfo.fullName || currentUser?.name || 'WhatsApp Customer',
        phone: deliveryInfo.phone || currentUser?.phone || 'Pending',
        shippingAddress: deliveryInfo,
        itemsSummary: itemsSummary,
        subtotal: cartSubtotal,
        discountAmount: couponDiscount,
        couponCode: appliedCoupon ? appliedCoupon.code : undefined,
        shippingAmount: effectiveDrawerDeliveryCharge ?? 0,
        totalAmount: finalCartTotal,
        paymentStatus: 'pending',
        items: cart.map(function(it: any) {
          return {
            productId: it.id,
            productName: it.name,
            variantTitle: `${it.selectedColor} / ${it.selectedSize}`,
            unitPrice: it.price,
            quantity: it.quantity
          };
        })
      });

      // Clear shopping bag ONLY AFTER order has been successfully saved by backend
      if (onClearBag) {
        onClearBag();
      }

      if (showNotification) {
        showNotification({
          type: "success",
          message: `Order #${uniqueOrderNumber} registered! Opening WhatsApp...`
        });
      }

      const url = buildWhatsAppCartOrderUrl(
        cart,
        cartSubtotal,
        couponDiscount,
        appliedCoupon ? appliedCoupon.code : "",
        effectiveDrawerDeliveryCharge ?? 0,
        finalCartTotal,
        deliveryInfo,
        whatsappPhone,
        domain,
        uniqueOrderNumber
      );
      window.open(url, "_blank");

      setConfirmedOrder({
        orderNumber: uniqueOrderNumber,
        amount: finalCartTotal,
        channel: 'whatsapp'
      });
    } catch (e: any) {
      console.error('WhatsApp checkout error:', e);
      setOrderError(e?.message || "Failed to register order. Your shopping bag has been kept intact. Please check your connection and retry.");
      if (showNotification) {
        showNotification({
          type: "error",
          message: e?.message || "Failed to create order. Bag retained."
        });
      }
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const handleProceedRazorpay = async function() {
    if (cart.length === 0 || isPlacingOrder || isPayingOnline) return;

    if (!validateDeliveryAddress()) {
      return;
    }
    if (drawerPinState === 'loading') {
      setOrderError('Please wait while we verify your PIN code...');
      return;
    }
    if (!hasFreeShipping && (effectiveDrawerDeliveryCharge === null || drawerPinState === 'error')) {
      setOrderError(drawerPinError || 'Please enter a valid 6-digit PIN code to calculate delivery charges.');
      return;
    }

    setIsPayingOnline(true);
    setIsPlacingOrder(true);
    setOrderError(null);

    // Validate customer record prior to order creation for authenticated customers
    let resolvedCustomerId: string | null = null;
    if (currentUser) {
      try {
        resolvedCustomerId = await customerService.ensureCustomerRecord(currentUser, {
          name: deliveryInfo.fullName || currentUser.name,
          phone: deliveryInfo.phone || currentUser.phone
        });
        if (!resolvedCustomerId) {
          throw new Error('Unable to resolve verified customer profile. Please refresh and try again.');
        }
      } catch (custErr: any) {
        console.error('Customer profile validation error:', custErr);
        setOrderError(custErr?.message || 'Customer account verification failed. Please try again.');
        setIsPlacingOrder(false);
        setIsPayingOnline(false);
        return;
      }
    }

    try {
      const paymentOrder = await razorpayService.createPaymentOrder({
        customerId: resolvedCustomerId || currentUser?.id,
        customerEmail: currentUser?.email,
        customerName: deliveryInfo.fullName || currentUser?.name || 'Customer',
        customerPhone: deliveryInfo.phone || currentUser?.phone || '',
        deliveryInfo: deliveryInfo,
        cart: cart,
        subtotal: cartSubtotal,
        discountAmount: couponDiscount,
        shippingAmount: effectiveDrawerDeliveryCharge ?? 0,
        totalAmount: finalCartTotal,
        couponCode: appliedCoupon?.code,
        deliveryDistanceKm: drawerPinInfo?.distanceKm ?? null,
        deliveryPincodeInfo: drawerPinInfo ? {
          district: drawerPinInfo.district,
          state: drawerPinInfo.state,
          distanceKm: drawerPinInfo.distanceKm
        } : null
      } as any);

      if (!paymentOrder.success || !paymentOrder.orderId) {
        throw new Error(paymentOrder.error || 'Unable to initialize online checkout.');
      }

      await razorpayService.launchCheckout(
        {
          orderId: paymentOrder.orderId,
          orderNumber: paymentOrder.orderNumber,
          razorpayOrderId: paymentOrder.razorpayOrderId,
          amount: paymentOrder.amount,
          currency: paymentOrder.currency,
          keyId: paymentOrder.keyId,
          customerName: deliveryInfo.fullName || currentUser?.name || '',
          customerEmail: currentUser?.email || '',
          customerPhone: deliveryInfo.phone || currentUser?.phone || ''
        },
        {
          onSuccess: async function(paymentResult) {
            try {
              const verifyRes = await razorpayService.verifyPayment({
                orderId: paymentOrder.orderId,
                orderNumber: paymentOrder.orderNumber,
                razorpayOrderId: paymentResult.razorpay_order_id,
                razorpayPaymentId: paymentResult.razorpay_payment_id,
                razorpaySignature: paymentResult.razorpay_signature,
                amount: finalCartTotal
              });

              if (verifyRes.verified) {
                if (onClearBag) {
                  onClearBag();
                }
                setConfirmedOrder({
                  orderNumber: paymentOrder.orderNumber,
                  amount: finalCartTotal,
                  paymentId: paymentResult.razorpay_payment_id,
                  channel: 'online'
                });
                if (showNotification) {
                  showNotification({
                    type: "success",
                    message: `Payment verified! Order #${paymentOrder.orderNumber} confirmed.`
                  });
                }
              } else {
                setOrderError('Payment verification could not be confirmed. Please contact support.');
              }
            } catch (vErr: any) {
              setOrderError(vErr?.message || 'Payment signature verification failed.');
            } finally {
              setIsPayingOnline(false);
              setIsPlacingOrder(false);
            }
          },
          onDismiss: function() {
            setIsPayingOnline(false);
            setIsPlacingOrder(false);
            if (showNotification) {
              showNotification({
                type: "info",
                message: "Payment cancelled. Your bag items remain saved."
              });
            }
          },
          onError: function(err: any) {
            setIsPayingOnline(false);
            setIsPlacingOrder(false);
            setOrderError(err?.message || "Payment processing failed. Your shopping bag has been kept intact.");
            if (showNotification) {
              showNotification({
                type: "error",
                message: err?.message || "Payment failed. Bag retained."
              });
            }
          }
        }
      );
    } catch (err: any) {
      setIsPayingOnline(false);
      setIsPlacingOrder(false);
      setOrderError(err?.message || "Failed to initialize payment gateway. Bag retained.");
      if (showNotification) {
        showNotification({
          type: "error",
          message: err?.message || "Checkout error. Bag retained."
        });
      }
    }
  };

  // Order Confirmed Screen (Ticket Silhouette Receipt)
  if (confirmedOrder) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-xs font-mono p-4 flex items-center justify-center">
        <div className="relative w-full max-w-lg my-auto">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-2 right-2 z-20 w-8 h-8 rounded-full bg-neutral-900 text-white flex items-center justify-center hover:bg-[#E51E2B] transition-colors cursor-pointer shadow-lg no-print"
            title="Close Receipt"
          >
            <X className="w-4 h-4" />
          </button>
          <PaymentConfirmationReceipt
            order={{
              orderNumber: confirmedOrder.orderNumber,
              amount: confirmedOrder.amount,
              paymentId: confirmedOrder.paymentId,
              paymentMethod: 'Razorpay Verified (UPI/Card/NetBanking)',
              paymentStatus: 'paid',
              createdAt: new Date().toISOString(),
              deliveryEstimate: 'Estimated Dispatch: 24–48 Hours via BlueDart Air Express'
            }}
            onTrackOrder={(orderNum) => {
              onClose();
              if (navigate) navigate(`/orders/${orderNum}/track`);
            }}
            onViewOrders={() => {
              onClose();
              if (navigate) navigate('/account');
            }}
            onContinueShopping={onClose}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-mono">
      <motion.div 
        onClick={onClose} 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs" 
      />
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-3 sm:pl-10">
        <motion.div 
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 28, stiffness: 300 }}
          className="w-screen max-w-md bg-white flex flex-col justify-between shadow-2xl p-4 sm:p-6"
        >
          <div className="flex-1 overflow-y-auto pr-1">
            <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-neutral-200">
              <h3 className="text-xs font-bold uppercase tracking-wider">TH3EE BAG ({cart.reduce(function(acc: number, i: any) { return acc + (Number(i.quantity) || 1); }, 0)})</h3>
              <button type="button" onClick={onClose} className="p-1 hover:text-red-600 transition-colors"><X className="w-5 h-5" /></button>
            </div>

            <div className="py-2.5 sm:py-3 border-b border-neutral-100 text-xs">
              <span className="text-neutral-600 text-[10px] sm:text-[11px] block">
                {hasFreeShipping ? "FREE EXPRESS SHIPPING UNLOCKED" : "Add Rs. " + (limit - cartSubtotal) + " more for Free Shipping"}
              </span>
              <div className="w-full bg-neutral-200 h-1.5 mt-2 overflow-hidden">
                <div 
                  className="bg-[#E51E2B] h-full transition-all duration-300"
                  style={{ width: Math.min(100, (cartSubtotal / limit) * 100) + "%" }} 
                />
              </div>
            </div>

            <div className="py-3 sm:py-4 space-y-3">
              <AnimatePresence initial={false}>
                {cart.length === 0 ? (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="text-center py-12 px-4 space-y-3"
                  >
                    <div className="w-14 h-14 mx-auto rounded-full bg-neutral-100 flex items-center justify-center text-neutral-400">
                      <ShoppingBag className="w-6 h-6" />
                    </div>
                    <div className="text-neutral-800 font-bold uppercase text-xs tracking-wider">Your bag is empty</div>
                    <p className="text-neutral-400 text-[11px] max-w-xs mx-auto leading-relaxed">
                      Discover heavyweight cult streetwear drops and add silhouettes to your bag.
                    </p>
                  </motion.div>
                ) : (
                  cart.map(function(item: any) {
                    const itemThumb = item.thumbnail || (item.images && item.images[0]) || (item.colors && item.colors[0]?.images?.[0]);
                    return (
                      <motion.div
                        layout
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -20, height: 0, marginBottom: 0, paddingBottom: 0 }}
                        transition={{ duration: 0.22 }}
                        key={item.id + "-" + item.selectedSize + "-" + item.selectedColor}
                        className="flex space-x-2.5 sm:space-x-3 items-center pb-2.5 border-b border-neutral-100"
                      >
                        <img 
                          src={resolveProductImageUrl(itemThumb)} 
                          onError={handleImageLoadError}
                          alt={item.name} 
                          className="w-12 h-14 sm:w-14 sm:h-16 object-cover object-center bg-neutral-100 border border-neutral-200 shrink-0 rounded-xs" 
                        />
                        <div className="flex-1 min-w-0 text-xs">
                          <div className="flex items-start justify-between gap-1">
                            <h4 className="font-bold uppercase truncate">{item.name}</h4>
                            <button
                              type="button"
                              onClick={function() {
                                if (onRemoveItem) {
                                  onRemoveItem(item.id, item.selectedSize, item.selectedColor);
                                } else {
                                  onAdjustQty(item.id, item.selectedSize, item.selectedColor, -item.quantity);
                                }
                              }}
                              className="text-neutral-300 hover:text-red-600 p-0.5 transition-colors shrink-0"
                              title="Remove item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="text-neutral-500 text-[10px] truncate">SIZE: {item.selectedSize} • {item.selectedColor}</div>
                          <div className="flex justify-between items-center mt-1.5">
                            <div className="flex items-center border border-neutral-300 rounded-sm overflow-hidden">
                              <button 
                                type="button" 
                                onClick={function() { onAdjustQty(item.id, item.selectedSize, item.selectedColor, -1); }} 
                                className="px-2 py-0.5 text-xs hover:bg-neutral-100 active:bg-neutral-200 transition-colors"
                              >-</button>
                              <span className="px-2 py-0.5 font-bold text-xs bg-neutral-50">{item.quantity}</span>
                              <button 
                                type="button" 
                                onClick={function() { onAdjustQty(item.id, item.selectedSize, item.selectedColor, 1); }} 
                                className="px-2 py-0.5 text-xs hover:bg-neutral-100 active:bg-neutral-200 transition-colors"
                              >+</button>
                            </div>
                            <div className="flex flex-col items-end">
                              <span className="font-bold text-xs">Rs. {Number(item.price * item.quantity).toFixed(2)}</span>
                              {item.originalPrice && item.originalPrice > item.price && (
                                <span className="text-[9px] text-neutral-400 line-through">
                                  Rs. {Number(item.originalPrice * item.quantity).toFixed(2)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </AnimatePresence>
            </div>

            {/* Compulsory Delivery Address Section */}
            {cart.length > 0 && (
              <div className="pt-2 pb-3 border-t border-neutral-200">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#E51E2B]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-900">
                      Delivery Address <span className="text-[#E51E2B]">*</span>
                    </span>
                  </div>
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-xs">
                    Compulsory
                  </span>
                </div>

                {/* Saved Address Selector */}
                {savedAddresses.length > 0 && (
                  <div className="mb-2.5">
                    <label className="text-[10px] uppercase font-bold text-neutral-600 block mb-1">
                      Saved Addresses
                    </label>
                    <select
                      value={selectedAddressId}
                      onChange={function(e) { handleSelectSavedAddress(e.target.value); }}
                      className="w-full p-2 border border-neutral-300 bg-neutral-50 text-xs rounded-xs font-mono"
                    >
                      {savedAddresses.map(function(addr: any) {
                        return (
                          <option key={addr.id} value={addr.id}>
                            {addr.label || 'Address'}: {addr.houseNo}, {addr.city} ({addr.pincode}){addr.isDefault ? ' [DEFAULT]' : ''}
                          </option>
                        );
                      })}
                      <option value="new">+ Enter a different delivery address</option>
                    </select>
                  </div>
                )}

                <div className="space-y-2 text-xs">
                  <div>
                    <input 
                      id="field-fullName"
                      type="text" 
                      placeholder="Full Name *" 
                      value={deliveryInfo.fullName || ""} 
                      onChange={function(e) { handleAddressChange("fullName", e.target.value); }} 
                      className={"w-full p-2 border bg-neutral-50 text-xs rounded-xs " + (addressErrors.fullName ? "border-red-500 bg-red-50/30" : "border-neutral-300")}
                    />
                    {addressErrors.fullName && (
                      <span className="text-[10px] text-red-600 font-bold block mt-0.5">{addressErrors.fullName}</span>
                    )}
                  </div>

                  <div>
                    <label htmlFor="field-phone" className="text-[10px] uppercase font-bold text-neutral-500 block mb-1">
                      Mobile Number *
                    </label>
                    <input 
                      id="field-phone"
                      type="tel" 
                      inputMode="numeric"
                      value={deliveryInfo.phone || ""} 
                      onChange={function(e) { handleAddressChange("phone", e.target.value); }} 
                      className={"w-full p-2 border bg-neutral-50 text-xs rounded-xs " + (addressErrors.phone ? "border-red-500 bg-red-50/30" : "border-neutral-300")}
                    />
                    {addressErrors.phone && (
                      <span className="text-[10px] text-red-600 font-bold block mt-0.5">{addressErrors.phone}</span>
                    )}
                  </div>

                  <div>
                    <input 
                      id="field-houseNo"
                      type="text" 
                      placeholder="House / Flat / Building No. & Street *" 
                      value={deliveryInfo.houseNo || ""} 
                      onChange={function(e) { handleAddressChange("houseNo", e.target.value); }} 
                      className={"w-full p-2 border bg-neutral-50 text-xs rounded-xs " + (addressErrors.houseNo ? "border-red-500 bg-red-50/30" : "border-neutral-300")}
                    />
                    {addressErrors.houseNo && (
                      <span className="text-[10px] text-red-600 font-bold block mt-0.5">{addressErrors.houseNo}</span>
                    )}
                  </div>

                  <div>
                    <input 
                      id="field-area"
                      type="text" 
                      placeholder="Area / Locality / Sector *" 
                      value={deliveryInfo.area || ""} 
                      onChange={function(e) { handleAddressChange("area", e.target.value); }} 
                      className={"w-full p-2 border bg-neutral-50 text-xs rounded-xs " + (addressErrors.area ? "border-red-500 bg-red-50/30" : "border-neutral-300")}
                    />
                    {addressErrors.area && (
                      <span className="text-[10px] text-red-600 font-bold block mt-0.5">{addressErrors.area}</span>
                    )}
                  </div>

                  <div>
                    <input 
                      id="field-landmark"
                      type="text" 
                      placeholder="Landmark (Optional)" 
                      value={deliveryInfo.landmark || ""} 
                      onChange={function(e) { handleAddressChange("landmark", e.target.value); }} 
                      className="w-full p-2 border border-neutral-300 bg-neutral-50 text-xs rounded-xs"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                    <div>
                      <input 
                        id="field-city"
                        type="text" 
                        placeholder="City *" 
                        value={deliveryInfo.city || ""} 
                        onChange={function(e) { handleAddressChange("city", e.target.value); }} 
                        className={"w-full p-1.5 sm:p-2 border bg-neutral-50 text-xs rounded-xs " + (addressErrors.city ? "border-red-500 bg-red-50/30" : "border-neutral-300")}
                      />
                      {addressErrors.city && (
                        <span className="text-[9px] text-red-600 font-bold block mt-0.5">{addressErrors.city}</span>
                      )}
                    </div>
                    <div>
                      <input 
                        id="field-state"
                        type="text" 
                        placeholder="State *" 
                        value={deliveryInfo.state || ""} 
                        onChange={function(e) { handleAddressChange("state", e.target.value); }} 
                        className={"w-full p-1.5 sm:p-2 border bg-neutral-50 text-xs rounded-xs " + (addressErrors.state ? "border-red-500 bg-red-50/30" : "border-neutral-300")}
                      />
                      {addressErrors.state && (
                        <span className="text-[9px] text-red-600 font-bold block mt-0.5">{addressErrors.state}</span>
                      )}
                    </div>
                    <div>
                      <input 
                        id="field-pincode"
                        type="text" 
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="PIN (6 Digits) *" 
                        value={deliveryInfo.pincode || ""} 
                        onChange={function(e) { handleAddressChange("pincode", e.target.value); }} 
                        className={"w-full p-1.5 sm:p-2 border bg-neutral-50 text-xs rounded-xs " + (addressErrors.pincode ? "border-red-500 bg-red-50/30" : "border-neutral-300")}
                      />
                      {addressErrors.pincode && (
                        <span className="text-[9px] text-red-600 font-bold block mt-0.5">{addressErrors.pincode}</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {cart.length > 0 && (
              <div className="pt-2 pb-2">
                <button
                  type="button"
                  onClick={function() { setIsCouponOpen(!isCouponOpen); }}
                  className="text-xs font-bold text-neutral-800 uppercase flex items-center justify-between w-full py-2 border-b border-neutral-200"
                >
                  <span className="truncate flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#E51E2B]" />
                    {appliedCoupon ? "Coupon: " + appliedCoupon.code + " (-Rs. " + couponDiscount + ")" : (isCouponOpen ? "▼ Hide Promo Code" : "► Apply Coupon / Promo Code")}
                  </span>
                  <span className="text-[10px] text-neutral-400 font-mono shrink-0">
                    {appliedCoupon ? "Applied" : "Add Code"}
                  </span>
                </button>

                {isCouponOpen && (
                  <div className="mt-2 space-y-1.5">
                    {appliedCoupon ? (
                      <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 p-2 text-xs">
                        <span className="font-bold text-emerald-800">
                          {appliedCoupon.code} (-Rs. {couponDiscount})
                        </span>
                        <button
                          type="button"
                          onClick={handleRemoveCoupon}
                          className="text-[10px] font-bold text-red-600 uppercase hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="ENTER COUPON CODE"
                          value={couponCode}
                          onChange={function(e) { setCouponCode(e.target.value.toUpperCase()); setCouponMessage(""); }}
                          className="flex-1 p-2 border border-neutral-300 bg-neutral-50 text-xs font-bold uppercase tracking-wider"
                        />
                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          disabled={couponLoading || !couponCode.trim()}
                          className="px-3 py-2 bg-neutral-900 hover:bg-[#E51E2B] disabled:bg-neutral-300 text-white text-xs font-bold uppercase transition-colors"
                        >
                          {couponLoading ? "..." : "Apply"}
                        </button>
                      </div>
                    )}
                    {couponMessage && (
                      <div className={"text-[10px] font-bold " + (appliedCoupon ? "text-emerald-700" : "text-red-600")}>
                        {couponMessage}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-neutral-200 pt-3 sm:pt-4 space-y-2.5 sm:space-y-3">
            <div className="flex justify-between text-xs">
              <span>Subtotal</span>
              <span>Rs. {cartSubtotal.toFixed(2)}</span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between text-xs text-emerald-600 font-bold">
                <span>Discount ({appliedCoupon?.code})</span>
                <span>-Rs. {couponDiscount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs">
              <span>Delivery Fee</span>
              <span>
                {hasFreeShipping
                  ? "FREE DELIVERY"
                  : drawerPinState === 'loading'
                  ? "Calculating..."
                  : drawerPinState === 'error'
                  ? "Unavailable"
                  : effectiveDrawerDeliveryCharge !== null
                  ? "Rs. " + effectiveDrawerDeliveryCharge.toFixed(2)
                  : "Enter PIN"}
              </span>
            </div>
            <div className="flex justify-between font-bold text-sm text-[#E51E2B]">
              <span>Total</span>
              <span>Rs. {finalCartTotal.toFixed(2)}</span>
            </div>

            {orderError && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xs flex items-start gap-1.5 leading-snug">
                <span className="font-bold text-red-800 shrink-0">Note:</span>
                <span className="flex-1">{orderError}</span>
              </div>
            )}

            {/* Online Payment (Razorpay: UPI, Cards, NetBanking, PhonePe) */}
            <button
              type="button"
              onClick={handleProceedRazorpay}
              disabled={cart.length === 0 || isPlacingOrder}
              className="w-full py-3.5 px-4 bg-[#E51E2B] hover:bg-black disabled:bg-neutral-300 text-white text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 shadow-xs"
            >
              {isPayingOnline ? (
                <>
                  <Loader2 className="w-4 h-4 text-white" />
                  <span>Connecting to Razorpay...</span>
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4 text-white" />
                  <span>Pay Online (UPI / Cards / PhonePe)</span>
                </>
              )}
            </button>

            {/* WhatsApp Alternative (Order registered in DB, payment on WhatsApp) */}
            <button
              type="button"
              onClick={handleProceedWhatsApp}
              disabled={cart.length === 0 || isPlacingOrder}
              className="w-full py-2.5 px-4 border border-neutral-900 bg-white hover:bg-neutral-50 disabled:border-neutral-300 disabled:text-neutral-400 text-neutral-900 text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
            >
              {isPlacingOrder && !isPayingOnline ? (
                <>
                  <Loader2 className="w-4 h-4 text-neutral-600" />
                  <span>Registering Order...</span>
                </>
              ) : (
                <>
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  <span>Order via WhatsApp</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-2 text-[10px] text-neutral-400 pt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Encrypted Checkout • Official TH3EE Atelier</span>
            </div>

            <div className="text-center pt-0.5">
              <a 
                href="mailto:support@th3ee.in?subject=TH3EE%20Bag%20Support"
                className="text-[10px] text-neutral-500 hover:text-black transition-colors inline-flex items-center gap-1"
              >
                <Mail className="w-3 h-3 text-[#E51E2B]" />
                <span>Support: support@th3ee.in</span>
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function EditorialTriFoldSection({ navigate, domain }: { navigate: (path: string) => void; domain?: string }) {
  const editorialCards = [
    {
      title: "MEN",
      desc: "Elevated everyday heavyweight essentials with structured boxy lines.",
      cta: "SHOP MEN",
      image: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=600&auto=format&fit=crop&q=80"
    },
    {
      title: "WOMEN",
      desc: "Effortless oversized streetwear style cut for comfort and movement.",
      cta: "SHOP WOMEN",
      image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&auto=format&fit=crop&q=80"
    },
    {
      title: "UNISEX",
      desc: "Comfort meets cool everyday unisex draping across 180-350 GSM loopback cottons.",
      cta: "SHOP ARCHIVE",
      image: "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=600&auto=format&fit=crop&q=80"
    }
  ];

  return (
    <section className="bg-[#0D0D0D] text-white py-6 sm:py-16 border-t border-neutral-800 relative z-10 font-mono w-full overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-4 sm:mb-8 pb-3 sm:pb-4 border-b border-neutral-800/80 gap-2">
          <div>
            <span className="text-[9px] sm:text-[10px] text-[#E51E2B] uppercase tracking-widest font-bold block mb-1">
              TH3EE ATELIER CURATIONS
            </span>
            <h2 className="text-base sm:text-2xl font-black uppercase tracking-tight text-white">
              ELEVATED EVERYDAY HEAVYWEIGHT SILHOUETTES
            </h2>
          </div>
          <div className="hidden sm:block text-right">
            <span className="text-[8px] sm:text-[9px] uppercase tracking-widest text-neutral-400 block">
              OFFICIAL DOMAIN
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-white tracking-wider">
              {domain || INITIAL_OFFICIAL_DOMAIN}
            </span>
          </div>
        </div>

        {/* Mobile-only compact image-led row with direct category overlays (MEN, WOMEN, UNISEX) */}
        <div className="grid grid-cols-3 gap-2 md:hidden">
          {editorialCards.map(function(card) {
            return (
              <motion.div
                key={card.title}
                whileTap={{ scale: 0.95 }}
                onClick={function() { navigate("/shop"); }}
                className="group relative aspect-[3/4] rounded-lg overflow-hidden cursor-pointer border border-neutral-800 hover:border-neutral-600 focus:outline-hidden focus:ring-2 focus:ring-[#E51E2B] transition-all bg-neutral-900 shadow-sm"
                role="button"
                tabIndex={0}
                onKeyDown={function(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate("/shop"); } }}
              >
                <img 
                  src={card.image} 
                  onError={handleImageLoadError}
                  alt={card.title} 
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500" 
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-2 text-center">
                  <span className="text-[10px] xs:text-[11px] font-black uppercase tracking-widest text-white drop-shadow-md block">
                    {card.title}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Desktop presentation remains unchanged */}
        <div className="hidden md:grid md:grid-cols-3 gap-4 sm:gap-6 items-stretch">
          {editorialCards.map(function(card) {
            return (
              <div 
                key={card.title}
                className="flex bg-[#161616] border border-neutral-800 hover:border-neutral-700 transition-all duration-300 overflow-hidden group shadow-md"
              >
                <div className="w-28 xs:w-32 sm:w-36 md:w-40 shrink-0 aspect-[4/5] overflow-hidden bg-neutral-900 relative">
                  <img 
                    src={card.image} 
                    onError={handleImageLoadError}
                    alt={card.title} 
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500" 
                  />
                  <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors" />
                </div>

                <div className="p-3.5 sm:p-5 flex flex-col justify-between flex-1 space-y-2.5 sm:space-y-3">
                  <div className="space-y-1 sm:space-y-1.5">
                    <h4 className="text-base sm:text-lg font-black uppercase tracking-wider text-white">
                      {card.title}
                    </h4>
                    <p className="text-xs text-neutral-400 font-sans leading-relaxed line-clamp-3 sm:line-clamp-none">
                      {card.desc}
                    </p>
                  </div>

                  <button 
                    type="button"
                    onClick={function() { navigate("/shop"); }}
                    className="text-xs font-mono uppercase font-bold text-[#E51E2B] hover:text-white flex items-center gap-1.5 pt-1 transition-colors self-start"
                  >
                    <span>{card.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* =========================================================================
   SECRET / HIDDEN ATELIER COMMAND CENTER (ADMIN PANEL)
   Accessible via:
   - Ctrl + Shift + A (Cmd + Shift + A)
   - Triple clicking the footer copyright line
   - Direct path: /atelier-admin or /owner
========================================================================= */

function SecretAtelierAdminView({
  productsList,
  setProductsList,
  heroSlides,
  setHeroSlides,
  ordersList,
  setOrdersList,
  storeBrand,
  setStoreBrand,
  universeCategoriesList,
  setUniverseCategoriesList,
  deliverySettings,
  setDeliverySettings,
  navigate,
  showNotification
}: any) {
  const [adminUser, setAdminUser] = useState<any>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [activeTab, setActiveTab] = useState("dashboard"); // "dashboard" | "products" | "inventory" | "banners" | "universes" | "delivery" | "orders" | "coupons" | "reports" | "settings"

  const [heroSaving, setHeroSaving] = useState(false);
  const [heroUploading, setHeroUploading] = useState<string | null>(null);
  const [universesSaving, setUniversesSaving] = useState(false);
  const [universeUploading, setUniverseUploading] = useState<string | null>(null);
  const [deliverySaving, setDeliverySaving] = useState(false);
  const [simDistance, setSimDistance] = useState("8");
  const [simSubtotal, setSimSubtotal] = useState("499");
  const [simResult, setSimResult] = useState<any>(null);

  const [couponsList, setCouponsList] = useState<any[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [isCreatingCoupon, setIsCreatingCoupon] = useState(false);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: 10,
    minimumOrderAmount: 0,
    maximumDiscount: 500,
    usageLimit: 100,
    isActive: true,
    canStack: false
  });

  const [reportsSummary, setReportsSummary] = useState<any>(null);
  const [reportsLoading, setReportsLoading] = useState(false);

  useEffect(function() {
    if (isUnlocked) {
      if (activeTab === "orders") {
        ordersService.getOrders().then(function(ords) {
          if (ords) setOrdersList(ords);
        }).catch(function() {});
      } else if (activeTab === "coupons") {
        setCouponsLoading(true);
        couponsService.getCoupons().then(function(coupons) {
          setCouponsList(coupons);
          setCouponsLoading(false);
        }).catch(function() {
          setCouponsLoading(false);
        });
      } else if (activeTab === "reports") {
        setReportsLoading(true);
        reportsService.getSalesSummary().then(function(summary) {
          setReportsSummary(summary);
          setReportsLoading(false);
        }).catch(function() {
          setReportsLoading(false);
        });
      }
    }
  }, [isUnlocked, activeTab]);

  useEffect(function() {
    let isMounted = true;
    authService.getCurrentUser().then(async function(user) {
      if (isMounted && user && user.id) {
        const isRealAdmin = await authService.verifyAdminStatus(user);
        if (isMounted && isRealAdmin) {
          setAdminUser(user);
          setIsUnlocked(true);
          return;
        }
      }
      if (isMounted) {
        setAdminUser(null);
        setIsUnlocked(false);
      }
    });
    return function() { isMounted = false; };
  }, []);

  const handleAuthSubmit = async function(e: React.FormEvent) {
    if (e) e.preventDefault();
    if (!adminEmail.trim() || !adminPassword.trim()) {
      setAuthError("Enter admin email and password");
      return;
    }
    setAuthLoading(true);
    setAuthError("");
    const { user, error } = await authService.signIn(adminEmail.trim(), adminPassword);
    if (error || !user || !user.id) {
      setAuthLoading(false);
      setAuthError(error ? error.message : "Authentication failed. Check your credentials.");
      return;
    }

    // STRICT SERVER-SIDE ADMIN AUTHORIZATION VERIFICATION
    // Customers can NEVER unlock the admin console:
    const isRealAdmin = await authService.verifyAdminStatus(user);
    setAuthLoading(false);
    if (!isRealAdmin) {
      setAuthError("403 Forbidden: Access Denied. This account does not possess Atelier administrator privileges.");
      setIsUnlocked(false);
      setAdminUser(null);
      return;
    }

    setAdminUser(user);
    setIsUnlocked(true);
    showNotification("Welcome back to Atelier Studio (" + (user.email || 'Admin') + ")");
  };

  const handleLock = async function() {
    await authService.signOut();
    setAdminUser(null);
    setIsUnlocked(false);
    navigate("/");
    showNotification("Admin Console Locked");
  };

  // Product Studio State (Modal for Adding / Editing)
  const [editingProduct, setEditingProduct] = useState(null);

  // If locked, render the stealth security shield
  if (!isUnlocked) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4 sm:p-6 font-mono">
        <div className="max-w-md w-full bg-white border-2 border-neutral-900 shadow-2xl p-6 sm:p-8 space-y-6 text-center">
          <div className="w-12 h-12 bg-[#E51E2B] text-white flex items-center justify-center mx-auto rounded-full shadow-lg">
            <Lock className="w-6 h-6" />
          </div>

          <div>
            <span className="text-[10px] font-bold tracking-widest text-[#E51E2B] uppercase">HIDDEN VAULT</span>
            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-neutral-900 mt-1">
              ATELIER COMMAND CENTER
            </h2>
            <p className="text-xs text-neutral-500 mt-1.5 leading-relaxed">
              Authentication required to modify storefront products, imagery, inventory, banners, and order logs.
            </p>
          </div>

          {!authService.isConfigured() && (
            <div className="p-3 bg-amber-50 border border-amber-200 text-left space-y-1">
              <span className="text-[10px] font-bold text-amber-800 uppercase block">InsForge Backend Pending</span>
              <p className="text-[11px] text-amber-700 leading-normal">
                Set <code className="bg-amber-100 px-1 font-bold">VITE_INSFORGE_URL</code> and <code className="bg-amber-100 px-1 font-bold">VITE_INSFORGE_ANON_KEY</code> to enable live administrator authentication.
              </p>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            <input 
              type="email"
              placeholder="Admin Email (e.g. admin@th3ee.in)"
              value={adminEmail}
              onChange={function(e) { setAdminEmail(e.target.value); setAuthError(""); }}
              className="w-full p-3 border border-neutral-300 text-xs text-center font-bold tracking-normal focus:outline-none focus:border-black bg-neutral-50"
              autoFocus
            />

            <input 
              type="password"
              placeholder="Enter Password"
              value={adminPassword}
              onChange={function(e) { setAdminPassword(e.target.value); setAuthError(""); }}
              className="w-full p-3 border border-neutral-300 text-xs text-center font-bold tracking-widest focus:outline-none focus:border-black bg-neutral-50"
            />

            {authError && (
              <div className="text-[11px] text-red-600 font-bold">{authError}</div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-neutral-950 hover:bg-[#E51E2B] disabled:bg-neutral-400 text-white py-3 text-xs font-bold uppercase tracking-wider transition-colors shadow-xs"
            >
              {authLoading ? "Authenticating..." : "Unlock Studio"}
            </button>
          </form>

          <div className="pt-2 border-t border-neutral-100 flex flex-col gap-2">
            <button
              type="button"
              onClick={function() { navigate("/"); }}
              className="text-[10px] text-neutral-400 hover:text-neutral-700 uppercase"
            >
              ← Return to Public Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }


  // Handle Product Deletion
  const handleDeleteProduct = function(productId: string) {
    if (!adminUser || !adminUser.id) {
      showNotification("Authentication required: Please lock and sign in as administrator.");
      setIsUnlocked(false);
      return;
    }
    if (confirm("Are you sure you want to permanently delete this drop from the catalog?")) {
      productsService.deleteProduct(productId).then(function() {
        setProductsList(function(prev) { return prev.filter(function(p) { return p.id !== productId; }); });
        broadcastCatalogChange({ type: 'PRODUCT_DELETED', productId: productId });
        showNotification("Product drop deleted successfully");
      }).catch(function(err: any) {
        const msg = err?.message || 'Error';
        if (msg.includes('permission denied') || msg.includes('row-level security')) {
          showNotification("Session expired: Please lock and sign in again as administrator.");
          setIsUnlocked(false);
        } else {
          showNotification("Failed to delete product: " + msg);
        }
      });
    }
  };

  // Handle Inventory Variant Step
  const handleInventoryStep = function(productId: string, colorName: string, size: string, delta: number) {
    if (!adminUser || !adminUser.id) {
      showNotification("Authentication required: Please lock and sign in as administrator.");
      setIsUnlocked(false);
      return;
    }
    setProductsList(function(prev) {
      return prev.map(function(prod) {
        if (prod.id !== productId) return prod;
        const currentInv = Object.assign({}, prod.inventory || {});
        const colorInv = Object.assign({}, currentInv[colorName] || {});
        const currQty = Number(colorInv[size]) || 0;
        const nextQty = Math.max(0, currQty + delta);
        colorInv[size] = nextQty;
        currentInv[colorName] = colorInv;
        const updatedProd = Object.assign({}, prod, { inventory: currentInv });
        productsService.saveProduct(updatedProd).then(function() {
          broadcastCatalogChange({ type: 'INVENTORY_STEP', productId: productId });
        }).catch(function(err: any) {
          console.warn('Inventory step persist note:', err);
          const msg = err?.message || 'Error';
          if (msg.includes('permission denied') || msg.includes('row-level security')) {
            showNotification("Session expired: Please lock and sign in again as administrator.");
            setIsUnlocked(false);
          } else {
            showNotification("Failed to save stock: " + msg);
          }
        });
        return updatedProd;
      });
    });
  };

  // Toggle inStock
  const handleToggleStockStatus = function(productId: string) {
    if (!adminUser || !adminUser.id) {
      showNotification("Authentication required: Please lock and sign in as administrator.");
      setIsUnlocked(false);
      return;
    }
    setProductsList(function(prev) {
      return prev.map(function(p) {
        if (p.id === productId) {
          const next = !p.inStock;
          const updated = Object.assign({}, p, { inStock: next });
          productsService.saveProduct(updated).then(function() {
            broadcastCatalogChange({ type: 'STOCK_STATUS_CHANGED', productId: productId, inStock: next });
            showNotification(p.name + " marked as " + (next ? "IN STOCK" : "OUT OF STOCK"));
          }).catch(function(err: any) {
            console.warn('Stock status save note:', err);
            const msg = err?.message || 'Error';
            if (msg.includes('permission denied') || msg.includes('row-level security')) {
              showNotification("Session expired: Please lock and sign in again as administrator.");
              setIsUnlocked(false);
            } else {
              showNotification("Failed to save product: " + msg);
            }
          });
          return updated;
        }
        return p;
      });
    });
  };

  // Handle Order Status Advance
  const handleAdvanceOrderStatus = function(orderId: string) {
    const statuses = ["Received", "In Production", "Dispatched", "Delivered"];
    setOrdersList(function(prev) {
      const target = prev.find(function(ord) { return ord.id === orderId; });
      if (!target) return prev;
      const currIdx = statuses.indexOf(target.status);
      const nextStatus = statuses[(currIdx + 1) % statuses.length];
      ordersService.updateOrderStatus(orderId, nextStatus).then(function() {
        showNotification("Order " + target.id + " status updated to " + nextStatus);
      }).catch(function(err: any) {
        showNotification("Failed to update status: " + (err?.message || 'Error'));
      });
      return prev.map(function(ord) {
        if (ord.id !== orderId) return ord;
        return Object.assign({}, ord, { status: nextStatus });
      });
    });
  };

  // Coupon Management Handlers
  const handleToggleCouponStatus = async function(coupon: any) {
    try {
      const updated = await couponsService.saveCoupon({
        ...coupon,
        isActive: !coupon.isActive
      });
      setCouponsList(function(prev) {
        return prev.map(function(c) { return c.id === updated.id ? updated : c; });
      });
      showNotification("Coupon " + coupon.code + " " + (updated.isActive ? "ACTIVATED" : "DEACTIVATED"));
    } catch (err: any) {
      showNotification("Failed to update coupon: " + (err?.message || 'Error'));
    }
  };

  const handleDeleteCoupon = async function(couponId: string, code: string) {
    if (confirm("Delete coupon " + code + "?")) {
      try {
        await couponsService.deleteCoupon(couponId);
        setCouponsList(function(prev) { return prev.filter(function(c) { return c.id !== couponId; }); });
        showNotification("Coupon " + code + " deleted");
      } catch (err: any) {
        showNotification("Failed to delete coupon: " + (err?.message || 'Error'));
      }
    }
  };

  const handleCreateCouponSubmit = async function(e: React.FormEvent) {
    e.preventDefault();
    if (!newCoupon.code.trim()) {
      showNotification("Coupon code is required");
      return;
    }
    try {
      const created = await couponsService.saveCoupon(newCoupon);
      setCouponsList(function(prev) {
        const idx = prev.findIndex(function(c) { return c.code === created.code; });
        if (idx > -1) {
          const cp = [].concat(prev);
          cp[idx] = created;
          return cp;
        }
        return [created].concat(prev);
      });
      setIsCreatingCoupon(false);
      setNewCoupon({
        code: '',
        description: '',
        discountType: 'percentage',
        discountValue: 10,
        minimumOrderAmount: 0,
        maximumDiscount: 500,
        usageLimit: 100,
        isActive: true,
        canStack: false
      });
      showNotification("Coupon " + created.code + " created successfully");
    } catch (err: any) {
      showNotification("Failed to create coupon: " + (err?.message || 'Error'));
    }
  };

  // Performance Reports CSV Exports
  const handleExportOrdersCsv = function() {
    const headers = ['Order Number', 'Date', 'Customer Name', 'Phone', 'Items', 'Total Amount', 'Status', 'Courier', 'Tracking Number'];
    const rows = ordersList.map(function(o) {
      return [
        o.id,
        o.date || o.createdAt || '',
        o.customerName,
        o.phone,
        o.items,
        o.total,
        o.status,
        o.courier || '',
        o.trackingNumber || ''
      ];
    });
    reportsService.downloadCsv('th3ee_orders_export.csv', headers, rows);
    showNotification("Exported orders CSV");
  };

  const handleExportInventoryCsv = function() {
    const headers = ['SKU', 'Product Name', 'Category', 'Colour', 'Size', 'Stock Quantity', 'Price', 'In Stock Status'];
    const rows: (string | number)[][] = [];
    productsList.forEach(function(p) {
      if (p.colors && p.colors.length > 0) {
        p.colors.forEach(function(c) {
          (p.availableSizes || ['S', 'M', 'L', 'XL', 'XXL']).forEach(function(s) {
            const qty = (p.inventory && p.inventory[c.name] && p.inventory[c.name][s]) || 0;
            rows.push([
              p.sku || p.id,
              p.name,
              p.category,
              c.name,
              s,
              qty,
              p.price,
              p.inStock ? 'ACTIVE' : 'OUT_OF_STOCK'
            ]);
          });
        });
      } else {
        rows.push([
          p.sku || p.id,
          p.name,
          p.category,
          'Default',
          'Standard',
          0,
          p.price,
          p.inStock ? 'ACTIVE' : 'OUT_OF_STOCK'
        ]);
      }
    });
    reportsService.downloadCsv('th3ee_inventory_export.csv', headers, rows);
    showNotification("Exported inventory CSV");
  };

  // Reset to initial factory presets
  const handleFactoryReset = function() {
    if (confirm("Reset all products, banner images, and configurations to original factory presets?")) {
      setProductsList(INITIAL_MASTER_PRODUCTS);
      setHeroSlides(INITIAL_HERO_SLIDES);
      setOrdersList([]);
      setStoreBrand(INITIAL_STORE_BRAND);
      showNotification("Factory presets restored across all sections.");
    }
  };

  // Save Hero Slides to Backend DB & Storage
  const handleSaveHeroSlides = async function() {
    setHeroSaving(true);
    try {
      const ok = await heroService.saveHeroSlides(heroSlides);
      setHeroSaving(false);
      if (ok) {
        broadcastCatalogChange({ type: 'CATALOG_UPDATED' });
        showNotification("Hero banners successfully saved to backend & storage!");
      } else {
        showNotification("Hero banners saved locally. (Backend sync note)");
      }
    } catch (err: any) {
      setHeroSaving(false);
      showNotification("Failed to save hero slides: " + (err?.message || err));
    }
  };

  // Upload hero desktop/mobile image to R2/InsForge
  const handleUploadHeroImage = async function(idx: number, isMobile: boolean, file: File) {
    try {
      setHeroUploading(idx + (isMobile ? "-mobile" : "-desktop"));
      const res = await uploadService.uploadImage(file, 'heroes');
      setHeroUploading(null);
      if (res && res.url) {
        setHeroSlides(function(prev: HeroSlide[]) {
          const c = [].concat(prev as any);
          if (isMobile) {
            c[idx] = Object.assign({}, c[idx], { mobileImage: res.url });
          } else {
            c[idx] = Object.assign({}, c[idx], { image: res.url });
          }
          return c;
        });
        showNotification((isMobile ? "Mobile" : "Desktop") + " hero image uploaded! Click 'Save & Publish' to persist.");
      }
    } catch (err: any) {
      setHeroUploading(null);
      showNotification("Upload failed: " + (err?.message || err));
    }
  };

  // Save Universe Customizations to Backend DB
  const handleSaveUniverses = async function() {
    setUniversesSaving(true);
    try {
      const ok = await categoriesService.saveUniverseCategories(universeCategoriesList);
      setUniversesSaving(false);
      if (ok) {
        broadcastCatalogChange({ type: 'CATALOG_UPDATED' });
        showNotification("Universe customizations saved to backend & published!");
      } else {
        showNotification("Universe settings saved locally.");
      }
    } catch (err: any) {
      setUniversesSaving(false);
      showNotification("Failed to save universes: " + (err?.message || err));
    }
  };

  // Upload universe background image
  const handleUploadUniverseImage = async function(idx: number, file: File) {
    try {
      setUniverseUploading(String(idx));
      const res = await uploadService.uploadImage(file, 'banners');
      setUniverseUploading(null);
      if (res && res.url) {
        setUniverseCategoriesList(function(prev: UniverseCategory[]) {
          const c = [].concat(prev as any);
          c[idx] = Object.assign({}, c[idx], { image: res.url });
          return c;
        });
        showNotification("Universe background image uploaded! Click 'Save & Publish' to persist.");
      }
    } catch (err: any) {
      setUniverseUploading(null);
      showNotification("Upload failed: " + (err?.message || err));
    }
  };

  // Save Delivery Settings
  const handleSaveDeliverySettings = async function() {
    setDeliverySaving(true);
    try {
      const ok = await deliveryService.saveDeliverySettings(deliverySettings);
      setDeliverySaving(false);
      if (ok) {
        showNotification("Delivery pricing rules saved to backend!");
      } else {
        showNotification("Delivery settings updated locally.");
      }
    } catch (err: any) {
      setDeliverySaving(false);
      showNotification("Failed to save delivery settings: " + (err?.message || err));
    }
  };

  // Run delivery simulator test
  const handleRunDeliverySim = function() {
    const dist = parseFloat(simDistance) || 0;
    const sub = parseFloat(simSubtotal) || 0;
    const calc = deliveryService.calculateFee(sub, deliverySettings, dist);
    setSimResult(calc);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 font-mono space-y-6 w-full">
      {/* Top Admin Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b-2 border-neutral-900 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-[#E51E2B] text-white text-[9px] font-bold px-2 py-0.5 uppercase tracking-widest">
              LIVE ATELIER STUDIO
            </span>
            <span className="text-[10px] text-neutral-400">Ctrl+Shift+A Secret Panel</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-neutral-900 mt-0.5">
            Storefront Command Center
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          {adminUser && adminUser.email && (
            <span className="text-[10px] text-neutral-500 font-bold hidden md:inline-block">
              Admin: {adminUser.email}
            </span>
          )}
          <button
            type="button"
            onClick={function() { navigate("/"); }}
            className="px-3 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-xs font-bold uppercase transition-colors"
          >
            ← View Store
          </button>
          <button
            type="button"
            onClick={handleLock}
            className="px-3 py-1.5 bg-neutral-950 hover:bg-[#E51E2B] text-white text-xs font-bold uppercase transition-colors"
          >
            Lock Studio
          </button>
        </div>
      </div>

      {/* Admin Tab Navigation */}
      <div className="flex border-b border-neutral-200 overflow-x-auto gap-2 pb-0.5">
        {[
          { id: "dashboard", label: "Live Intelligence & Visitors", icon: LayoutDashboard },
          { id: "products", label: "Products Catalog (" + productsList.length + ")", icon: Package },
          { id: "inventory", label: "Inventory Matrix", icon: Layers },
          { id: "banners", label: "Hero Banners (" + heroSlides.length + ")", icon: Image },
          { id: "universes", label: "Universes (" + universeCategoriesList.length + ")", icon: Globe },
          { id: "delivery", label: "Delivery & Distance Fees", icon: Truck },
          { id: "orders", label: "Orders & Tracking (" + ordersList.length + ")", icon: Truck },
          { id: "custom_orders", label: "Custom Orders", icon: Sparkles },
          { id: "size_charts", label: "Size Charts & Fit", icon: Ruler },
          { id: "coupons", label: "Coupons (" + couponsList.length + ")", icon: Tag },
          { id: "loyalty", label: "Reward Club", icon: Award },
          { id: "reports", label: "Sales & Performance", icon: BarChart3 },
          { id: "settings", label: "Store Identity & WhatsApp", icon: SlidersHorizontal }
        ].map(function(tab) {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={function() { setActiveTab(tab.id); }}
              className={"px-3.5 py-2.5 text-xs font-bold uppercase whitespace-nowrap flex items-center gap-2 transition-all border-b-2 " + (
                isActive 
                  ? "border-[#E51E2B] text-[#E51E2B] bg-red-50/50" 
                  : "border-transparent text-neutral-600 hover:text-black hover:border-neutral-300"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 0: LIVE INTELLIGENCE & VISITOR DASHBOARD */}
      {activeTab === "dashboard" && (
        <AdminAnalyticsDashboard
          navigate={navigate}
          showNotification={showNotification}
          onOpenOrder={function() {
            setActiveTab("orders");
          }}
        />
      )}

      {/* TAB 1: PRODUCTS CATALOG & STUDIO */}
      {activeTab === "products" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-neutral-50 p-3.5 border border-neutral-200">
            <div>
              <h2 className="text-sm font-bold uppercase text-neutral-900">Manage Garment Drops</h2>
              <p className="text-[11px] text-neutral-500">Edit titles, prices, R2 image galleries, and specs in real time.</p>
            </div>
            <button
              type="button"
              onClick={function() {
                setEditingProduct({
                  id: "th-" + Date.now().toString(36),
                  sku: "th-" + Math.floor(100 + Math.random() * 900),
                  slug: "new-custom-drop-" + Math.floor(100 + Math.random() * 900),
                  name: "NEW ATELIER STREETWEAR DROP",
                  category: "T-Shirts",
                  subcategory: "Baahubali",
                  universeId: "tfi",
                  price: 499,
                  originalPrice: 799,
                  gsm: "290 GSM",
                  fabric: "100% Combed Terry Cotton",
                  fit: "Relaxed Boxy Cut",
                  availableSizes: ["S", "M", "L", "XL", "XXL"],
                  colors: [
                    { name: "Washed Carbon Black", hex: "#1C1C1C", images: ["tshirts/IMg 1.jpeg"] }
                  ],
                  inventory: {
                    "Washed Carbon Black": { S: 10, M: 20, L: 30, XL: 15, XXL: 5 }
                  },
                  badge: "NEW DROP",
                  rating: 5.0,
                  reviewsCount: 1,
                  inStock: true,
                  description: "Custom drop created via the hidden Atelier command studio.",
                  specs: ["290 GSM Heavyweight Loopback Cotton", "Reinforced Collar Ribbing"],
                  care: ["Cold machine wash inside out"],
                  images: ["tshirts/IMg 1.jpeg"]
                });
              }}
              className="bg-neutral-900 hover:bg-[#E51E2B] text-white px-4 py-2 text-xs font-bold uppercase flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Drop</span>
            </button>
          </div>

          <div className="bg-white border border-neutral-200 divide-y divide-neutral-200 overflow-hidden shadow-xs">
            {productsList.map(function(prod) {
              const mainImg = (prod.images && prod.images[0]) || (prod.colors && prod.colors[0] && prod.colors[0].images && prod.colors[0].images[0]);
              return (
                <div key={prod.id} className="p-3.5 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-neutral-50/70 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <img 
                      src={resolveProductImageUrl(mainImg)} 
                      onError={handleImageLoadError}
                      alt="" 
                      className="w-12 h-16 object-cover bg-neutral-100 border border-neutral-200 shrink-0" 
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] uppercase font-bold text-[#E51E2B]">{prod.category}</span>
                        {prod.badge && (
                          <span className="bg-black text-white text-[8px] font-bold px-1.5 py-0.2 uppercase">{prod.badge}</span>
                        )}
                        <span className={"text-[9px] font-bold px-1.5 py-0.2 uppercase " + (prod.inStock ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800")}>
                          {prod.inStock ? "IN STOCK" : "OUT OF STOCK"}
                        </span>
                      </div>
                      <h3 className="text-xs sm:text-sm font-bold uppercase text-neutral-900 truncate mt-0.5">{prod.name}</h3>
                      <div className="text-[11px] text-neutral-500 flex items-center gap-2 mt-0.5">
                        <span className="font-bold text-black">Rs. {Number(prod.price).toFixed(2)}</span>
                        {prod.originalPrice && (
                          <span className="line-through text-neutral-400">Rs. {Number(prod.originalPrice).toFixed(2)}</span>
                        )}
                        <span>•</span>
                        <span>{prod.colors ? prod.colors.length : 0} Colors</span>
                        <span>•</span>
                        <span>{prod.gsm}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={function() { handleToggleStockStatus(prod.id); }}
                      className="px-2.5 py-1.5 border border-neutral-300 text-[10px] font-bold uppercase hover:bg-neutral-100"
                    >
                      {prod.inStock ? "Mark Out of Stock" : "Mark In Stock"}
                    </button>
                    <button
                      type="button"
                      onClick={function() { setEditingProduct(Object.assign({}, prod)); }}
                      className="px-3 py-1.5 bg-neutral-900 text-white hover:bg-black text-xs font-bold uppercase flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={function() { handleDeleteProduct(prod.id); }}
                      className="p-1.5 text-neutral-400 hover:text-red-600 border border-neutral-200"
                      title="Delete Product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: INVENTORY MATRIX */}
      {activeTab === "inventory" && (
        <div className="space-y-4">
          <div className="bg-neutral-50 p-3.5 border border-neutral-200">
            <h2 className="text-sm font-bold uppercase text-neutral-900">Colorway × Size Inventory Matrix</h2>
            <p className="text-[11px] text-neutral-500">Adjust variant units directly. Zero stock automatically notifies shoppers.</p>
          </div>

          <div className="space-y-4">
            {productsList.map(function(prod) {
              const colors = prod.colors || [{ name: "Standard", hex: "#000000" }];
              return (
                <div key={prod.id} className="bg-white border border-neutral-200 p-4 shadow-xs space-y-3">
                  <div className="flex justify-between items-center border-b pb-2">
                    <div>
                      <h3 className="text-xs font-bold uppercase text-neutral-900">{prod.name}</h3>
                      <span className="text-[10px] text-neutral-400">SKU: {prod.sku} • {prod.category}</span>
                    </div>
                    <span className={"text-[10px] font-bold px-2 py-0.5 " + (prod.inStock ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800")}>
                      {prod.inStock ? "ACTIVE IN CATALOG" : "DISABLED"}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {colors.map(function(col) {
                      const colorInv = (prod.inventory && prod.inventory[col.name]) || {};
                      return (
                        <div key={col.name} className="p-3 bg-neutral-50 border border-neutral-200 space-y-2">
                          <div className="flex items-center gap-2">
                            <span className="w-3.5 h-3.5 rounded-full border border-neutral-300" style={{ backgroundColor: col.hex }} />
                            <span className="text-xs font-bold text-neutral-800 uppercase">{col.name}</span>
                          </div>
                          <div className="grid grid-cols-5 gap-2">
                            {(prod.availableSizes || AVAILABLE_GLOBAL_SIZES).map(function(size) {
                              const qty = Number(colorInv[size]) || 0;
                              return (
                                <div key={size} className="bg-white p-2 border border-neutral-200 text-center space-y-1">
                                  <span className="text-[10px] font-bold text-neutral-500 uppercase">{size}</span>
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={function() { handleInventoryStep(prod.id, col.name, size, -1); }}
                                      className="w-5 h-5 bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-xs font-bold"
                                    >
                                      -
                                    </button>
                                    <span className="text-xs font-bold min-w-5">{qty}</span>
                                    <button
                                      type="button"
                                      onClick={function() { handleInventoryStep(prod.id, col.name, size, 1); }}
                                      className="w-5 h-5 bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-xs font-bold"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: BANNERS & HERO SLIDES */}
      {activeTab === "banners" && (
        <div className="space-y-4">
          <div className="bg-neutral-50 p-3.5 border border-neutral-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-sm font-bold uppercase text-neutral-900">Homepage Hero Slides</h2>
              <p className="text-[11px] text-neutral-500">Configure separate desktop and mobile banner images with backend database persistence.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveHeroSlides}
                disabled={heroSaving}
                className="bg-[#E51E2B] hover:bg-red-700 text-white px-3.5 py-1.5 text-xs font-bold uppercase flex items-center gap-1.5 transition-colors shadow-xs"
              >
                {heroSaving ? <Loader2 className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                <span>{heroSaving ? "Saving..." : "Save & Publish Slides"}</span>
              </button>
              <button
                type="button"
                onClick={function() {
                  const newSlide: HeroSlide = {
                    id: "slide-" + (heroSlides.length + 1),
                    tag: "NEW DROP",
                    title: "NEW STREETWEAR DROP",
                    highlight: "EXCLUSIVE RELEASE",
                    desc: "180 to 350 GSM custom milled heavyweight cotton silhouette.",
                    cta: "EXPLORE DROP",
                    target: "/shop",
                    bgGradient: "from-neutral-950 via-neutral-900 to-neutral-950",
                    image: resolveProductImageUrl("tshirts/IMg 1.jpeg"),
                    mobileImage: resolveProductImageUrl("tshirts/IMg 1.jpeg"),
                    badgeColor: "bg-[#E51E2B]"
                  };
                  setHeroSlides(function(prev: HeroSlide[]) { return prev.concat([newSlide]); });
                  showNotification("Added new slide. Remember to click 'Save & Publish Slides'.");
                }}
                className="bg-neutral-900 hover:bg-[#E51E2B] text-white px-3 py-1.5 text-xs font-bold uppercase flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Slide</span>
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {heroSlides.map(function(slide, idx) {
              return (
                <div key={slide.id || idx} className="bg-white border border-neutral-200 p-4 space-y-3">
                  <div className="flex justify-between items-center border-b pb-2">
                    <span className="text-xs font-bold uppercase">Slide #{idx + 1}: {slide.title}</span>
                    <button
                      type="button"
                      onClick={function() {
                        if (heroSlides.length <= 1) {
                          showNotification("At least 1 slide must be preserved.");
                          return;
                        }
                        setHeroSlides(function(prev: HeroSlide[]) { return prev.filter(function(_, i) { return i !== idx; }); });
                        showNotification("Slide removed");
                      }}
                      className="text-neutral-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] font-bold text-neutral-600 uppercase block mb-1">Tagline Badge</label>
                      <input
                        type="text"
                        value={slide.tag || ""}
                        onChange={function(e) {
                          const val = e.target.value;
                          setHeroSlides(function(prev: HeroSlide[]) {
                            const c = [].concat(prev as any);
                            c[idx] = Object.assign({}, c[idx], { tag: val });
                            return c;
                          });
                        }}
                        className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-neutral-600 uppercase block mb-1">Headline Title</label>
                      <input
                        type="text"
                        value={slide.title || ""}
                        onChange={function(e) {
                          const val = e.target.value;
                          setHeroSlides(function(prev: HeroSlide[]) {
                            const c = [].concat(prev as any);
                            c[idx] = Object.assign({}, c[idx], { title: val });
                            return c;
                          });
                        }}
                        className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-neutral-600 uppercase block mb-1">Highlight Text (Red)</label>
                      <input
                        type="text"
                        value={slide.highlight || ""}
                        onChange={function(e) {
                          const val = e.target.value;
                          setHeroSlides(function(prev: HeroSlide[]) {
                            const c = [].concat(prev as any);
                            c[idx] = Object.assign({}, c[idx], { highlight: val });
                            return c;
                          });
                        }}
                        className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
                      />
                    </div>
                  </div>

                  {/* Desktop and Mobile Images */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t text-xs">
                    {/* Desktop Image */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold text-neutral-700 uppercase">Desktop Image (Landscape)</label>
                        <span className="text-[9px] text-neutral-400">Desktop / Tablet</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <img 
                          src={resolveProductImageUrl(slide.image)} 
                          onError={handleImageLoadError} 
                          alt="" 
                          className="w-12 h-10 object-cover bg-neutral-100 border border-neutral-200 shrink-0 rounded-xs" 
                        />
                        <input
                          type="text"
                          value={slide.image || ""}
                          onChange={function(e) {
                            const val = e.target.value;
                            setHeroSlides(function(prev: HeroSlide[]) {
                              const c = [].concat(prev as any);
                              c[idx] = Object.assign({}, c[idx], { image: val });
                              return c;
                            });
                          }}
                          placeholder="Image path or R2 URL"
                          className="w-full p-2 border border-neutral-300 bg-neutral-50 text-[11px]"
                        />
                        <label className="cursor-pointer bg-neutral-900 hover:bg-[#E51E2B] text-white px-2.5 py-2 text-[10px] font-bold uppercase shrink-0 transition-colors">
                          {heroUploading === idx + '-desktop' ? "..." : "Upload"}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={heroUploading !== null}
                            onChange={function(e) {
                              const file = e.target.files?.[0];
                              if (file) handleUploadHeroImage(idx, false, file);
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    {/* Mobile Image */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold text-[#E51E2B] uppercase">Mobile Hero Image (Portrait)</label>
                        <span className="text-[9px] text-neutral-400">Mobile screens</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <img 
                          src={resolveProductImageUrl(slide.mobileImage || slide.image)} 
                          onError={handleImageLoadError} 
                          alt="" 
                          className="w-8 h-10 object-cover bg-neutral-100 border border-neutral-200 shrink-0 rounded-xs" 
                        />
                        <input
                          type="text"
                          value={slide.mobileImage || ""}
                          onChange={function(e) {
                            const val = e.target.value;
                            setHeroSlides(function(prev: HeroSlide[]) {
                              const c = [].concat(prev as any);
                              c[idx] = Object.assign({}, c[idx], { mobileImage: val });
                              return c;
                            });
                          }}
                          placeholder="Mobile image URL (fallback to desktop if empty)"
                          className="w-full p-2 border border-neutral-300 bg-neutral-50 text-[11px]"
                        />
                        <label className="cursor-pointer bg-[#E51E2B] hover:bg-black text-white px-2.5 py-2 text-[10px] font-bold uppercase shrink-0 transition-colors">
                          {heroUploading === idx + '-mobile' ? "..." : "Upload Mobile"}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={heroUploading !== null}
                            onChange={function(e) {
                              const file = e.target.files?.[0];
                              if (file) handleUploadHeroImage(idx, true, file);
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={handleSaveHeroSlides}
              disabled={heroSaving}
              className="bg-[#E51E2B] hover:bg-red-700 text-white px-5 py-2.5 text-xs font-bold uppercase flex items-center gap-2 transition-colors shadow-xs"
            >
              {heroSaving ? <Loader2 className="w-4 h-4" /> : <Check className="w-4 h-4" />}
              <span>{heroSaving ? "Publishing to Backend..." : "Save & Publish Hero Slides"}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB: UNIVERSES CUSTOMIZATION */}
      {activeTab === "universes" && (
        <div className="space-y-4">
          <div className="bg-neutral-50 p-3.5 border border-neutral-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-sm font-bold uppercase text-neutral-900">Explore by Universe Customization</h2>
              <p className="text-[11px] text-neutral-500">Configure background images, colors, focal points, and readability overlays for mobile and desktop boxes.</p>
            </div>
            <button
              type="button"
              onClick={handleSaveUniverses}
              disabled={universesSaving}
              className="bg-[#E51E2B] hover:bg-red-700 text-white px-3.5 py-1.5 text-xs font-bold uppercase flex items-center gap-1.5 transition-colors shadow-xs"
            >
              {universesSaving ? <Loader2 className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
              <span>{universesSaving ? "Publishing..." : "Save & Publish Universes"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {universeCategoriesList.map(function(univ: UniverseCategory, idx: number) {
              const focalClass = univ.focalPoint === 'top' ? 'object-top' : (univ.focalPoint === 'bottom' ? 'object-bottom' : 'object-center');
              const overlayOp = typeof univ.overlayOpacity === 'number' ? univ.overlayOpacity : 0.85;

              return (
                <div key={univ.id} className="bg-white border border-neutral-200 p-4 space-y-3 shadow-xs">
                  <div className="flex justify-between items-center border-b pb-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-[#E51E2B]">{univ.subtitle}</span>
                      <h3 className="text-xs font-black uppercase text-neutral-900">{univ.title}</h3>
                    </div>
                    <span className="text-[10px] font-mono text-neutral-400 font-bold">
                      {univ.subcategories ? univ.subcategories.length : 0} Sagas
                    </span>
                  </div>

                  {/* Settings grid */}
                  <div className="space-y-3 text-xs">
                    {/* Background Image */}
                    <div>
                      <label className="text-[10px] font-bold text-neutral-700 uppercase block mb-1">Background Image URL or R2 Path</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={univ.image || ""}
                          onChange={function(e) {
                            const val = e.target.value;
                            setUniverseCategoriesList(function(prev: UniverseCategory[]) {
                              const c = [].concat(prev as any);
                              c[idx] = Object.assign({}, c[idx], { image: val });
                              return c;
                            });
                          }}
                          placeholder="e.g. universes/baahubali.jpg or URL"
                          className="w-full p-2 border border-neutral-300 bg-neutral-50 text-[11px]"
                        />
                        <label className="cursor-pointer bg-neutral-900 hover:bg-[#E51E2B] text-white px-2.5 py-2 text-[10px] font-bold uppercase shrink-0 transition-colors">
                          {universeUploading === String(idx) ? "..." : "Upload"}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={universeUploading !== null}
                            onChange={function(e) {
                              const file = e.target.files?.[0];
                              if (file) handleUploadUniverseImage(idx, file);
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {/* Background Color */}
                      <div>
                        <label className="text-[10px] font-bold text-neutral-700 uppercase block mb-1">Fallback Color</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={univ.bgColor || "#171717"}
                            onChange={function(e) {
                              const val = e.target.value;
                              setUniverseCategoriesList(function(prev: UniverseCategory[]) {
                                const c = [].concat(prev as any);
                                c[idx] = Object.assign({}, c[idx], { bgColor: val });
                                return c;
                              });
                            }}
                            className="w-8 h-8 p-0 border-0 cursor-pointer bg-transparent shrink-0"
                          />
                          <input
                            type="text"
                            value={univ.bgColor || "#171717"}
                            onChange={function(e) {
                              const val = e.target.value;
                              setUniverseCategoriesList(function(prev: UniverseCategory[]) {
                                const c = [].concat(prev as any);
                                c[idx] = Object.assign({}, c[idx], { bgColor: val });
                                return c;
                              });
                            }}
                            className="w-full p-1.5 border border-neutral-300 bg-neutral-50 font-mono text-[10px]"
                          />
                        </div>
                      </div>

                      {/* Image Focal Point */}
                      <div>
                        <label className="text-[10px] font-bold text-neutral-700 uppercase block mb-1">Focal Point</label>
                        <select
                          value={univ.focalPoint || "center"}
                          onChange={function(e) {
                            const val = e.target.value as any;
                            setUniverseCategoriesList(function(prev: UniverseCategory[]) {
                              const c = [].concat(prev as any);
                              c[idx] = Object.assign({}, c[idx], { focalPoint: val });
                              return c;
                            });
                          }}
                          className="w-full p-1.5 border border-neutral-300 bg-neutral-50 text-xs font-bold"
                        >
                          <option value="center">Center</option>
                          <option value="top">Top (Head Focus)</option>
                          <option value="bottom">Bottom</option>
                        </select>
                      </div>

                      {/* Overlay Opacity */}
                      <div>
                        <label className="text-[10px] font-bold text-neutral-700 uppercase block mb-1">Readability Overlay</label>
                        <select
                          value={String(univ.overlayOpacity != null ? univ.overlayOpacity : 0.85)}
                          onChange={function(e) {
                            const val = parseFloat(e.target.value);
                            setUniverseCategoriesList(function(prev: UniverseCategory[]) {
                              const c = [].concat(prev as any);
                              c[idx] = Object.assign({}, c[idx], { overlayOpacity: val });
                              return c;
                            });
                          }}
                          className="w-full p-1.5 border border-neutral-300 bg-neutral-50 text-xs font-bold"
                        >
                          <option value="0.5">50% Subtle</option>
                          <option value="0.7">70% Balanced</option>
                          <option value="0.85">85% High Contrast</option>
                          <option value="0.95">95% Heavy Dark</option>
                        </select>
                      </div>
                    </div>

                    {/* Live Desktop and Mobile Previews */}
                    <div className="pt-2 border-t">
                      <span className="text-[9px] font-bold uppercase text-neutral-400 block mb-1.5">Live Box Preview (Desktop vs Compact Mobile)</span>
                      <div className="grid grid-cols-2 gap-2">
                        {/* Desktop preview */}
                        <div>
                          <span className="text-[8px] uppercase text-neutral-500 font-bold block mb-0.5">Desktop Size</span>
                          <div 
                            style={{ backgroundColor: univ.bgColor || '#171717' }}
                            className="relative h-20 rounded-xl overflow-hidden border border-neutral-300"
                          >
                            {univ.image ? (
                              <img 
                                src={resolveProductImageUrl(univ.image)} 
                                onError={handleImageLoadError}
                                alt={univ.title} 
                                className={"w-full h-full object-cover " + focalClass} 
                              />
                            ) : (
                              <div className="w-full h-full" style={{ backgroundColor: univ.bgColor || '#171717' }} />
                            )}
                            <div 
                              className={"absolute inset-0 bg-gradient-to-t " + (univ.bgGradient || "from-neutral-950 via-neutral-900 to-neutral-950")} 
                              style={{ opacity: overlayOp }}
                            />
                            <div className="absolute inset-0 p-2 flex flex-col justify-end text-white">
                              <span className="text-[7px] font-mono uppercase tracking-widest text-neutral-300 font-semibold truncate">{univ.subtitle}</span>
                              <h4 className="text-[10px] font-black uppercase text-white truncate">{univ.title}</h4>
                            </div>
                          </div>
                        </div>

                        {/* Mobile compact preview */}
                        <div>
                          <span className="text-[8px] uppercase text-neutral-500 font-bold block mb-0.5">Mobile Compact</span>
                          <div 
                            style={{ backgroundColor: univ.bgColor || '#171717' }}
                            className="relative h-16 rounded-lg overflow-hidden border border-neutral-300"
                          >
                            {univ.image ? (
                              <img 
                                src={resolveProductImageUrl(univ.image)} 
                                onError={handleImageLoadError}
                                alt={univ.title} 
                                className={"w-full h-full object-cover " + focalClass} 
                              />
                            ) : (
                              <div className="w-full h-full" style={{ backgroundColor: univ.bgColor || '#171717' }} />
                            )}
                            <div 
                              className={"absolute inset-0 bg-gradient-to-t " + (univ.bgGradient || "from-neutral-950 via-neutral-900 to-neutral-950")} 
                              style={{ opacity: overlayOp }}
                            />
                            <div className="absolute inset-0 p-1.5 flex flex-col justify-end text-white">
                              <span className="text-[6px] font-mono uppercase tracking-widest text-neutral-300 font-semibold truncate">{univ.subtitle}</span>
                              <h4 className="text-[9px] font-black uppercase text-white truncate">{univ.title}</h4>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={handleSaveUniverses}
              disabled={universesSaving}
              className="bg-[#E51E2B] hover:bg-red-700 text-white px-5 py-2.5 text-xs font-bold uppercase flex items-center gap-2 transition-colors shadow-xs"
            >
              {universesSaving ? <Loader2 className="w-4 h-4" /> : <Check className="w-4 h-4" />}
              <span>{universesSaving ? "Publishing to Backend..." : "Save & Publish Universes"}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB: DELIVERY SETTINGS & DISTANCE PRICING */}
      {activeTab === "delivery" && (
        <div className="space-y-4">
          <div className="bg-neutral-50 p-3.5 border border-neutral-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-sm font-bold uppercase text-neutral-900">Delivery Pricing & Distance Bands</h2>
              <p className="text-[11px] text-neutral-500">Configure base delivery fee (default ₹49), distance bands, serviceability limits, and test fee calculations.</p>
            </div>
            <button
              type="button"
              onClick={handleSaveDeliverySettings}
              disabled={deliverySaving}
              className="bg-[#E51E2B] hover:bg-red-700 text-white px-3.5 py-1.5 text-xs font-bold uppercase flex items-center gap-1.5 transition-colors shadow-xs"
            >
              {deliverySaving ? <Loader2 className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
              <span>{deliverySaving ? "Saving..." : "Save Delivery Settings"}</span>
            </button>
          </div>

          {/* Core Settings Form */}
          <div className="bg-white border border-neutral-200 p-4 space-y-4 text-xs">
            <span className="text-[10px] font-bold text-[#E51E2B] uppercase tracking-widest block">GLOBAL DELIVERY PARAMETERS</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="font-bold text-neutral-700 uppercase block mb-1">Default Delivery Fee (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={deliverySettings.defaultDeliveryFee}
                  onChange={function(e) {
                    const val = Number(e.target.value) || 0;
                    setDeliverySettings(Object.assign({}, deliverySettings, { defaultDeliveryFee: val }));
                  }}
                  className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                />
              </div>

              <div>
                <label className="font-bold text-neutral-700 uppercase block mb-1">Free Delivery Threshold (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={deliverySettings.freeShippingThreshold || 1999}
                  onChange={function(e) {
                    const val = Number(e.target.value) || 0;
                    setDeliverySettings(Object.assign({}, deliverySettings, { freeShippingThreshold: val }));
                  }}
                  className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                />
              </div>

              <div>
                <label className="font-bold text-neutral-700 uppercase block mb-1">Max Serviceable Distance ({deliverySettings.unit || 'km'})</label>
                <input
                  type="number"
                  min="1"
                  value={deliverySettings.maxServiceableDistance || 30}
                  onChange={function(e) {
                    const val = Number(e.target.value) || 30;
                    setDeliverySettings(Object.assign({}, deliverySettings, { maxServiceableDistance: val }));
                  }}
                  className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                />
              </div>

              <div>
                <label className="font-bold text-neutral-700 uppercase block mb-1">Distance-Based Pricing</label>
                <button
                  type="button"
                  onClick={function() {
                    setDeliverySettings(Object.assign({}, deliverySettings, { 
                      isDistancePricingEnabled: !deliverySettings.isDistancePricingEnabled 
                    }));
                  }}
                  className={"w-full p-2 border text-xs font-bold uppercase transition-colors " + (
                    deliverySettings.isDistancePricingEnabled 
                      ? "bg-emerald-600 text-white border-emerald-700" 
                      : "bg-neutral-100 text-neutral-600 border-neutral-300"
                  )}
                >
                  {deliverySettings.isDistancePricingEnabled ? "Enabled (Band Rules)" : "Disabled (Flat ₹" + deliverySettings.defaultDeliveryFee + ")"}
                </button>
              </div>
            </div>
          </div>

          {/* Distance Band Rules */}
          <div className="bg-white border border-neutral-200 p-4 space-y-3 text-xs">
            <div className="flex justify-between items-center border-b pb-2">
              <div>
                <span className="text-[10px] font-bold text-[#E51E2B] uppercase tracking-widest block">DISTANCE PRICING BANDS</span>
                <p className="text-[11px] text-neutral-500">Configurable fee brackets mapped to customer delivery distance.</p>
              </div>
              <button
                type="button"
                onClick={function() {
                  const newRule: DeliveryPricingRule = {
                    id: "rule-" + Date.now().toString(36),
                    name: "Custom Distance Band",
                    minDistanceKm: 30,
                    maxDistanceKm: 50,
                    fee: 199,
                    isEnabled: true
                  };
                  const updatedRules = (deliverySettings.pricingRules || []).concat([newRule]);
                  setDeliverySettings(Object.assign({}, deliverySettings, { pricingRules: updatedRules }));
                }}
                className="bg-neutral-900 hover:bg-[#E51E2B] text-white px-3 py-1 text-xs font-bold uppercase flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Band Rule</span>
              </button>
            </div>

            <div className="space-y-2">
              {(deliverySettings.pricingRules || []).map(function(rule: DeliveryPricingRule, rIdx: number) {
                return (
                  <div key={rule.id} className="p-3 bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 flex-1 w-full">
                      <div>
                        <label className="text-[9px] font-bold text-neutral-500 uppercase block">Rule Label</label>
                        <input
                          type="text"
                          value={rule.name}
                          onChange={function(e) {
                            const val = e.target.value;
                            const cp = [].concat(deliverySettings.pricingRules as any);
                            cp[rIdx] = Object.assign({}, cp[rIdx], { name: val });
                            setDeliverySettings(Object.assign({}, deliverySettings, { pricingRules: cp }));
                          }}
                          className="w-full p-1.5 border border-neutral-300 bg-white font-bold text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] font-bold text-neutral-500 uppercase block">Min Distance (km)</label>
                        <input
                          type="number"
                          value={rule.minDistanceKm}
                          onChange={function(e) {
                            const val = Number(e.target.value) || 0;
                            const cp = [].concat(deliverySettings.pricingRules as any);
                            cp[rIdx] = Object.assign({}, cp[rIdx], { minDistanceKm: val });
                            setDeliverySettings(Object.assign({}, deliverySettings, { pricingRules: cp }));
                          }}
                          className="w-full p-1.5 border border-neutral-300 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] font-bold text-neutral-500 uppercase block">Max Distance (km)</label>
                        <input
                          type="number"
                          value={rule.maxDistanceKm}
                          onChange={function(e) {
                            const val = Number(e.target.value) || 0;
                            const cp = [].concat(deliverySettings.pricingRules as any);
                            cp[rIdx] = Object.assign({}, cp[rIdx], { maxDistanceKm: val });
                            setDeliverySettings(Object.assign({}, deliverySettings, { pricingRules: cp }));
                          }}
                          className="w-full p-1.5 border border-neutral-300 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] font-bold text-neutral-500 uppercase block">Delivery Fee (₹)</label>
                        <input
                          type="number"
                          value={rule.fee}
                          onChange={function(e) {
                            const val = Number(e.target.value) || 0;
                            const cp = [].concat(deliverySettings.pricingRules as any);
                            cp[rIdx] = Object.assign({}, cp[rIdx], { fee: val });
                            setDeliverySettings(Object.assign({}, deliverySettings, { pricingRules: cp }));
                          }}
                          className="w-full p-1.5 border border-neutral-300 bg-white font-bold text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={function() {
                          const cp = [].concat(deliverySettings.pricingRules as any);
                          cp[rIdx] = Object.assign({}, cp[rIdx], { isEnabled: !cp[rIdx].isEnabled });
                          setDeliverySettings(Object.assign({}, deliverySettings, { pricingRules: cp }));
                        }}
                        className={"px-2.5 py-1 text-[10px] font-bold uppercase " + (rule.isEnabled ? "bg-emerald-100 text-emerald-800" : "bg-neutral-200 text-neutral-600")}
                      >
                        {rule.isEnabled ? "Active" : "Disabled"}
                      </button>
                      <button
                        type="button"
                        onClick={function() {
                          const cp = (deliverySettings.pricingRules || []).filter(function(_: any, i: number) { return i !== rIdx; });
                          setDeliverySettings(Object.assign({}, deliverySettings, { pricingRules: cp }));
                        }}
                        className="text-neutral-400 hover:text-red-600 p-1"
                        aria-label="Delete rule"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Calculator / Simulator */}
          <div className="bg-amber-50/60 border border-amber-200 p-4 space-y-3 text-xs">
            <div>
              <span className="text-[10px] font-bold text-amber-900 uppercase tracking-widest block">FEE SIMULATION & VERIFICATION TOOL</span>
              <p className="text-[11px] text-amber-800">Preview and test the exact delivery charge calculated for any test distance and bag subtotal before publishing.</p>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase text-neutral-700 block mb-1">Test Distance (km)</label>
                <input
                  type="number"
                  step="0.5"
                  value={simDistance}
                  onChange={function(e) { setSimDistance(e.target.value); }}
                  className="p-2 border border-amber-300 bg-white font-bold text-xs w-28"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-neutral-700 block mb-1">Test Subtotal (₹)</label>
                <input
                  type="number"
                  value={simSubtotal}
                  onChange={function(e) { setSimSubtotal(e.target.value); }}
                  className="p-2 border border-amber-300 bg-white font-bold text-xs w-28"
                />
              </div>

              <button
                type="button"
                onClick={handleRunDeliverySim}
                className="px-4 py-2 bg-neutral-900 hover:bg-[#E51E2B] text-white font-bold uppercase text-xs transition-colors"
              >
                Simulate Fee Calculation
              </button>
            </div>

            {simResult && (
              <div className="mt-3 p-3 bg-white border border-amber-300 rounded-sm space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase text-xs">
                    Simulated Fee: <span className="text-[#E51E2B]">₹{simResult.fee}</span>
                  </span>
                  <span className={"text-[10px] font-bold px-2 py-0.5 uppercase " + (simResult.isServiceable ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800")}>
                    {simResult.isServiceable ? "Serviceable" : "Outside Service Zone"}
                  </span>
                </div>
                <div className="text-[11px] text-neutral-600">
                  <strong>Explanation:</strong> {simResult.explanation}
                </div>
                {simResult.appliedRule && (
                  <div className="text-[10px] text-neutral-500 font-mono">
                    Rule: {simResult.appliedRule.name} ({simResult.appliedRule.minDistance}–{simResult.appliedRule.maxDistance} km)
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={handleSaveDeliverySettings}
              disabled={deliverySaving}
              className="bg-[#E51E2B] hover:bg-red-700 text-white px-5 py-2.5 text-xs font-bold uppercase flex items-center gap-2 transition-colors shadow-xs"
            >
              {deliverySaving ? <Loader2 className="w-4 h-4" /> : <Check className="w-4 h-4" />}
              <span>{deliverySaving ? "Saving..." : "Save Delivery Settings"}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS & TRACKING */}
      {activeTab === "orders" && (
        <AdminOrdersManager 
          ordersList={ordersList}
          setOrdersList={setOrdersList}
          currentUser={adminUser}
          navigate={navigate}
          showNotification={showNotification}
        />
      )}

      {/* TAB: CUSTOM ORDERS */}
      {activeTab === "custom_orders" && (
        <AdminCustomOrdersManager 
          currentUser={adminUser}
          navigate={navigate}
          showNotification={showNotification}
        />
      )}

      {/* TAB: SIZE CHARTS & FIT */}
      {activeTab === "size_charts" && (
        <AdminSizeChartManager
          products={productsList}
          showNotification={showNotification}
        />
      )}

      {/* TAB 5: COUPONS */}
      {activeTab === "coupons" && (
        <div className="space-y-4">
          <div className="bg-neutral-50 p-3.5 border border-neutral-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-sm font-bold uppercase text-neutral-900">Discount & Promo Codes</h2>
              <p className="text-[11px] text-neutral-500">Configure promotional vouchers, percentage cuts, and minimum cart tiers.</p>
            </div>
            <button
              type="button"
              onClick={function() { setIsCreatingCoupon(!isCreatingCoupon); }}
              className="bg-neutral-900 hover:bg-[#E51E2B] text-white px-3 py-1.5 text-xs font-bold uppercase flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isCreatingCoupon ? "Close Form" : "Create Coupon"}</span>
            </button>
          </div>

          {isCreatingCoupon && (
            <form onSubmit={handleCreateCouponSubmit} className="bg-white border-2 border-neutral-900 p-4 sm:p-5 space-y-4 text-xs">
              <span className="text-[10px] font-bold text-[#E51E2B] uppercase tracking-widest block">NEW PROMOTION</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-neutral-700 uppercase block mb-1">Coupon Code *</label>
                  <input
                    type="text"
                    placeholder="e.g. TH3EE10"
                    value={newCoupon.code}
                    onChange={function(e) { setNewCoupon(Object.assign({}, newCoupon, { code: e.target.value.toUpperCase() })); }}
                    className="w-full p-2 border border-neutral-300 font-bold uppercase bg-neutral-50"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold text-neutral-700 uppercase block mb-1">Discount Type</label>
                  <select
                    value={newCoupon.discountType}
                    onChange={function(e) { setNewCoupon(Object.assign({}, newCoupon, { discountType: e.target.value as any })); }}
                    className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (Rs.)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-neutral-700 uppercase block mb-1">
                    {newCoupon.discountType === 'percentage' ? 'Percentage Off (%)' : 'Amount Off (Rs.)'} *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={newCoupon.discountType === 'percentage' ? 100 : 10000}
                    value={newCoupon.discountValue}
                    onChange={function(e) { setNewCoupon(Object.assign({}, newCoupon, { discountValue: Number(e.target.value) })); }}
                    className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-neutral-700 uppercase block mb-1">Min Cart Value (Rs.)</label>
                  <input
                    type="number"
                    min="0"
                    value={newCoupon.minimumOrderAmount}
                    onChange={function(e) { setNewCoupon(Object.assign({}, newCoupon, { minimumOrderAmount: Number(e.target.value) })); }}
                    className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                  />
                </div>
                <div>
                  <label className="font-bold text-neutral-700 uppercase block mb-1">Max Discount Cap (Rs.)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Optional"
                    value={newCoupon.maximumDiscount || ''}
                    onChange={function(e) { setNewCoupon(Object.assign({}, newCoupon, { maximumDiscount: e.target.value ? Number(e.target.value) : undefined })); }}
                    className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                  />
                </div>
                <div>
                  <label className="font-bold text-neutral-700 uppercase block mb-1">Total Usage Limit</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 100"
                    value={newCoupon.usageLimit || ''}
                    onChange={function(e) { setNewCoupon(Object.assign({}, newCoupon, { usageLimit: e.target.value ? Number(e.target.value) : undefined })); }}
                    className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-neutral-700 uppercase block mb-1">Description</label>
                <input
                  type="text"
                  placeholder="e.g. 10% off on all streetwear drops"
                  value={newCoupon.description}
                  onChange={function(e) { setNewCoupon(Object.assign({}, newCoupon, { description: e.target.value })); }}
                  className="w-full p-2 border border-neutral-300 bg-neutral-50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={function() { setIsCreatingCoupon(false); }}
                  className="px-3 py-1.5 border border-neutral-300 hover:bg-neutral-100 uppercase font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#E51E2B] hover:bg-black text-white uppercase font-bold text-xs transition-colors"
                >
                  Publish Coupon
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-neutral-200 divide-y divide-neutral-200">
            {couponsLoading ? (
              <div className="p-8 text-center text-xs text-neutral-500">Loading coupons...</div>
            ) : couponsList.length === 0 ? (
              <div className="p-8 text-center text-xs text-neutral-400">
                No active promotional coupons found. Click "Create Coupon" above to add your first promo code.
              </div>
            ) : (
              couponsList.map(function(coupon) {
                return (
                  <div key={coupon.id || coupon.code} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:bg-neutral-50/70 transition-colors">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-xs tracking-wider bg-neutral-900 text-white px-2 py-0.5">
                          {coupon.code}
                        </span>
                        <span className={"text-[9px] font-bold px-2 py-0.5 uppercase " + (
                          coupon.isActive ? "bg-emerald-100 text-emerald-800" : "bg-neutral-100 text-neutral-600"
                        )}>
                          {coupon.isActive ? "ACTIVE" : "INACTIVE"}
                        </span>
                        <span className="text-xs font-bold text-[#E51E2B]">
                          {coupon.discountType === 'percentage' ? `${coupon.discountValue}% OFF` : `Rs. ${coupon.discountValue} OFF`}
                        </span>
                      </div>
                      {coupon.description && (
                        <div className="text-xs text-neutral-700">{coupon.description}</div>
                      )}
                      <div className="text-[10px] text-neutral-400 flex flex-wrap gap-x-3 gap-y-0.5">
                        <span>Min Cart: Rs. {coupon.minimumOrderAmount || 0}</span>
                        {coupon.maximumDiscount && <span>Max Cap: Rs. {coupon.maximumDiscount}</span>}
                        <span>Used: {coupon.usageCount || 0}{coupon.usageLimit ? ` / ${coupon.usageLimit}` : ' (unlimited)'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <button
                        type="button"
                        onClick={function() { handleToggleCouponStatus(coupon); }}
                        className={"px-3 py-1.5 text-xs font-bold uppercase transition-colors " + (
                          coupon.isActive ? "bg-neutral-100 hover:bg-neutral-200 text-neutral-800" : "bg-emerald-600 hover:bg-emerald-700 text-white"
                        )}
                      >
                        {coupon.isActive ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={function() { handleDeleteCoupon(coupon.id, coupon.code); }}
                        className="p-1.5 text-neutral-400 hover:text-red-600 transition-colors"
                        title="Delete Coupon"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB: REWARD CLUB */}
      {activeTab === "loyalty" && (
        <AdminLoyaltyManager
          currentUser={adminUser}
          showNotification={showNotification}
        />
      )}

      {/* TAB 6: SALES & PERFORMANCE */}
      {activeTab === "reports" && (
        <div className="space-y-4">
          <div className="bg-neutral-50 p-3.5 border border-neutral-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-sm font-bold uppercase text-neutral-900">Sales & Performance Analytics</h2>
              <p className="text-[11px] text-neutral-500">Live order metrics, average order value, warehouse units, and CSV ledger downloads.</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExportOrdersCsv}
                className="bg-neutral-900 hover:bg-[#E51E2B] text-white px-3 py-1.5 text-xs font-bold uppercase flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Orders CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportInventoryCsv}
                className="bg-neutral-900 hover:bg-[#E51E2B] text-white px-3 py-1.5 text-xs font-bold uppercase flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Inventory CSV</span>
              </button>
            </div>
          </div>

          {/* Key Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white p-3.5 border border-neutral-200 space-y-1">
              <span className="text-[10px] text-neutral-500 uppercase font-bold block">Gross Revenue</span>
              <div className="text-base sm:text-lg font-black text-neutral-900">
                Rs. {((reportsSummary?.totalRevenue ?? ordersList.reduce((acc: number, o: any) => acc + (Number(o.total) || 0), 0))).toLocaleString('en-IN')}
              </div>
            </div>

            <div className="bg-white p-3.5 border border-neutral-200 space-y-1">
              <span className="text-[10px] text-neutral-500 uppercase font-bold block">Total Orders</span>
              <div className="text-base sm:text-lg font-black text-neutral-900">
                {reportsSummary?.totalOrders ?? ordersList.length}
              </div>
            </div>

            <div className="bg-white p-3.5 border border-neutral-200 space-y-1">
              <span className="text-[10px] text-neutral-500 uppercase font-bold block">Avg Order Value</span>
              <div className="text-base sm:text-lg font-black text-neutral-900">
                Rs. {((reportsSummary?.averageOrderValue ?? (ordersList.length > 0 ? Math.round(ordersList.reduce((acc: number, o: any) => acc + (Number(o.total) || 0), 0) / ordersList.length) : 0))).toLocaleString('en-IN')}
              </div>
            </div>

            <div className="bg-white p-3.5 border border-neutral-200 space-y-1">
              <span className="text-[10px] text-neutral-500 uppercase font-bold block">Delivered Orders</span>
              <div className="text-base sm:text-lg font-black text-emerald-700">
                {reportsSummary?.completedOrders ?? ordersList.filter((o: any) => o.status === 'Delivered').length}
              </div>
            </div>

            <div className="bg-white p-3.5 border border-neutral-200 space-y-1">
              <span className="text-[10px] text-neutral-500 uppercase font-bold block">In Flight / Pending</span>
              <div className="text-base sm:text-lg font-black text-amber-700">
                {reportsSummary?.pendingOrders ?? ordersList.filter((o: any) => o.status !== 'Delivered').length}
              </div>
            </div>

            <div className="bg-white p-3.5 border border-neutral-200 space-y-1">
              <span className="text-[10px] text-neutral-500 uppercase font-bold block">Warehouse Units</span>
              <div className="text-base sm:text-lg font-black text-neutral-900">
                {reportsSummary?.totalStockUnits || productsList.reduce((acc: number, p: any) => {
                  let sub = 0;
                  if (p.inventory) {
                    Object.values(p.inventory).forEach((colInv: any) => {
                      Object.values(colInv || {}).forEach((q: any) => { sub += Number(q) || 0; });
                    });
                  }
                  return acc + sub;
                }, 0)}
              </div>
            </div>
          </div>

          {/* Catalog Performance Breakdown */}
          <div className="bg-white border border-neutral-200 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-900">Catalog Inventory Breakdown</h3>
            <div className="divide-y divide-neutral-100">
              {productsList.map(function(prod) {
                let prodStock = 0;
                if (prod.inventory) {
                  Object.values(prod.inventory).forEach(function(colInv: any) {
                    Object.values(colInv || {}).forEach(function(q: any) { prodStock += Number(q) || 0; });
                  });
                }
                return (
                  <div key={prod.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-neutral-900 uppercase">{prod.name}</span>
                      <span className="text-neutral-400 text-[10px] ml-2">SKU: {prod.sku || prod.id} • Rs. {prod.price}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-neutral-700">{prodStock} units</span>
                      <span className={"text-[9px] font-bold px-1.5 py-0.5 uppercase " + (prod.inStock ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800")}>
                        {prod.inStock ? "In Stock" : "Out of Stock"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: SETTINGS */}
      {activeTab === "settings" && (
        <div className="space-y-5">
          <div className="bg-neutral-50 p-3.5 border border-neutral-200">
            <h2 className="text-sm font-bold uppercase text-neutral-900">Store Identity & WhatsApp Dispatch</h2>
            <p className="text-[11px] text-neutral-500">Configure public domain, WhatsApp hotline, and banner notifications.</p>
          </div>

          <div className="bg-white border border-neutral-200 p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-bold text-neutral-700 uppercase block mb-1">Official Domain</label>
                <input
                  type="text"
                  value={storeBrand.domain}
                  onChange={function(e) {
                    const val = e.target.value;
                    setStoreBrand(function(prev) { return Object.assign({}, prev, { domain: val }); });
                  }}
                  className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                />
              </div>

              <div>
                <label className="font-bold text-neutral-700 uppercase block mb-1">WhatsApp Phone (International Digits)</label>
                <input
                  type="text"
                  value={storeBrand.whatsappPhone}
                  onChange={function(e) {
                    const val = e.target.value;
                    setStoreBrand(function(prev) { return Object.assign({}, prev, { whatsappPhone: val }); });
                  }}
                  className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                />
              </div>

              <div>
                <label className="font-bold text-neutral-700 uppercase block mb-1">WhatsApp Display Text</label>
                <input
                  type="text"
                  value={storeBrand.whatsappDisplay}
                  onChange={function(e) {
                    const val = e.target.value;
                    setStoreBrand(function(prev) { return Object.assign({}, prev, { whatsappDisplay: val }); });
                  }}
                  className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                />
              </div>

              <div>
                <label className="font-bold text-neutral-700 uppercase block mb-1">Free Shipping Threshold (Rs.)</label>
                <input
                  type="number"
                  value={storeBrand.freeShippingLimit}
                  onChange={function(e) {
                    const val = Number(e.target.value);
                    setStoreBrand(function(prev) { return Object.assign({}, prev, { freeShippingLimit: val }); });
                  }}
                  className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-neutral-700 uppercase block mb-1">Top Announcement Banner</label>
              <input
                type="text"
                value={storeBrand.announcementText}
                onChange={function(e) {
                  const val = e.target.value;
                  setStoreBrand(function(prev) { return Object.assign({}, prev, { announcementText: val }); });
                }}
                className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
              />
            </div>

            <div className="bg-neutral-900 text-white p-4 space-y-2 mt-4">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block">
                STEALTH TRIGGERS & SHORTCUTS
              </span>
              <p className="text-neutral-300 text-xs leading-relaxed">
                Press <kbd className="bg-neutral-800 px-2 py-0.5 border border-neutral-700 text-[#E51E2B] font-bold">Ctrl</kbd> + <kbd className="bg-neutral-800 px-2 py-0.5 border border-neutral-700 text-[#E51E2B] font-bold">Shift</kbd> + <kbd className="bg-neutral-800 px-2 py-0.5 border border-neutral-700 text-[#E51E2B] font-bold">A</kbd> (or <kbd className="bg-neutral-800 px-2 py-0.5 border border-neutral-700 text-[#E51E2B] font-bold">Cmd</kbd> on macOS) anywhere on the storefront to immediately open this Atelier Command Center. Or triple-click the footer copyright line.
              </p>
            </div>

            <div className="pt-2 flex justify-between items-center">
              <button
                type="button"
                onClick={handleFactoryReset}
                className="px-4 py-2 border border-red-300 text-red-600 hover:bg-red-50 text-xs font-bold uppercase transition-colors"
              >
                Restore Factory Defaults
              </button>

              <button
                type="button"
                onClick={function() {
                  settingsService.saveStoreBrandConfig(storeBrand).then(function() {
                    showNotification("Settings saved successfully to InsForge");
                  }).catch(function(err) {
                    showNotification("Failed to save settings: " + (err?.message || 'Error'));
                  });
                }}
                className="bg-[#E51E2B] hover:bg-black text-white px-5 py-2.5 text-xs font-bold uppercase transition-colors shadow-xs"
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Studio Edit / Create Modal */}
      {editingProduct && (
        <ProductStudioModal 
          product={editingProduct}
          universeCategoriesList={universeCategoriesList}
          onClose={function() { setEditingProduct(null); }}
          onSave={function(updated) {
            if (!adminUser || !adminUser.id) {
              showNotification("Authentication required: Please lock and sign in as administrator.");
              setIsUnlocked(false);
              return;
            }
            // Sanitize slug to URL-friendly lowercase hyphenated form to ensure flawless route matching
            const safeSlug = (updated.slug || updated.name || 'custom-drop')
              .toLowerCase()
              .trim()
              .replace(/[\s_]+/g, '-')
              .replace(/[^a-z0-9-]/g, '');
            const sanitizedProduct = Object.assign({}, updated, { slug: safeSlug });

            productsService.saveProduct(sanitizedProduct).then(function(saved) {
              setProductsList(function(prev) {
                const idx = prev.findIndex(function(p) { return p.id === saved.id || p.slug === saved.slug; });
                if (idx > -1) {
                  const c = [].concat(prev);
                  c[idx] = saved;
                  return c;
                }
                return [saved].concat(prev);
              });
              broadcastCatalogChange({ type: 'PRODUCT_SAVED', productId: saved.id });
              showNotification("Product saved & published to storefront");
            }).catch(function(err: any) {
              const msg = err?.message || 'Error';
              if (msg.includes('permission denied') || msg.includes('row-level security')) {
                showNotification("Session expired: Please lock and sign in again as administrator.");
                setIsUnlocked(false);
              } else {
                showNotification("Failed to save product: " + msg);
              }
            });
            setEditingProduct(null);
          }}
        />
      )}
    </div>
  );
}

function ProductStudioModal({ product, universeCategoriesList, onClose, onSave }) {
  const [form, setForm] = useState(Object.assign({}, product));

  const handleChange = function(key, val) {
    const updated = Object.assign({}, form);
    updated[key] = val;
    setForm(updated);
  };

  const handleAddColor = function() {
    const newCol = {
      name: "New Color " + (form.colors ? form.colors.length + 1 : 1),
      hex: "#111111",
      images: ["tshirts/IMg 1.jpeg"]
    };
    const nextCols = (form.colors || []).concat([newCol]);
    handleChange("colors", nextCols);
  };

  const handleRemoveColor = function(idx) {
    const nextCols = (form.colors || []).filter(function(_, i) { return i !== idx; });
    handleChange("colors", nextCols);
  };

  const handleColorChange = function(idx, key, val) {
    const nextCols = [].concat(form.colors || []);
    nextCols[idx] = Object.assign({}, nextCols[idx]);
    nextCols[idx][key] = val;
    handleChange("colors", nextCols);
  };

  const handleColorImageChange = function(colIdx, imgIdx, val) {
    const nextCols = [].concat(form.colors || []);
    nextCols[colIdx] = Object.assign({}, nextCols[colIdx]);
    const nextImgs = [].concat(nextCols[colIdx].images || []);
    nextImgs[imgIdx] = val;
    nextCols[colIdx].images = nextImgs;
    handleChange("colors", nextCols);
  };

  const handleAddColorImage = function(colIdx) {
    const nextCols = [].concat(form.colors || []);
    nextCols[colIdx] = Object.assign({}, nextCols[colIdx]);
    nextCols[colIdx].images = (nextCols[colIdx].images || []).concat(["tshirts/IMg 1.jpeg"]);
    handleChange("colors", nextCols);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 font-mono">
      <div className="bg-white max-w-3xl w-full p-5 sm:p-6 shadow-2xl relative max-h-[92vh] overflow-y-auto space-y-5">
        <div className="flex justify-between items-center pb-3 border-b">
          <div>
            <span className="text-[9px] font-bold text-[#E51E2B] uppercase">PRODUCT STUDIO</span>
            <h3 className="text-base sm:text-lg font-black uppercase text-neutral-900">
              {form.id ? "Edit Garment Drop" : "Create New Drop"}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 hover:text-red-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1">
            <label className="font-bold text-neutral-700 uppercase">Product Title</label>
            <input 
              type="text" 
              value={form.name || ""} 
              onChange={function(e) { handleChange("name", e.target.value); }} 
              className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
            />
          </div>

          <div className="space-y-1">
            <label className="font-bold text-neutral-700 uppercase">URL Slug</label>
            <input 
              type="text" 
              value={form.slug || ""} 
              onChange={function(e) { handleChange("slug", e.target.value); }} 
              className="w-full p-2 border border-neutral-300 bg-neutral-50"
            />
          </div>

          <div className="space-y-1">
            <label className="font-bold text-neutral-700 uppercase">Selling Price (Rs.)</label>
            <input 
              type="number" 
              value={form.price || 0} 
              onChange={function(e) { handleChange("price", Number(e.target.value)); }} 
              className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
            />
          </div>

          <div className="space-y-1">
            <label className="font-bold text-neutral-700 uppercase">Compare-At Price (Rs.)</label>
            <input 
              type="number" 
              value={form.originalPrice || 0} 
              onChange={function(e) { handleChange("originalPrice", Number(e.target.value)); }} 
              className="w-full p-2 border border-neutral-300 bg-neutral-50"
            />
          </div>

          <div className="space-y-1">
            <label className="font-bold text-neutral-700 uppercase">Garment Category</label>
            <select
              value={form.category || "T-Shirts"}
              onChange={function(e) { handleChange("category", e.target.value); }}
              className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
            >
              <option value="T-Shirts">T-Shirts</option>
              <option value="Hoodies & Sweats">Hoodies & Sweats</option>
              <option value="Jackets & Outerwear">Jackets & Outerwear</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-neutral-700 uppercase">Franchise Universe</label>
            <select
              value={form.universeId || "tfi"}
              onChange={function(e) { handleChange("universeId", e.target.value); }}
              className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
            >
              {universeCategoriesList.map(function(u) {
                return <option key={u.id} value={u.id}>{u.title} ({u.subtitle})</option>;
              })}
            </select>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-neutral-700 uppercase">Subcategory / Franchise Tag</label>
            <input 
              type="text" 
              value={form.subcategory || ""} 
              onChange={function(e) { handleChange("subcategory", e.target.value); }} 
              className="w-full p-2 border border-neutral-300 bg-neutral-50"
            />
          </div>

          <div className="space-y-1">
            <label className="font-bold text-neutral-700 uppercase">Badge Label</label>
            <input 
              type="text" 
              value={form.badge || ""} 
              placeholder="e.g. LIMITED EDITION, NEW DROP"
              onChange={function(e) { handleChange("badge", e.target.value); }} 
              className="w-full p-2 border border-neutral-300 bg-neutral-50 font-bold"
            />
          </div>

          <div className="space-y-1">
            <label className="font-bold text-neutral-700 uppercase">Fabric Weight (GSM)</label>
            <input 
              type="text" 
              value={form.gsm || "240 GSM"} 
              onChange={function(e) { handleChange("gsm", e.target.value); }} 
              className="w-full p-2 border border-neutral-300 bg-neutral-50"
            />
          </div>

          <div className="space-y-1">
            <label className="font-bold text-neutral-700 uppercase">Silhoutte Fit</label>
            <input 
              type="text" 
              value={form.fit || "Relaxed Boxy Cut"} 
              onChange={function(e) { handleChange("fit", e.target.value); }} 
              className="w-full p-2 border border-neutral-300 bg-neutral-50"
            />
          </div>
        </div>

        <div className="space-y-1 text-xs">
          <label className="font-bold text-neutral-700 uppercase">Garment Description</label>
          <textarea 
            rows={3}
            value={form.description || ""}
            onChange={function(e) { handleChange("description", e.target.value); }}
            className="w-full p-2 border border-neutral-300 bg-neutral-50 text-xs leading-relaxed"
          />
        </div>

        {/* Colorways & Image Galleries */}
        <div className="space-y-3 pt-3 border-t">
          <div className="flex justify-between items-center">
            <label className="text-xs font-bold uppercase text-neutral-900">Colorways & Image Galleries</label>
            <button
              type="button"
              onClick={handleAddColor}
              className="text-[11px] bg-neutral-900 text-white px-2.5 py-1 uppercase font-bold"
            >
              + Add Colorway
            </button>
          </div>

          <div className="space-y-3">
            {(form.colors || []).map(function(col, cIdx) {
              return (
                <div key={cIdx} className="p-3 bg-neutral-50 border border-neutral-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input 
                        type="color" 
                        value={col.hex} 
                        onChange={function(e) { handleColorChange(cIdx, "hex", e.target.value); }}
                        className="w-7 h-7 p-0 border-0 cursor-pointer bg-transparent"
                      />
                      <input 
                        type="text" 
                        value={col.name} 
                        onChange={function(e) { handleColorChange(cIdx, "name", e.target.value); }}
                        className="p-1 border border-neutral-300 text-xs font-bold bg-white"
                      />
                    </div>
                    {form.colors.length > 1 && (
                      <button
                        type="button"
                        onClick={function() { handleRemoveColor(cIdx); }}
                        className="text-neutral-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5 pl-2">
                    <span className="text-[10px] font-bold text-neutral-500 uppercase block">Photoshoot Angles (R2 / URL)</span>
                    {(col.images || []).map(function(imgRef, imgIdx) {
                      return (
                        <div key={imgIdx} className="flex items-center gap-2">
                          <img 
                            src={resolveProductImageUrl(imgRef)} 
                            onError={handleImageLoadError} 
                            alt="" 
                            className="w-7 h-9 object-cover bg-neutral-200 shrink-0" 
                          />
                          <input 
                            type="text" 
                            value={imgRef} 
                            onChange={function(e) { handleColorImageChange(cIdx, imgIdx, e.target.value); }}
                            className="w-full p-1 border border-neutral-300 text-[11px] bg-white"
                            placeholder="R2 image path or URL"
                          />
                          <label className="cursor-pointer bg-neutral-900 hover:bg-[#E51E2B] text-white px-2 py-1 text-[10px] font-bold uppercase shrink-0 transition-colors">
                            Upload
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async function(e) {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                try {
                                  const res = await uploadService.uploadImage(file, 'products');
                                  if (res && res.url) {
                                    handleColorImageChange(cIdx, imgIdx, res.url);
                                  }
                                } catch (err: any) {
                                  alert('Upload failed: ' + (err?.message || err));
                                }
                              }}
                            />
                          </label>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={function() { handleAddColorImage(cIdx); }}
                      className="text-[10px] text-[#E51E2B] font-bold uppercase underline pt-1 block"
                    >
                      + Add Photo Angle
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border font-bold uppercase text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={function() { onSave(form); }}
            className="px-5 py-2 bg-neutral-900 hover:bg-[#E51E2B] text-white font-bold uppercase text-xs transition-colors"
          >
            Save & Publish
          </button>
        </div>
      </div>
    </div>
  );
}