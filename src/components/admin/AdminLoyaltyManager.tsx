import React, { useState, useEffect, useCallback } from 'react';
import {
  loyaltyService,
  type LoyaltySettings,
  DEFAULT_LOYALTY_SETTINGS
} from '../../services/loyalty.service';
import { downloadPassBadge, renderPassBadgeBlob } from '../common/PassQRCodes';
import { uploadService } from '../../services/upload.service';
import type { AuthUser } from '../../types/auth';

interface AdminLoyaltyManagerProps {
  currentUser: AuthUser | null;
  showNotification: (data: any) => void;
}

// Inline SVG icons
const Award = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="7" />
    <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
  </svg>
);

const Check = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const RefreshCw = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
    <path d="M21 3v5h-5" />
    <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
    <path d="M8 16H3v5" />
  </svg>
);

const Plus = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const Sliders = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="4" y1="21" x2="4" y2="14" />
    <line x1="4" y1="10" x2="4" y2="3" />
    <line x1="12" y1="21" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12" y2="3" />
    <line x1="20" y1="21" x2="20" y2="16" />
    <line x1="20" y1="12" x2="20" y2="3" />
    <line x1="1" y1="14" x2="7" y2="14" />
    <line x1="9" y1="8" x2="15" y2="8" />
    <line x1="17" y1="16" x2="23" y2="16" />
  </svg>
);

const Shield = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

const Package = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="16.5" y1="9.4" x2="7.5" y2="4.21" />
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
);

