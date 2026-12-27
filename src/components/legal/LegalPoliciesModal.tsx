import React, { useState, useEffect } from 'react';
import { X, Shield, Mail, Copy, Check } from 'lucide-react';
import { buildOfficialCopyrightNoticeBody } from '../../lib/brandProtection';

export type LegalTab = 'privacy' | 'terms' | 'copyright';

interface LegalPoliciesModalProps {
  isOpen: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
  showNotification?: (data: any) => void;
}

export const LegalPoliciesModal: React.FC<LegalPoliciesModalProps> = ({
  isOpen,
  initialTab = 'privacy',
  onClose,
  showNotification
}) => {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);
  const [cloneUrl, setCloneUrl] = useState('');
  const [infringerEmail, setInfringerEmail] = useState('');
  const [cloneNotes, setCloneNotes] = useState('');
  const [copiedNotice, setCopiedNotice] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  const generatedNotice = buildOfficialCopyrightNoticeBody(cloneUrl, cloneNotes);
  const mailRecipient = infringerEmail.trim() || 'legal@th3ee.in';
  const ccParam = infringerEmail.trim() ? '&cc=legal@th3ee.in,support@th3ee.in' : '&cc=support@th3ee.in';
  const officialMailHref = `mailto:${encodeURIComponent(mailRecipient)}?subject=${encodeURIComponent(
    `OFFICIAL COPYRIGHT & ANTI-CLONING CEASE AND DESIST NOTICE — TH3EE (th3ee.in)`
  )}${ccParam}&body=${encodeURIComponent(generatedNotice)}`;

  const handleCopyNotice = async () => {
    try {
      await navigator.clipboard?.writeText(generatedNotice);
      setCopiedNotice(true);
      showNotification?.({ type: 'success', message: 'Official copyright notice copied to clipboard.' });
      setTimeout(() => setCopiedNotice(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-neutral-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-[#E51E2B]" />
            <div>
              <h2 className="text-xs sm:text-sm font-black uppercase tracking-widest">
                TH3EE Legal, Privacy &amp; Anti-Cloning Policies
              </h2>
              <p className="text-[10px] font-mono text-neutral-400">
                Official Storefront Governance • th3ee.in
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Close legal policies"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-neutral-200 bg-neutral-50 px-4 pt-2 gap-2 overflow-x-auto">
          {[
            { id: 'privacy' as const, label: 'Privacy Policy' },
            { id: 'terms' as const, label: 'Terms of Service' },
            { id: 'copyright' as const, label: 'Copyright & Anti-Cloning' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 text-[11px] font-black uppercase tracking-wider border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#E51E2B] text-neutral-900 bg-white'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs text-neutral-700 leading-relaxed font-sans">
          {activeTab === 'privacy' && (
            <div className="space-y-3">
              <h3 className="text-sm font-black uppercase text-neutral-900">1. Privacy Policy (Updated December 2026)</h3>
              <p>
                TH3EE Atelier (<strong>th3ee.in</strong>) respects your privacy and protects the personal information you provide when browsing, creating an account, or placing an order.
              </p>
              <p>
                <strong>Information We Collect:</strong> Name, email address, mobile number, delivery address &amp; PIN code (for distance-based delivery calculation), order history, and loyalty badge records.
              </p>
              <p>
                <strong>Payments &amp; Security:</strong> All online payments are processed exclusively through Razorpay&apos;s PCI-DSS compliant gateway. TH3EE never stores your full card numbers, CVV, or UPI PINs.
              </p>
              <p>
                <strong>Communications &amp; Verification:</strong> Account verification and order notifications are dispatched from our official domain (<strong>support@th3ee.in</strong>) or authorized WhatsApp/SMS support channels. We never sell or rent customer data to third parties.
              </p>
              <p>
                <strong>Your Rights:</strong> To request access, correction, or deletion of your account data, write to <a href="mailto:support@th3ee.in" className="text-[#E51E2B] font-bold underline">support@th3ee.in</a>.
              </p>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-3">
              <h3 className="text-sm font-black uppercase text-neutral-900">2. Terms of Service</h3>
              <p>
                <strong>Products &amp; Craftsmanship:</strong> All TH3EE oversized streetwear drops are produced in heavyweight <strong>240 GSM</strong> 100% cotton unless specified otherwise. Customised studio orders are made to order.
              </p>
              <p>
                <strong>Shipping &amp; Delivery Slabs:</strong> Orders of ₹1,499 or above qualify for FREE delivery across India. Orders under ₹1,499 are billed by road distance from Tirupati, AP (0–50 km: ₹49, 51–150 km: ₹79, 151–550 km: ₹99, 551–800 km: ₹149, 801–1,000 km: ₹199, 1,001+ km: ₹249). Same-day Tirupati delivery (≤ 60 km) applies to orders placed before 10:00 AM IST.
              </p>
              <p>
                <strong>Loyalty Club:</strong> Customers earn 1 Cult Stamp per delivered qualifying order. Collecting 7 active stamps unlocks 1 complimentary Cult Tee, subject to fair-use and non-abuse terms.
              </p>
              <p>
                <strong>Returns &amp; Support:</strong> Unused, unwashed items with original tags may be requested for size exchange within 7 days of delivery via <a href="mailto:support@th3ee.in" className="text-[#E51E2B] font-bold underline">support@th3ee.in</a>.
              </p>
            </div>
          )}

          {activeTab === 'copyright' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl space-y-1.5">
                <h3 className="text-sm font-black uppercase text-red-900">
                  3. Copyright, Trademark &amp; Anti-Cloning Policy
                </h3>
                <p className="text-xs text-red-900/90">
                  All content on <strong>https://th3ee.in</strong> — including the TH3EE brand name, logos, 240 GSM graphic designs, product photography, UI layout, customizer tools, and source code — is the exclusive intellectual property of <strong>TH3EE Atelier</strong>.
                </p>
                <p className="text-xs text-red-900/90">
                  <strong>Strictly Prohibited:</strong> Cloning, mirroring, automated scraping, reverse-engineering, hotlinking, or re-selling TH3EE designs or storefront code on any unauthorized domain is strictly prohibited and subject to immediate DMCA takedown and legal action under the Copyright Act, 1957 (India).
                </p>
              </div>

              <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-xl space-y-3">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#E51E2B]" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-neutral-900">
                    Send Official Copyright &amp; Cease-and-Desist Mail
                  </h4>
                </div>
                <p className="text-[11px] text-neutral-600">
                  Found someone trying to clone TH3EE or copy our designs? Enter their URL/email below to generate and send an official copyright takedown notice (CC&apos;d to <strong>legal@th3ee.in</strong> &amp; <strong>support@th3ee.in</strong>).
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={cloneUrl}
                    onChange={(e) => setCloneUrl(e.target.value)}
                    placeholder="Cloned Website / Infringing URL"
                    className="px-3 py-2 border border-neutral-300 rounded-lg text-xs focus:border-neutral-900 focus:outline-none bg-white"
                  />
                  <input
                    type="email"
                    value={infringerEmail}
                    onChange={(e) => setInfringerEmail(e.target.value)}
                    placeholder="Infringer / Abuse Host Email (optional)"
                    className="px-3 py-2 border border-neutral-300 rounded-lg text-xs focus:border-neutral-900 focus:outline-none bg-white"
                  />
                </div>
                <textarea
                  value={cloneNotes}
                  onChange={(e) => setCloneNotes(e.target.value)}
                  rows={2}
                  placeholder="Describe copied designs, pages, or assets..."
                  className="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs focus:border-neutral-900 focus:outline-none bg-white"
                />

                <div className="flex flex-wrap gap-2">
                  <a
                    href={officialMailHref}
                    className="px-4 py-2 bg-[#E51E2B] hover:bg-red-700 text-white text-[11px] font-black uppercase tracking-wider rounded-lg transition-colors inline-flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Send Official Copyright Mail</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyNotice}
                    className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-black uppercase tracking-wider rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedNotice ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedNotice ? 'Copied Notice' : 'Copy Legal Notice'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LegalPoliciesModal;
