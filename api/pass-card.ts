function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function handler(req: any, res: any) {
  const query = req?.query || {};
  const imgParam = String(query.img || '').trim();
  const member = String(query.member || 'CULT').trim().toUpperCase();
  const stamps = String(query.stamps || '01/07').trim();

  const cleanImg = imgParam
    ? imgParam.startsWith('http')
      ? imgParam
      : `https://pub-7f200224eefe4b0b9b167a01c3d7dabe.r2.dev/${imgParam.replace(/^\/+/, '')}`
    : 'https://th3ee.in/og-image.png';

  const title = `TH3EE Official Member Pass (${stamps} Stamps) - ID TH3EE-${member}`;
  const desc =
    'You earned a TH3EE Loyalty Badge! Shop again to collect 7 badges and unlock a FREE 240 GSM Heavyweight Cult Tee + live drop offers.';
  const pageUrl = `https://th3ee.in/pass-card?img=${encodeURIComponent(imgParam)}&member=${encodeURIComponent(member)}&stamps=${encodeURIComponent(stamps)}`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(desc)}" />
  <meta property="og:site_name" content="TH3EE" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(desc)}" />
  <meta property="og:url" content="${escapeHtml(pageUrl)}" />
  <meta property="og:image" content="${escapeHtml(cleanImg)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(cleanImg)}" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="600" />
  <meta property="og:image:height" content="920" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(desc)}" />
  <meta name="twitter:image" content="${escapeHtml(cleanImg)}" />
</head>
<body style="margin:0;min-height:100vh;background:#0a0a0c;color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;justify-content:center;padding:24px;">
  <div style="max-width:420px;width:100%;text-align:center;background:#141416;border:1px solid #262626;border-radius:20px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,0.6);">
    <div style="display:inline-block;background:#E51E2B;color:#fff;font-size:10px;font-weight:900;letter-spacing:2px;padding:4px 10px;border-radius:4px;text-transform:uppercase;margin-bottom:12px;">
      TH3EE OFFICIAL CULT PASS
    </div>
    <h1 style="font-size:18px;font-weight:900;margin:0 0 6px;text-transform:uppercase;">Member ID: TH3EE-${escapeHtml(member)}</h1>
    <p style="font-size:12px;color:#a3a3a3;margin:0 0 18px;">Stamps Collected: <strong style="color:#ffffff;">${escapeHtml(stamps)}</strong></p>
    <img src="${escapeHtml(cleanImg)}" alt="TH3EE Official Member Pass" style="width:100%;max-width:320px;height:auto;border-radius:16px;border:1px solid #2e2e32;margin:0 auto 18px;display:block;" />
    <p style="font-size:12px;color:#d4d4d4;line-height:1.5;margin:0 0 18px;">
      Collect 7 badges to unlock a <strong>FREE 240 GSM Heavyweight Cult Tee</strong>, plus live drop offers &amp; free delivery above ₹1,499!
    </p>
    <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
      <a href="https://th3ee.in/account" style="background:#E51E2B;color:#fff;text-decoration:none;padding:11px 18px;font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:1px;border-radius:8px;">
        Open My Member Pass →
      </a>
      <a href="https://th3ee.in/shop" style="background:#262626;color:#fff;text-decoration:none;padding:11px 18px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:1px;border-radius:8px;border:1px solid #404040;">
        Shop Next Drop
      </a>
    </div>
  </div>
</body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).send(html);
}
