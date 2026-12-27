import { createClient } from 'npm:@supabase/supabase-js@2';

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

Deno.serve(async (req: Request): Promise<Response> => {
  const url = new URL(req.url);
  const reqType = url.searchParams.get('type') || '';
  const slug = url.searchParams.get('slug') || url.searchParams.get('id');

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // Official Member Pass Rich OG Preview for WhatsApp / Social Cards
  if (reqType === 'pass') {
    const imgParam = (url.searchParams.get('img') || '').trim();
    const member = (url.searchParams.get('member') || 'CULT').trim().toUpperCase();
    const stamps = (url.searchParams.get('stamps') || '01/07').trim();
    const targetUrl = 'https://th3ee.in/account';

    const cleanImg = imgParam
      ? imgParam.startsWith('http')
        ? imgParam
        : `https://pub-7f200224eefe4b0b9b167a01c3d7dabe.r2.dev/${imgParam.replace(/^\/+/, '')}`
      : 'https://th3ee.in/og-image.png';

    const title = `TH3EE Official Member Pass (${stamps} Stamps) — ID TH3EE-${member}`;
    const desc =
      'You earned a TH3EE Loyalty Badge! Shop again to collect 7 badges and unlock a FREE 240 GSM Heavyweight Cult Tee + live drop offers.';

    const passHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeXml(title)}</title>
  <meta name="description" content="${escapeXml(desc)}" />
  <meta property="og:site_name" content="TH3EE" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeXml(title)}" />
  <meta property="og:description" content="${escapeXml(desc)}" />
  <meta property="og:url" content="${escapeXml(url.toString())}" />
  <meta property="og:image" content="${escapeXml(cleanImg)}" />
  <meta property="og:image:secure_url" content="${escapeXml(cleanImg)}" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="600" />
  <meta property="og:image:height" content="920" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeXml(title)}" />
  <meta name="twitter:description" content="${escapeXml(desc)}" />
  <meta name="twitter:image" content="${escapeXml(cleanImg)}" />
  <meta http-equiv="refresh" content="0;url=${targetUrl}" />
  <script type="text/javascript">window.location.replace("${targetUrl}");</script>
</head>
<body style="font-family:sans-serif;text-align:center;padding:32px;background:#0a0a0c;color:#fff;">
  <p>Opening your <a href="${targetUrl}" style="color:#E51E2B;font-weight:bold;">TH3EE Official Member Pass</a>...</p>
</body>
</html>`;

    return new Response(passHtml, {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' }
    });
  }

  if (!slug) {
    return new Response('Missing product slug parameter', {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'text/plain' }
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const client = createClient(supabaseUrl, supabaseAnonKey);

    const { data: product } = await client
      .from('products')
      .select('id, name, slug, selling_price, original_price, description, category, subcategory, badge, image_url, image_urls')
      .or(`slug.eq.${slug},legacy_id.eq.${slug}`)
      .maybeSingle();

    const productName = product?.name || 'TH3EE Streetwear';
    const productPrice = product?.selling_price ? Math.round(Number(product.selling_price)) : 499;
    const productDesc =
      product?.description ||
      `Check out "${productName}" on TH3EE! Heavyweight 240+ GSM graphic streetwear drop · ₹${productPrice}.`;
    const productSlug = product?.slug || slug;
    const targetUrl = `https://th3ee.in/products/${encodeURIComponent(productSlug)}`;

    let imageUrl =
      'https://pub-7f200224eefe4b0b9b167a01c3d7dabe.r2.dev/Spirt%201/Spirit%202/1_20261016_140131_0000.jpg';
    const firstImg =
      (Array.isArray(product?.image_urls) && product.image_urls[0]) || product?.image_url || '';
    if (firstImg) {
      imageUrl = firstImg.startsWith('http')
        ? firstImg
        : `https://pub-7f200224eefe4b0b9b167a01c3d7dabe.r2.dev/${firstImg.replace(/^\/+/, '')}`;
    }

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeXml(productName)} — TH3EE Streetwear</title>
  <meta name="description" content="${escapeXml(productDesc)}" />
  <link rel="canonical" href="${targetUrl}" />
  <meta property="og:site_name" content="TH3EE Streetwear" />
  <meta property="og:type" content="product" />
  <meta property="og:title" content="${escapeXml(productName)} — TH3EE Streetwear" />
  <meta property="og:description" content="${escapeXml(productDesc)}" />
  <meta property="og:url" content="${targetUrl}" />
  <meta property="og:image" content="${imageUrl}" />
  <meta property="og:image:secure_url" content="${imageUrl}" />
  <meta property="og:image:alt" content="${escapeXml(productName)}" />
  <meta property="product:price:amount" content="${productPrice}" />
  <meta property="product:price:currency" content="INR" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:site" content="@th3ee_in" />
  <meta name="twitter:title" content="${escapeXml(productName)} — TH3EE Streetwear" />
  <meta name="twitter:description" content="${escapeXml(productDesc)}" />
  <meta name="twitter:image" content="${imageUrl}" />
  <meta http-equiv="refresh" content="0;url=${targetUrl}" />
  <script type="text/javascript">
    window.location.replace("${targetUrl}");
  </script>
</head>
<body>
  <p>Redirecting to <a href="${targetUrl}">${escapeXml(productName)} on TH3EE Streetwear</a>...</p>
</body>
</html>`;

    return new Response(html, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=86400'
      }
    });
  } catch (err: any) {
    return new Response(`Social preview generator error: ${err?.message || err}`, {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'text/plain' }
    });
  }
});
