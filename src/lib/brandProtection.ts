/**
 * TH3EE Brand, Artwork & Anti-Cloning Protection
 * -----------------------------------------------------------------------------
 * Protects official TH3EE storefront assets, 240 GSM drop photography, and UI
 * from unauthorized domain mirroring, framing, and casual asset scraping.
 */

const AUTHORIZED_HOST_PATTERNS = [
  /^th3ee\.in$/i,
  /^www\.th3ee\.in$/i,
  /^localhost$/i,
  /^127\.0\.0\.1$/i,
  /\.vercel\.app$/i,
  /\.netlify\.app$/i
];

function isAuthorizedHost(hostname: string): boolean {
  if (!hostname) return true;
  return AUTHORIZED_HOST_PATTERNS.some((re) => re.test(hostname));
}

export function buildOfficialCopyrightNoticeBody(cloneUrl: string, details?: string): string {
  const target = (cloneUrl || 'Unauthorized Mirror / Clone').trim();
  const extra = (details || '').trim();
  return [
    'OFFICIAL COPYRIGHT & ANTI-CLONING CEASE AND DESIST NOTICE',
    '',
    `Date: ${new Date().toISOString().split('T')[0]}`,
    'Copyright Owner: TH3EE Atelier (https://th3ee.in)',
    'Official Contact: legal@th3ee.in | support@th3ee.in',
    '',
    `Infringing / Cloned URL or Asset: ${target}`,
    extra ? `Additional Details: ${extra}` : '',
    '',
    'NOTICE OF INFRINGEMENT:',
    'You are hereby notified that the website, source code, brand identity ("TH3EE"), product photography, 240 GSM artwork, typography, and digital assets reproduced at the above location are the exclusive intellectual property of TH3EE Atelier, protected under the Copyright Act, 1957 (India), applicable trademark laws, and international copyright treaties (including the DMCA).',
    '',
    'DEMAND FOR IMMEDIATE ACTION:',
    '1. Immediately cease and desist all copying, cloning, mirroring, scraping, or commercial use of TH3EE assets and storefront code.',
    '2. Permanently remove all infringing content and domains within 24 hours of receipt of this notice.',
    '3. Confirm compliance in writing to legal@th3ee.in.',
    '',
    'Failure to comply will result in formal DMCA takedown filings with hosting/DNS/CDN providers and legal proceedings without further notice.'
  ]
    .filter(Boolean)
    .join('\n');
}

export function setupBrandProtection(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // 1. Console copyright & anti-cloning warning
  try {
    console.log(
      '%cTH3EE ATELIER — COPYRIGHT PROTECTED',
      'background:#E51E2B;color:#fff;font-weight:900;padding:4px 10px;font-size:13px;letter-spacing:2px;'
    );
    console.log(
      '%c© TH3EE (https://th3ee.in). All artwork, 240 GSM photography, and code are proprietary. Unauthorized cloning or scraping is strictly prohibited. Official copyright notices: legal@th3ee.in',
      'color:#525252;font-size:11px;'
    );
  } catch {
    // ignore
  }

  // 2. Protect product photography, customizer canvases, and SVG graphics from casual right-click save / drag
  document.addEventListener('contextmenu', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const tag = target.tagName;
    if (tag === 'IMG' || tag === 'CANVAS') {
      e.preventDefault();
    }
  });

  document.addEventListener('dragstart', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.tagName === 'IMG' || target.tagName === 'CANVAS') {
      e.preventDefault();
    }
  });

  // 3. Unauthorized clone domain detector
  const hostname = window.location.hostname;
  if (!isAuthorizedHost(hostname)) {
    const noticeBody = buildOfficialCopyrightNoticeBody(window.location.href, `Unauthorized host detected: ${hostname}`);
    const mailtoHref = `mailto:legal@th3ee.in?cc=support@th3ee.in&subject=${encodeURIComponent(
      `OFFICIAL COPYRIGHT & ANTI-CLONING NOTICE — ${hostname}`
    )}&body=${encodeURIComponent(noticeBody)}`;

    const overlay = document.createElement('div');
    overlay.id = 'th3ee-anti-clone-guard';
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:2147483647;background:#0a0a0c;color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;font-family:monospace;text-align:center;';
    overlay.innerHTML = `
      <div style="max-width:520px;border:1px solid #262626;background:#141416;padding:28px;border-radius:16px;">
        <div style="display:inline-block;background:#E51E2B;color:#fff;font-weight:900;font-size:10px;letter-spacing:2px;padding:4px 10px;text-transform:uppercase;margin-bottom:14px;">
          OFFICIAL COPYRIGHT &amp; ANTI-CLONING PROTECTION
        </div>
        <h1 style="font-size:20px;font-weight:900;margin:0 0 10px;text-transform:uppercase;">Unauthorized Domain Mirror Detected</h1>
        <p style="font-size:12px;color:#d4d4d4;line-height:1.6;margin:0 0 18px;">
          This domain (<strong>${hostname}</strong>) is not an authorized TH3EE storefront. All TH3EE designs, 240 GSM drop assets, and code are copyright protected.
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;">
          <a href="https://th3ee.in" style="background:#E51E2B;color:#fff;text-decoration:none;padding:10px 18px;font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:1px;border-radius:6px;">
            Visit Official TH3EE.IN →
          </a>
          <a href="${mailtoHref}" style="background:#262626;color:#fff;text-decoration:none;padding:10px 18px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;border-radius:6px;border:1px solid #404040;">
            Send Official Copyright Mail
          </a>
        </div>
      </div>
    `;
    if (document.body) {
      document.body.appendChild(overlay);
    } else {
      window.addEventListener('DOMContentLoaded', () => document.body?.appendChild(overlay));
    }
  }
}