export const AdminLoyaltyManager: React.FC<AdminLoyaltyManagerProps> = ({
  currentUser,
  showNotification
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'claims' | 'ledger' | 'adjust' | 'audit' | 'settings'>('claims');
  const [loading, setLoading] = useState(false);

  // Data states
  const [stamps, setStamps] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: string; email: string; full_name: string; phone?: string }>>([]);

  // Settings state
  const [settings, setSettings] = useState<LoyaltySettings>(DEFAULT_LOYALTY_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);

  // Manual adjustment form state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [manualDelta, setManualDelta] = useState<number>(1);
  const [manualReason, setManualReason] = useState<string>('');
  const [adjusting, setAdjusting] = useState<boolean>(false);
  const [lastAwardShare, setLastAwardShare] = useState<{
    customerName: string;
    email: string;
    phone: string;
    memberCode: string;
    stampsCount: number;
    passImageUrl: string;
    whatsappMessage: string;
    emailSubject: string;
    emailBody: string;
  } | null>(null);
  const [downloadingPassImg, setDownloadingPassImg] = useState(false);
  const [preparingShare, setPreparingShare] = useState(false);

  const prepareLoyaltyShareForCustomer = async (customerId: string, deltaAdded = 0, reason = '') => {
    const targetCust = customers.find((c) => c.id === customerId);
    if (!targetCust) {
      showNotification({ type: 'error', message: 'Please select a customer first.' });
      return;
    }

    setPreparingShare(true);
    try {
      const fullName = targetCust.full_name || 'Cult Member';
      const firstName = fullName.split(' ')[0];
      const cleanPhone = String(targetCust.phone || '').replace(/\D/g, '');
      const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
      const existingActiveForCust = stamps.filter(
        (s) => s.customer_id === customerId && s.status === 'active'
      ).length;
      const totalRequired = settings.stampsPerReward || 7;
      const updatedStamps = Math.min(totalRequired, existingActiveForCust + Math.max(0, deltaAdded));
      const remaining = Math.max(0, totalRequired - updatedStamps);
      const memberCode = customerId.slice(-6).toUpperCase();
      const dateStr = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).toUpperCase();
      const verifyUrl = `https://th3ee.in/verify-pass?member=${encodeURIComponent(memberCode)}`;

      let passImageUrl = verifyUrl;
      let passShareLink = verifyUrl;
      const stampLabel = `${updatedStamps.toString().padStart(2, '0')}/${totalRequired.toString().padStart(2, '0')}`;
      try {
        const passAsset = await renderPassBadgeBlob({
          memberName: fullName,
          memberEmail: targetCust.email || '',
          memberCode,
          stampsCount: updatedStamps,
          totalStamps: totalRequired,
          dateStr,
          verificationUrl: verifyUrl
        });
        if (passAsset) {
          const passFile = new File([passAsset.blob], passAsset.filename, { type: 'image/png' });
          const uploaded = await uploadService.uploadImage(passFile, 'passes');
          if (uploaded?.url) {
            passImageUrl = uploaded.url;
            const imgPath = uploaded.key || uploaded.url;
            passShareLink = `https://th3ee.in/pass-card?img=${encodeURIComponent(imgPath)}&member=${encodeURIComponent(memberCode)}&stamps=${encodeURIComponent(stampLabel)}`;
          }
        }
      } catch (imgErr) {
        console.warn('Auto pass image upload note:', imgErr);
      }

      const headline =
        deltaAdded > 0
          ? `Hey ${firstName}! 🔥 You just earned +${deltaAdded} Official TH3EE Loyalty Badge${deltaAdded > 1 ? 's' : ''}${reason ? ` (${reason})` : ''}!`
          : `Hey ${firstName}! 🔥 Here is your Official TH3EE Loyalty Member Pass (${stampLabel} Badges Collected)!`;

      const whatsappMessage = [
        headline,
        '',
        `Collect ${totalRequired} badges to unlock a FREE 240 GSM Heavyweight Cult Tee. Plus, we have live drop offers & FREE delivery on orders ₹1,499+ waiting for you!`,
        '',
        `Shop your next drop now: https://th3ee.in/shop`,
        `Your Official Member Pass: ${passShareLink}`
      ].join('\n');

      const emailSubject =
        deltaAdded > 0
          ? `You Earned a TH3EE Official Loyalty Badge (${stampLabel}) — Shop Again for Your Free Gift!`
          : `Your TH3EE Official Loyalty Member Pass (${stampLabel}) — Live Offers Inside!`;

      const emailBody = [
        `Dear ${fullName},`,
        '',
        `Thank you for being part of the TH3EE Official Cult!`,
        '',
        `LOYALTY BADGE UPDATE`,
        ...(deltaAdded > 0 ? [`• Badges Earned: +${deltaAdded} Official Stamp${deltaAdded > 1 ? 's' : ''}`] : []),
        `• Current Progress: ${stampLabel} Stamps (Member ID: TH3EE-${memberCode})`,
        remaining === 0
          ? `• Reward Status: UNLOCKED — Your FREE GIFT (Complimentary 240 GSM Cult Tee) is ready to claim!`
          : `• Next Milestone: Earn ${remaining} more badge${remaining === 1 ? '' : 's'} on your next orders to receive a FREE GIFT (Complimentary 240 GSM Heavyweight Cult Tee).`,
        '',
        `YOUR OFFICIAL MEMBER PASS`,
        `View your Official Member Pass Card:`,
        passShareLink,
        '',
        `LIVE OFFERS FOR YOUR NEXT SHOP`,
        `• Active drop offers waiting on the store`,
        `• FREE Delivery on all orders of ₹1,499 or above`,
        `• Shop the next drop here: https://th3ee.in/shop`,
        '',
        `Warm regards,`,
        `Team TH3EE`,
        `Official Support: support@th3ee.in | https://th3ee.in`
      ].join('\n');

      setLastAwardShare({
        customerName: fullName,
        email: targetCust.email || '',
        phone: waPhone,
        memberCode,
        stampsCount: updatedStamps,
        passImageUrl,
        whatsappMessage,
        emailSubject,
        emailBody
      });
    } finally {
      setPreparingShare(false);
    }
  };

  // Search filter
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Load all loyalty data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ledger, sets, custs] = await Promise.all([
        loyaltyService.adminGetFullLoyaltyLedger(),
        loyaltyService.getLoyaltySettings(),
        loyaltyService.adminGetAllCustomers()
      ]);
      setStamps(ledger.stamps);
      setClaims(ledger.claims);
      setAuditLogs(ledger.auditLogs);
      setSettings(sets);
      setCustomers(custs);
      if (custs.length > 0 && !selectedCustomerId) {
        setSelectedCustomerId(custs[0].id);
      }
    } catch (err) {
      console.warn('Failed to load loyalty admin data:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedCustomerId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Save Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await loyaltyService.updateLoyaltySettings(settings);
      setSettings(updated);
      showNotification('Loyalty settings saved and published');
    } catch {
      showNotification({ type: 'error', message: 'Failed to update settings' });
    } finally {
      setSavingSettings(false);
    }
  };

  // Handle Manual Stamp Adjustment
  const handleExecuteAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId) {
      showNotification({ type: 'error', message: 'Please select a customer.' });
      return;
    }
    if (!manualReason.trim()) {
      showNotification({ type: 'error', message: 'Mandatory reason is required for loyalty audit logging.' });
      return;
    }

    setAdjusting(true);
    const adminEmail = currentUser?.email || 'admin@th3ee.in';
    const result = await loyaltyService.adminAdjustStamps(
      selectedCustomerId,
      manualDelta,
      manualReason.trim(),
      adminEmail
    );
    setAdjusting(false);

    if (result.success) {
      showNotification(`Successfully adjusted ${manualDelta > 0 ? `+${manualDelta}` : manualDelta} stamps.`);
      if (manualDelta > 0) {
        await prepareLoyaltyShareForCustomer(selectedCustomerId, manualDelta, manualReason.trim());
      }
      setManualReason('');
      loadData();
    } else {
      showNotification({ type: 'error', message: result.error || 'Adjustment failed.' });
    }
  };

  // Handle Claim Status Update
  const handleUpdateClaimStatus = async (
    claimId: string,
    newStatus: 'claimed' | 'processing' | 'fulfilled' | 'cancelled'
  ) => {
    const res = await loyaltyService.adminUpdateClaimStatus(claimId, newStatus);
    if (res.success) {
      showNotification(`Reward claim updated to ${newStatus.toUpperCase()}`);
      loadData();
    } else {
      showNotification({ type: 'error', message: res.error || 'Update failed' });
    }
  };

  // Filtered stamps and claims
  const filteredStamps = stamps.filter((s) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      (s.customer_email || '').toLowerCase().includes(term) ||
      (s.order_number || '').toLowerCase().includes(term) ||
      (s.customers?.full_name || '').toLowerCase().includes(term)
    );
  });

  const filteredClaims = claims.filter((c) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      (c.claim_code || '').toLowerCase().includes(term) ||
      (c.customer_email || '').toLowerCase().includes(term) ||
      (c.selected_product_name || '').toLowerCase().includes(term) ||
      (c.customers?.full_name || '').toLowerCase().includes(term)
    );
  });

  const activeStampsCount = stamps.filter(s => s.status === 'active').length;
  const pendingClaimsCount = claims.filter(c => c.status === 'claimed' || c.status === 'processing').length;

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Top Banner & KPI Summary */}
      <div className="bg-neutral-900 text-white p-5 sm:p-6 border-2 border-neutral-800 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#E51E2B] rounded-xs" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E51E2B]">
              ATELIER REWARD MANAGEMENT
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-white mt-1">
            TH3EE REWARD CLUB COMMAND
          </h2>
          <p className="text-neutral-400 text-xs font-sans mt-0.5">
            Oversee collectible punchcards, fulfill unlocked free silhouettes, and maintain tamper-proof audit trails.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="px-3 py-2 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold uppercase tracking-wider border border-neutral-700 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Ledger</span>
          </button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-neutral-200 p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-neutral-400 block">Programme Status</span>
          <span className={`text-base font-black uppercase mt-1 inline-block ${settings.enabled ? 'text-emerald-700' : 'text-red-700'}`}>
            {settings.enabled ? 'Active / Online' : 'Suspended'}
          </span>
          <span className="text-[10px] text-neutral-400 block mt-0.5">7 stamps = 1 Cult Tee</span>
        </div>

        <div className="bg-white border border-neutral-200 p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-neutral-400 block">Active Stamps</span>
          <span className="text-base font-black text-neutral-900 mt-1 inline-block">
            {activeStampsCount}
          </span>
          <span className="text-[10px] text-neutral-400 block mt-0.5">Total across patrons</span>
        </div>

        <div className="bg-white border border-neutral-200 p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-neutral-400 block">Reward Claims</span>
          <span className="text-base font-black text-neutral-900 mt-1 inline-block">
            {claims.length}
          </span>
          <span className="text-[10px] text-amber-600 block mt-0.5">{pendingClaimsCount} awaiting dispatch</span>
        </div>

        <div className="bg-white border border-neutral-200 p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-neutral-400 block">Audit Log Entries</span>
          <span className="text-base font-black text-neutral-900 mt-1 inline-block">
            {auditLogs.length}
          </span>
          <span className="text-[10px] text-neutral-400 block mt-0.5">Manual adjustments</span>
        </div>
      </div>

      {/* Sub-tab Navigation */}
      <div className="flex border-b border-neutral-200 overflow-x-auto gap-2 pb-0.5">
        {[
          { id: 'claims', label: `Reward Claims (${claims.length})`, icon: Package },
          { id: 'ledger', label: `Stamp Ledger (${stamps.length})`, icon: Award },
          { id: 'adjust', label: 'Manual Adjustment Tool', icon: Plus },
          { id: 'audit', label: `Audit Log (${auditLogs.length})`, icon: Shield },
          { id: 'settings', label: 'Club Settings', icon: Sliders }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`px-3.5 py-2 text-xs font-bold uppercase whitespace-nowrap flex items-center gap-2 transition-all border-b-2 cursor-pointer ${
                isActive
                  ? 'border-[#E51E2B] text-[#E51E2B] bg-red-50/50'
                  : 'border-transparent text-neutral-600 hover:text-black hover:border-neutral-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. REWARD CLAIMS SUB-TAB */}
      {activeSubTab === 'claims' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-neutral-50 p-3 border border-neutral-200">
            <div>
              <h3 className="font-bold uppercase text-neutral-900">Patron Reward Claims Queue</h3>
              <p className="text-[11px] text-neutral-500 font-sans">
                Review unlocked customer free silhouettes and update dispatch fulfillment status.
              </p>
            </div>
            <input
              type="text"
              placeholder="Search by claim code or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="p-1.5 border border-neutral-300 bg-white font-mono text-xs w-full sm:w-64"
            />
          </div>

          {filteredClaims.length === 0 ? (
            <div className="p-12 text-center text-neutral-400 bg-white border border-neutral-200">
              No reward claims found.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredClaims.map((claim) => {
                const addr = claim.shipping_address || {};
                return (
                  <div key={claim.id} className="bg-white border-2 border-neutral-200 p-4 sm:p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-sm text-[#E51E2B] font-mono">{claim.claim_code}</span>
                        <span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-xs ${
                          claim.status === 'fulfilled'
                            ? 'bg-emerald-100 text-emerald-800'
                            : claim.status === 'processing'
                            ? 'bg-blue-100 text-blue-800'
                            : claim.status === 'cancelled'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {claim.status}
                        </span>
                      </div>
                      <span className="text-[11px] text-neutral-400">
                        Claimed on {new Date(claim.claimed_at).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-sans">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-neutral-400 block font-mono">Patron</span>
                        <p className="font-bold text-neutral-900 mt-0.5">{claim.customers?.full_name || 'Customer'}</p>
                        <p className="text-neutral-500 font-mono text-[11px]">{claim.customer_email}</p>
                      </div>

                      <div>
                        <span className="text-[10px] font-bold uppercase text-neutral-400 block font-mono">Reward Silhouette</span>
                        <p className="font-bold text-neutral-900 mt-0.5">{claim.selected_product_name || claim.reward_title}</p>
                        <p className="text-neutral-600">Size: <strong className="font-mono text-neutral-900">{claim.selected_size || 'L'}</strong> • Color: {claim.selected_color || 'Cult Colorway'}</p>
                      </div>

                      <div>
                        <span className="text-[10px] font-bold uppercase text-neutral-400 block font-mono">Delivery Destination</span>
                        <p className="text-neutral-700 mt-0.5 text-[11px] leading-relaxed">
                          {addr.fullName ? <strong>{addr.fullName} • {addr.phone}<br /></strong> : null}
                          {addr.street || addr.address}, {addr.city}, {addr.state} - {addr.pincode}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-[11px] text-neutral-500">
                        {claim.fulfilled_at && (
                          <span>Fulfilled on: <strong className="font-mono">{new Date(claim.fulfilled_at).toLocaleDateString('en-IN')}</strong></span>
                        )}
                        {claim.admin_notes && (
                          <span className="ml-2 font-italic">({claim.admin_notes})</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {claim.status !== 'fulfilled' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateClaimStatus(claim.id, 'fulfilled')}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold uppercase tracking-wider transition-colors cursor-pointer"
                          >
                            Mark Fulfilled / Dispatched
                          </button>
                        )}
                        {claim.status === 'claimed' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateClaimStatus(claim.id, 'processing')}
                            className="px-3 py-1.5 bg-neutral-900 hover:bg-black text-white font-bold uppercase tracking-wider transition-colors cursor-pointer"
                          >
                            Mark In Processing
                          </button>
                        )}
                        {claim.status !== 'cancelled' && claim.status !== 'fulfilled' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateClaimStatus(claim.id, 'cancelled')}
                            className="px-2.5 py-1.5 border border-red-300 text-red-600 hover:bg-red-50 font-bold uppercase transition-colors cursor-pointer"
                          >
                            Cancel Claim
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. STAMP LEDGER SUB-TAB */}
      {activeSubTab === 'ledger' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-neutral-50 p-3 border border-neutral-200">
            <div>
              <h3 className="font-bold uppercase text-neutral-900">Authoritative Stamp Ledger</h3>
              <p className="text-[11px] text-neutral-500 font-sans">
                Each stamp is awarded exclusively upon confirmed order delivery and expires after 12 months.
              </p>
            </div>
            <input
              type="text"
              placeholder="Search by order # or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="p-1.5 border border-neutral-300 bg-white font-mono text-xs w-full sm:w-64"
            />
          </div>

          <div className="bg-white border border-neutral-200 overflow-x-auto shadow-xs">
            <table className="w-full text-left divide-y divide-neutral-200">
              <thead className="bg-neutral-50 text-[10px] font-bold uppercase text-neutral-600">
                <tr>
                  <th className="px-4 py-3">Patron Email</th>
                  <th className="px-4 py-3">Order Number</th>
                  <th className="px-4 py-3">Order Total</th>
                  <th className="px-4 py-3">Earned At</th>
                  <th className="px-4 py-3">Expires At</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 font-sans text-xs">
                {filteredStamps.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-neutral-400">
                      No stamps match search criteria.
                    </td>
                  </tr>
                ) : (
                  filteredStamps.map((s) => (
                    <tr key={s.id} className="hover:bg-neutral-50/60">
                      <td className="px-4 py-3 font-mono text-neutral-900 font-bold">{s.customer_email}</td>
                      <td className="px-4 py-3 font-mono font-bold text-[#E51E2B]">#{s.order_number}</td>
                      <td className="px-4 py-3">₹{Number(s.order_amount).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3 text-neutral-500 font-mono text-[11px]">
                        {new Date(s.earned_at).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-neutral-500 font-mono text-[11px]">
                        {new Date(s.expires_at).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 text-[9px] font-bold uppercase rounded-xs ${
                          s.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : s.status === 'consumed'
                            ? 'bg-neutral-100 text-neutral-700'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {s.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. MANUAL ADJUSTMENT TOOL SUB-TAB */}
      {activeSubTab === 'adjust' && (
        <div className="bg-white border-2 border-neutral-900 p-5 sm:p-6 max-w-xl space-y-4">
          <div>
            <span className="text-[10px] font-bold text-[#E51E2B] uppercase tracking-widest block">ADMIN ACTION</span>
            <h3 className="text-sm font-black uppercase text-neutral-900 mt-0.5">
              Manual Customer Stamp Adjustment
            </h3>
            <p className="text-xs text-neutral-500 font-sans mt-1">
              Issue courtesy stamps or deduct reversed delivery stamps. Every change is permanently recorded in the loyalty audit ledger.
            </p>
          </div>

          <form onSubmit={handleExecuteAdjustment} className="space-y-4 pt-2">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-neutral-700 block">Select Target Patron *</label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                required
                className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50 focus:border-neutral-900 focus:outline-none font-mono"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name || 'Customer'} — {c.email}{c.phone ? ` (${c.phone})` : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={preparingShare || !selectedCustomerId}
                onClick={() => prepareLoyaltyShareForCustomer(selectedCustomerId, 0, '')}
                className="w-full mt-2 py-2 bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-black uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                {preparingShare ? 'Generating Member Pass...' : 'Share Member Pass Only (Without Adjusting Stamps)'}
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-neutral-700 block">Stamp Adjustment Delta *</label>
              <div className="flex gap-2">
                {[1, 2, 3, -1, -2].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setManualDelta(d)}
                    className={`flex-1 py-2 text-xs font-bold font-mono uppercase border transition-colors cursor-pointer ${
                      manualDelta === d
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-700'
                    }`}
                  >
                    {d > 0 ? `+${d}` : d}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-neutral-700 block">
                Mandatory Audit Reason *
              </label>
              <textarea
                value={manualReason}
                onChange={(e) => setManualReason(e.target.value)}
                placeholder="e.g. VIP patron courtesy compensation for courier delivery delay"
                required
                rows={3}
                className="w-full p-2 border border-neutral-300 font-sans text-xs focus:border-neutral-900 focus:outline-none"
              />
              <span className="text-[10px] text-neutral-400 block font-sans">
                Audit compliance requires documenting reason and acting administrator identity.
              </span>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={adjusting}
                className="w-full py-2.5 bg-[#E51E2B] hover:bg-red-700 text-white font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
              >
                {adjusting ? 'Committing Ledger Adjustment...' : `Commit Stamp Adjustment (${manualDelta > 0 ? `+${manualDelta}` : manualDelta})`}
              </button>
            </div>
          </form>

          {lastAwardShare && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 space-y-4 mt-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 block">
                    Ready to Send to {lastAwardShare.customerName}
                  </span>
                  <span className="text-[10px] font-mono text-neutral-600 block">
                    Delivery WhatsApp: {lastAwardShare.phone ? `+${lastAwardShare.phone}` : 'Not on file'} • Email: {lastAwardShare.email || 'Not on file'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLastAwardShare(null)}
                  className="text-[10px] font-bold text-neutral-500 hover:text-neutral-900 cursor-pointer self-start sm:self-auto"
                >
                  Dismiss
                </button>
              </div>

              {/* Editable Delivery Contact Routing (pre-filled from customer order/profile) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold uppercase text-neutral-700 block mb-1">
                    Delivery WhatsApp Number
                  </label>
                  <input
                    type="tel"
                    value={lastAwardShare.phone}
                    onChange={(e) => setLastAwardShare({ ...lastAwardShare, phone: e.target.value })}
                    placeholder="e.g. 919876543210"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-emerald-300 bg-white focus:border-neutral-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-neutral-700 block mb-1">
                    Customer Email
                  </label>
                  <input
                    type="email"
                    value={lastAwardShare.email}
                    onChange={(e) => setLastAwardShare({ ...lastAwardShare, email: e.target.value })}
                    placeholder="customer@example.com"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-blue-200 bg-white focus:border-neutral-900 focus:outline-none"
                  />
                </div>
              </div>

              {/* Bound Membership Card Preview & Actions */}
              <div className="p-3 bg-white border border-emerald-200 flex flex-col sm:flex-row items-center gap-3">
                {lastAwardShare.passImageUrl.endsWith('.png') && (
                  <img
                    src={lastAwardShare.passImageUrl}
                    alt="Official Member Pass"
                    className="w-24 h-auto rounded-lg border border-neutral-200 shadow-xs shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0 space-y-2 w-full">
                  <div className="text-[10px] font-mono text-neutral-700 break-all">
                    <strong>Bound Card Image URL:</strong>{' '}
                    <a href={lastAwardShare.passImageUrl} target="_blank" rel="noopener noreferrer" className="text-[#E51E2B] underline font-bold">
                      {lastAwardShare.passImageUrl}
                    </a>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={downloadingPassImg}
                      onClick={async () => {
                        try {
                          setDownloadingPassImg(true);
                          const dateStr = new Date().toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric'
                          }).toUpperCase();
                          const asset = await renderPassBadgeBlob({
                            memberName: lastAwardShare.customerName,
                            memberEmail: lastAwardShare.email,
                            memberCode: lastAwardShare.memberCode,
                            stampsCount: lastAwardShare.stampsCount,
                            totalStamps: settings.stampsPerReward || 7,
                            dateStr,
                            verificationUrl: `https://th3ee.in/verify-pass?member=${encodeURIComponent(lastAwardShare.memberCode)}`
                          });
                          if (asset && typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
                            const file = new File([asset.blob], asset.filename, { type: 'image/png' });
                            if (navigator.canShare({ files: [file] })) {
                              await navigator.share({
                                title: 'TH3EE Official Loyalty Member Pass',
                                text: lastAwardShare.whatsappMessage,
                                files: [file]
                              });
                              showNotification('Shared Membership Card image + message!');
                              return;
                            }
                          }
                          await downloadPassBadge({
                            memberName: lastAwardShare.customerName,
                            memberEmail: lastAwardShare.email,
                            memberCode: lastAwardShare.memberCode,
                            stampsCount: lastAwardShare.stampsCount,
                            totalStamps: settings.stampsPerReward || 7,
                            dateStr,
                            verificationUrl: `https://th3ee.in/verify-pass?member=${encodeURIComponent(lastAwardShare.memberCode)}`
                          });
                          showNotification('Member Pass image downloaded.');
                        } catch {
                          showNotification({ type: 'error', message: 'Failed to generate Member Pass image.' });
                        } finally {
                          setDownloadingPassImg(false);
                        }
                      }}
                      className="px-2.5 py-1.5 bg-neutral-900 hover:bg-[#E51E2B] text-white text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {downloadingPassImg ? 'Preparing Card...' : 'Share / Download Card PNG'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const dateStr = new Date().toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric'
                          }).toUpperCase();
                          const asset = await renderPassBadgeBlob({
                            memberName: lastAwardShare.customerName,
                            memberEmail: lastAwardShare.email,
                            memberCode: lastAwardShare.memberCode,
                            stampsCount: lastAwardShare.stampsCount,
                            totalStamps: settings.stampsPerReward || 7,
                            dateStr,
                            verificationUrl: `https://th3ee.in/verify-pass?member=${encodeURIComponent(lastAwardShare.memberCode)}`
                          });
                          if (asset && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
                            await navigator.clipboard.write([new ClipboardItem({ 'image/png': asset.blob })]);
                            showNotification('Card image copied! Press Ctrl+V inside WhatsApp or Gmail to attach it.');
                            return;
                          }
                          showNotification({ type: 'info', message: 'Use Share / Download Card PNG to attach the image.' });
                        } catch {
                          showNotification({ type: 'info', message: 'Use Share / Download Card PNG to attach the image.' });
                        }
                      }}
                      className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Copy Card Image (Ctrl+V)
                    </button>
                  </div>
                </div>
              </div>

              {/* Separate WhatsApp & Gmail Formats */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* 1. WhatsApp Box */}
                <div className="bg-white border border-emerald-200 p-3 space-y-2 flex flex-col">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#128C7E]">
                      WhatsApp Message Format
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(lastAwardShare.whatsappMessage);
                        showNotification('WhatsApp message copied!');
                      }}
                      className="text-[10px] font-bold text-neutral-600 hover:text-black underline cursor-pointer"
                    >
                      Copy Text
                    </button>
                  </div>
                  <pre className="text-[11px] font-sans whitespace-pre-wrap bg-neutral-50 p-2.5 border border-neutral-200 text-neutral-800 flex-1">
                    {lastAwardShare.whatsappMessage}
                  </pre>
                  {(() => {
                    const digits = String(lastAwardShare.phone || '').replace(/\D/g, '');
                    const targetWa = digits.length === 10 ? `91${digits}` : digits;
                    return (
                      <a
                        href={
                          targetWa
                            ? `https://api.whatsapp.com/send?phone=${targetWa}&text=${encodeURIComponent(lastAwardShare.whatsappMessage)}`
                            : `https://api.whatsapp.com/send?text=${encodeURIComponent(lastAwardShare.whatsappMessage)}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2 bg-[#25D366] hover:bg-[#1ebe5d] text-white text-[10px] font-black uppercase tracking-wider text-center transition-colors block"
                      >
                        {targetWa ? `Send Directly to +${targetWa} on WhatsApp →` : 'Enter WhatsApp Number Above to Send →'}
                      </a>
                    );
                  })()}
                </div>

                {/* 2. Gmail / Email Box */}
                <div className="bg-white border border-blue-200 p-3 space-y-2 flex flex-col">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                      Gmail / Email Format
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(`Subject: ${lastAwardShare.emailSubject}\n\n${lastAwardShare.emailBody}`);
                        showNotification('Email subject & body copied!');
                      }}
                      className="text-[10px] font-bold text-neutral-600 hover:text-black underline cursor-pointer"
                    >
                      Copy Email
                    </button>
                  </div>
                  <div className="text-[10px] font-mono bg-blue-50/60 px-2 py-1 border border-blue-100 text-blue-900 truncate">
                    <strong>Subject:</strong> {lastAwardShare.emailSubject}
                  </div>
                  <pre className="text-[11px] font-sans whitespace-pre-wrap bg-neutral-50 p-2.5 border border-neutral-200 text-neutral-800 flex-1">
                    {lastAwardShare.emailBody}
                  </pre>
                  <a
                    href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(lastAwardShare.email)}&su=${encodeURIComponent(lastAwardShare.emailSubject)}&body=${encodeURIComponent(lastAwardShare.emailBody)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-black uppercase tracking-wider text-center transition-colors block"
                  >
                    Send Directly via Gmail ({lastAwardShare.email || 'Enter Email'}) →
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. AUDIT LOGS HISTORY SUB-TAB */}
      {activeSubTab === 'audit' && (
        <div className="space-y-4">
          <div className="bg-neutral-50 p-3 border border-neutral-200">
            <h3 className="font-bold uppercase text-neutral-900">Tamper-Proof Loyalty Audit Log</h3>
            <p className="text-[11px] text-neutral-500 font-sans">
              Permanent historical trail of administrative adjustments and rewards minted.
            </p>
          </div>

          <div className="bg-white border border-neutral-200 overflow-x-auto shadow-xs">
            <table className="w-full text-left divide-y divide-neutral-200">
              <thead className="bg-neutral-50 text-[10px] font-bold uppercase text-neutral-600">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Patron</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Administrator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 font-sans text-xs">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-neutral-400">
                      No administrative adjustments recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-neutral-50/60">
                      <td className="px-4 py-3 font-mono text-neutral-500 text-[11px]">
                        {new Date(log.created_at).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-neutral-900">
                        {log.customers?.email || log.customer_id}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-bold font-mono text-[#E51E2B]">{log.action}</span>
                      </td>
                      <td className="px-4 py-3 text-neutral-700 max-w-xs">{log.reason}</td>
                      <td className="px-4 py-3 font-mono text-neutral-600 text-[11px]">{log.performed_by}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. CLUB CONFIGURATION SETTINGS */}
      {activeSubTab === 'settings' && (
        <div className="bg-white border-2 border-neutral-900 p-5 sm:p-6 max-w-xl space-y-4">
          <div>
            <span className="text-[10px] font-bold text-[#E51E2B] uppercase tracking-widest block">CONFIGURATION</span>
            <h3 className="text-sm font-black uppercase text-neutral-900 mt-0.5">
              TH3EE Reward Club Parameters
            </h3>
            <p className="text-xs text-neutral-500 font-sans mt-1">
              Global programme toggle and parameters saved to store settings.
            </p>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4 pt-2">
            <div className="p-3 bg-neutral-50 border border-neutral-200">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
                  className="w-4 h-4 accent-[#E51E2B]"
                />
                <div>
                  <span className="font-bold uppercase text-neutral-900 block">Enable TH3EE Reward Club</span>
                  <span className="text-[11px] text-neutral-500 font-sans block">
                    When active, patrons collect stamps on delivered orders and can redeem completed punchcards.
                  </span>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-neutral-700 block">Stamps Per Reward *</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={settings.stampsPerReward}
                  onChange={(e) => setSettings({ ...settings, stampsPerReward: Number(e.target.value) })}
                  required
                  className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-neutral-700 block">Stamp Validity (Months) *</label>
                <input
                  type="number"
                  min="1"
                  max="36"
                  value={settings.validityMonths}
                  onChange={(e) => setSettings({ ...settings, validityMonths: Number(e.target.value) })}
                  required
                  className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50 font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-neutral-700 block">Reward Title *</label>
              <input
                type="text"
                value={settings.rewardTitle}
                onChange={(e) => setSettings({ ...settings, rewardTitle: e.target.value })}
                required
                className="w-full p-2 border border-neutral-300 font-bold bg-neutral-50"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-2.5 bg-[#E51E2B] hover:bg-red-700 text-white font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer shadow-xs flex items-center gap-2"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{savingSettings ? 'Saving Settings...' : 'Save Loyalty Settings'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminLoyaltyManager;
