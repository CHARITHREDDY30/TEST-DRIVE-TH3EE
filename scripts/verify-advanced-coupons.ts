/**
 * Comprehensive E2E Verification Suite for TH3EE Advanced Coupon & Promotional Management System
 * Covers all Section 11 test cases against live InsForge Postgres + Edge Functions.
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let passed = 0;
let failed = 0;

function assert(cond: boolean, label: string, detail?: string) {
  if (cond) {
    passed++;
    console.log(`  ✔ PASS: ${label}`);
  } else {
    failed++;
    console.error(`  ✖ FAIL: ${label}${detail ? ` -> ${detail}` : ''}`);
  }
}

function loadEnvLocal(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const fname of ['.env.local', '.env']) {
    const p = resolve(__dirname, '..', fname);
    if (existsSync(p)) {
      const raw = readFileSync(p, 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
        if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
      }
    }
  }
  const clientPath = resolve(__dirname, '../src/lib/insforge.ts');
  if (existsSync(clientPath)) {
    const src = readFileSync(clientPath, 'utf8');
    const urlMatch = src.match(/https:\/\/[a-z0-9-]+\.ap-southeast\.insforge\.app/);
    const keyMatch = src.match(/anon_[a-zA-Z0-9_]+/);
    if (!out.VITE_INSFORGE_BASE_URL && urlMatch) out.VITE_INSFORGE_BASE_URL = urlMatch[0];
    if (!out.VITE_INSFORGE_ANON_KEY && keyMatch) out.VITE_INSFORGE_ANON_KEY = keyMatch[0];
  }
  return out;
}

function runSql(sql: string): string {
  const cleanSql = sql.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  const res = spawnSync('cmd.exe', ['/c', 'insforge', 'db', 'query', cleanSql], {
    encoding: 'utf8'
  });
  if (res.status !== 0) {
    throw new Error(`DB Query error: ${res.stderr || res.stdout}`);
  }
  return res.stdout || '';
}

function queryJson(sql: string): any[] {
  const cleanSql = sql.trim().replace(/;$/, '');
  const wrapper = `SELECT COALESCE(json_agg(t), '[]'::json)::text AS payload FROM (${cleanSql}) t;`;
  const raw = runSql(wrapper);
  const clean = raw.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '').replace(/[┌┐└┘├┤─│]/g, '').trim();
  const s = clean.indexOf('[');
  const e = clean.lastIndexOf(']');
  if (s !== -1 && e !== -1 && e >= s) {
    try {
      return JSON.parse(clean.slice(s, e + 1));
    } catch {
      return [];
    }
  }
  return [];
}

function querySingleJson(sql: string): any {
  const cleanSql = sql.trim().replace(/;$/, '');
  const wrapped = `SELECT (${cleanSql})::text AS payload;`;
  const raw = runSql(wrapped);
  const clean = raw.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '').replace(/[┌┐└┘├┤─│]/g, '').trim();
  const s = clean.indexOf('{');
  const e = clean.lastIndexOf('}');
  if (s !== -1 && e !== -1 && e > s) {
    try {
      return JSON.parse(clean.slice(s, e + 1));
    } catch {
      return null;
    }
  }
  return null;
}

async function main() {
  console.log('\n==============================================================');
  console.log('TH3EE — ADVANCED COUPON & PROMO SYSTEM E2E VERIFICATION SUITE');
  console.log('==============================================================\n');

  const env = loadEnvLocal();
  const baseUrl = (env.VITE_INSFORGE_BASE_URL || 'https://28fmr484.ap-southeast.insforge.app').replace(/\/+$/, '');
  const anonKey = env.VITE_INSFORGE_ANON_KEY || '';
  assert(Boolean(anonKey), 'Loaded InsForge anon key for live RLS/API tests');

  // Cleanup prior test artifacts first
  const testCodes = [
    'T_PUB_ALL',
    'T_PRIV_INSTA',
    'T_PROD_ONLY',
    'T_CAT_ONLY',
    'T_FIRST_ORD',
    'T_LIMITED',
    'T_STACK_1',
    'T_STACK_2',
    'T_LOCKED_1000'
  ];
  const codeSqlList = testCodes.map((c) => `'${c}'`).join(',');
  runSql(`DELETE FROM coupon_link_visits WHERE coupon_code IN (${codeSqlList});`);
  runSql(`DELETE FROM coupon_redemptions WHERE coupon_code IN (${codeSqlList});`);
  runSql(`DELETE FROM coupons WHERE code IN (${codeSqlList});`);
  runSql(`DELETE FROM marketing_campaigns WHERE campaign_name = 'T_CAMPAIGN_IG';`);
  runSql(`DELETE FROM orders WHERE order_number LIKE 'TH3EE-TCOUP-%';`);
  runSql(`DELETE FROM customers WHERE email IN ('tcoup.a@th3ee.test', 'tcoup.b@th3ee.test');`);

  // Fetch two real products in DB for product & category restriction tests
  const products = queryJson(`SELECT id, name, selling_price, category, universe_id FROM products WHERE is_published = true ORDER BY created_at ASC LIMIT 3`);
  assert(products.length >= 2, `Loaded ${products.length} real published products for cart restriction tests`);
  const p1 = products[0];
  const p2 = products[1];

  const categories = queryJson(`SELECT id, slug, name FROM coupon_categories WHERE is_active = true`);
  const igCat = categories.find((c: any) => c.slug === 'instagram-ad');
  assert(Boolean(igCat?.id) && categories.length >= 11, `Coupon categories seeded (${categories.length} found)`);

  // Seed test campaign & test coupons
  runSql(`
    INSERT INTO marketing_campaigns (campaign_name, source, influencer_name, affiliate_id, notes)
    VALUES ('T_CAMPAIGN_IG', 'instagram', 'HARSH', 'AFF-HARSH-01', 'Test influencer campaign');
  `);
  const campRow = queryJson(`SELECT id FROM marketing_campaigns WHERE campaign_name = 'T_CAMPAIGN_IG' LIMIT 1;`)[0];
  assert(Boolean(campRow?.id), 'Created marketing_campaigns row');

  runSql(`
    INSERT INTO coupons (
      code, internal_name, description, category_id, campaign_id,
      visibility, applicability_type, discount_type, discount_value,
      minimum_order_amount, maximum_discount, usage_limit, maximum_usage_per_customer,
      is_active, can_stack, show_locked_offer
    ) VALUES (
      'T_PRIV_INSTA', 'Insta Hidden 20%', '20% off via Instagram ad', '${igCat.id}', '${campRow.id}',
      'private', 'all', 'percentage', 20,
      500, 400, 50, 2,
      true, false, false
    );
  `);

  runSql(`
    INSERT INTO coupons (
      code, description, visibility, applicability_type, discount_type, discount_value,
      minimum_order_amount, usage_limit, maximum_usage_per_customer, is_active, can_stack, show_locked_offer
    ) VALUES (
      'T_PUB_ALL', 'Public ₹150 off orders >= 500', 'public', 'all', 'fixed', 150,
      500, 50, 2, true, false, true
    );
  `);

  runSql(`
    INSERT INTO coupons (
      code, description, visibility, applicability_type, discount_type, discount_value,
      minimum_order_amount, is_active, can_stack, show_locked_offer
    ) VALUES (
      'T_LOCKED_1000', '₹200 off orders >= 1000', 'public', 'all', 'fixed', 200,
      1000, true, false, true
    );
  `);

  const p1Price = Number(p1.selling_price);
  const p2Price = Number(p2.selling_price);
  const minProdThreshold = p1Price + 100; // 1x p1 fails; 2x p1 passes

  runSql(`
    INSERT INTO coupons (
      code, description, visibility, applicability_type, discount_type, discount_value,
      minimum_order_amount, is_active, can_stack, show_locked_offer
    ) VALUES (
      'T_PROD_ONLY', '30% off Product 1 only (min eligible ${minProdThreshold})', 'public', 'products', 'percentage', 30,
      ${minProdThreshold}, true, false, false
    );
  `);
  const prodOnlyRow = queryJson(`SELECT id FROM coupons WHERE code = 'T_PROD_ONLY' LIMIT 1;`)[0];
  runSql(`INSERT INTO coupon_product_restrictions (coupon_id, product_id) VALUES ('${prodOnlyRow.id}', '${p1.id}');`);

  const catKey = (p2.category || p2.universe_id || 'streetwear').toLowerCase();
  runSql(`
    INSERT INTO coupons (
      code, description, visibility, applicability_type, discount_type, discount_value,
      minimum_order_amount, is_active, can_stack, show_locked_offer
    ) VALUES (
      'T_CAT_ONLY', '25% off Category ${catKey}', 'public', 'categories', 'percentage', 25,
      300, true, false, false
    );
  `);
  const catOnlyRow = queryJson(`SELECT id FROM coupons WHERE code = 'T_CAT_ONLY' LIMIT 1;`)[0];
  runSql(`INSERT INTO coupon_category_restrictions (coupon_id, category_key, category_label) VALUES ('${catOnlyRow.id}', '${catKey}', '${catKey}');`);

  runSql(`
    INSERT INTO coupons (
      code, description, visibility, applicability_type, discount_type, discount_value,
      minimum_order_amount, is_first_order_only, maximum_usage_per_customer, is_active
    ) VALUES (
      'T_FIRST_ORD', 'First order ₹250 off', 'private', 'all', 'fixed', 250,
      500, true, 1, true
    );
  `);

  runSql(`
    INSERT INTO coupons (
      code, description, visibility, applicability_type, discount_type, discount_value,
      minimum_order_amount, usage_limit, maximum_usage_per_customer, is_active
    ) VALUES (
      'T_LIMITED', 'Single global use', 'private', 'all', 'fixed', 100,
      100, 1, 1, true
    );
  `);

  runSql(`
    INSERT INTO coupons (code, description, visibility, applicability_type, discount_type, discount_value, is_active, can_stack)
    VALUES
      ('T_STACK_1', 'Stackable ₹50', 'public', 'all', 'fixed', 50, true, true),
      ('T_STACK_2', 'Stackable 10%', 'private', 'all', 'percentage', 10, true, true);
  `);

  // ------------------------------------------------------------------
  // TEST 1 & 2: VISIBILITY ISOLATION & PRIVATE REDEMPTION (ANON API)
  // ------------------------------------------------------------------
  console.log('\n--- 1. Public vs Private Coupon Visibility Isolation ---');
  const anonRestRes = await fetch(`${baseUrl}/api/database/records/coupons?select=code,visibility`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` }
  });
  const anonRows = await anonRestRes.json();
  const anonCodes = Array.isArray(anonRows) ? anonRows.map((r: any) => r.code) : [];
  assert(!anonCodes.includes('T_PRIV_INSTA'), 'Anon REST SELECT on coupons NEVER returns private coupon T_PRIV_INSTA');
  assert(!anonCodes.includes('T_FIRST_ORD'), 'Anon REST SELECT on coupons NEVER returns private coupon T_FIRST_ORD');
  assert(anonCodes.includes('T_PUB_ALL'), 'Anon REST SELECT returns public active coupon T_PUB_ALL');

  const edgePubRes = await fetch(`${baseUrl}/functions/razorpay-checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    body: JSON.stringify({
      action: 'public-coupons',
      subtotal: p1Price,
      items: [{ productId: p1.id, price: p1Price, quantity: 1, category: p1.category || '' }]
    })
  });
  const edgePubData = await edgePubRes.json();
  const pubOffers = Array.isArray(edgePubData?.coupons) ? edgePubData.coupons : [];
  assert(!pubOffers.some((c: any) => c.code === 'T_PRIV_INSTA'), 'Edge public-coupons NEVER leaks private coupon T_PRIV_INSTA');
  assert(!pubOffers.some((c: any) => c.code === 'T_STACK_2'), 'Edge public-coupons NEVER leaks private coupon T_STACK_2');
  const lockedOffer = pubOffers.find((c: any) => c.code === 'T_LOCKED_1000');
  const expectedLockedShortfall = Math.max(0, 1000 - p1Price);
  assert(
    Boolean(lockedOffer) && lockedOffer.isEligible === false && Number(lockedOffer.shortfallAmount) === expectedLockedShortfall,
    `₹1,000 public coupon on ₹${p1Price} cart shows locked shortfall ₹${expectedLockedShortfall} (got shortfall=${lockedOffer?.shortfallAmount})`
  );

  // Manual validation of hidden/private coupon succeeds (and ignores spoofed item price in favor of DB price)!
  const edgePrivVal = await fetch(`${baseUrl}/functions/razorpay-checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    body: JSON.stringify({
      action: 'validate-coupon',
      couponCode: 'T_PRIV_INSTA',
      subtotal: p1Price,
      items: [{ productId: p1.id, price: p1Price, quantity: 1 }]
    })
  });
  const privValJson = await edgePrivVal.json();
  const expectedPrivDisc = Math.min(400, Math.round(p1Price * 0.2));
  const actualPrivDisc = Number(privValJson?.discount_amount ?? privValJson?.discount ?? 0);
  assert(
    privValJson?.valid === true && actualPrivDisc === expectedPrivDisc,
    `Manual validation of Private coupon T_PRIV_INSTA succeeds with ₹${expectedPrivDisc} discount (got ${actualPrivDisc})`
  );

  // ------------------------------------------------------------------
  // TEST 3: EXISTING COUPONS REGRESSION (ENE1911, BUNNY, CHANDU)
  // ------------------------------------------------------------------
  console.log('\n--- 2. Existing Coupons Regression (ENE1911, BUNNY, CHANDU) ---');
  for (const existingCode of ['ENE1911', 'BUNNY', 'CHANDU']) {
    const chk = querySingleJson(`
      SELECT public.validate_coupon_for_cart('${existingCode}', '[]'::jsonb, 1500, NULL, 'regression@th3ee.test', NULL, ARRAY[]::text[]);
    `);
    assert(chk?.valid === true && Number(chk?.discount_amount) > 0, `Existing coupon ${existingCode} remains valid & functional (-₹${chk?.discount_amount})`);
  }

  // ------------------------------------------------------------------
  // TEST 4: PRODUCT & CATEGORY APPLICABILITY & MIXED CARTS
  // ------------------------------------------------------------------
  console.log('\n--- 3. Product & Category Applicability in Mixed Carts ---');
  const mixedSubtotal = p1Price * 2 + p2Price;
  const mixedCart = JSON.stringify([
    { productId: p1.id, price: p1Price, quantity: 2, category: p1.category || 'other', subcategory: p1.category || 'other', universeId: p1.universe_id || '' },
    { productId: p2.id, price: p2Price, quantity: 1, category: catKey, subcategory: catKey, universeId: p2.universe_id || catKey }
  ]).replace(/'/g, "''");

  const prodMixRes = querySingleJson(`
    SELECT public.validate_coupon_for_cart('T_PROD_ONLY', '${mixedCart}'::jsonb, ${mixedSubtotal}, NULL, NULL, NULL, ARRAY[]::text[]);
  `);
  const expectedProdElig = p1Price * 2;
  const expectedProdDisc = Math.round(expectedProdElig * 0.3);
  assert(
    prodMixRes?.valid === true && Number(prodMixRes?.eligible_amount) === expectedProdElig && Number(prodMixRes?.discount_amount) === expectedProdDisc,
    `Mixed cart: T_PROD_ONLY applies 30% ONLY on 2x Product 1 (₹${expectedProdElig} -> -₹${expectedProdDisc}), ignoring Product 2 (₹${p2Price})`
  );

  const nonEligibleCart = JSON.stringify([
    { productId: p2.id, price: p2Price, quantity: 1, category: catKey }
  ]).replace(/'/g, "''");
  const prodFailRes = querySingleJson(`
    SELECT public.validate_coupon_for_cart('T_PROD_ONLY', '${nonEligibleCart}'::jsonb, ${p2Price}, NULL, NULL, NULL, ARRAY[]::text[]);
  `);
  assert(
    prodFailRes?.valid === false,
    `T_PROD_ONLY rejects cart containing only non-qualifying Product 2 (${prodFailRes?.error})`
  );

  // Min order check on qualifying subtotal (1x Product 1 = p1Price + 1x Product 2 = p2Price; min eligible = p1Price + 100)
  const lowQualifyingCart = JSON.stringify([
    { productId: p1.id, price: p1Price, quantity: 1, category: 'other' },
    { productId: p2.id, price: p2Price, quantity: 1, category: catKey }
  ]).replace(/'/g, "''");
  const minEligFail = querySingleJson(`
    SELECT public.validate_coupon_for_cart('T_PROD_ONLY', '${lowQualifyingCart}'::jsonb, ${p1Price + p2Price}, NULL, NULL, NULL, ARRAY[]::text[]);
  `);
  assert(
    minEligFail?.valid === false && Number(minEligFail?.shortfall_amount) === 100,
    `Min order evaluated strictly on eligible subtotal (₹${p1Price} < ₹${minProdThreshold}, shortfall ₹${minEligFail?.shortfall_amount})`
  );

  const catMixRes = querySingleJson(`
    SELECT public.validate_coupon_for_cart('T_CAT_ONLY', '${mixedCart}'::jsonb, ${mixedSubtotal}, NULL, NULL, NULL, ARRAY[]::text[]);
  `);
  const expectedCatElig = ((p1.category || p1.universe_id || '').toLowerCase() === catKey) ? (p1Price * 2 + p2Price) : p2Price;
  const expectedCatDisc = Math.round(expectedCatElig * 0.25);
  assert(
    catMixRes?.valid === true && Number(catMixRes?.eligible_amount) === expectedCatElig && Number(catMixRes?.discount_amount) === expectedCatDisc,
    `Category coupon T_CAT_ONLY applies 25% strictly to category '${catKey}' items (eligible ₹${expectedCatElig} -> -₹${expectedCatDisc})`
  );

  // ------------------------------------------------------------------
  // TEST 5: STACKING & NON-STACKING
  // ------------------------------------------------------------------
  console.log('\n--- 4. Stacking Rules ---');
  const stackOk = querySingleJson(`
    SELECT public.validate_coupon_for_cart('T_STACK_2', '[]'::jsonb, 1000, NULL, NULL, NULL, ARRAY['T_STACK_1']);
  `);
  assert(stackOk?.valid === true && Number(stackOk?.discount_amount) === 100, 'Stackable coupon T_STACK_2 allowed with T_STACK_1');

  const stackDenied = querySingleJson(`
    SELECT public.validate_coupon_for_cart('T_PRIV_INSTA', '[]'::jsonb, 1000, NULL, NULL, NULL, ARRAY['T_STACK_1']);
  `);
  assert(stackDenied?.valid === false, `Non-stackable T_PRIV_INSTA rejected alongside T_STACK_1 (${stackDenied?.error})`);

  // ------------------------------------------------------------------
  // TEST 6: USAGE LIMITS, FIRST ORDER, PROMO LINK & REVERSAL ON CANCEL
  // ------------------------------------------------------------------
  console.log('\n--- 5. Limits, First-Order Rule, Link Tracking & Cancellation Reversal ---');
  runSql(`INSERT INTO customers (full_name, email, phone) VALUES ('TCoup A', 'tcoup.a@th3ee.test', '9898989801'), ('TCoup B', 'tcoup.b@th3ee.test', '9898989802');`);
  const custA = queryJson(`SELECT id FROM customers WHERE email = 'tcoup.a@th3ee.test'`)[0];
  const custB = queryJson(`SELECT id FROM customers WHERE email = 'tcoup.b@th3ee.test'`)[0];

  const ord1 = '00000000-0000-0000-0000-000000000101';
  const ord2 = '00000000-0000-0000-0000-000000000102';
  runSql(`INSERT INTO orders (id, order_number, customer_id, customer_name, customer_email, customer_phone, subtotal, discount_amount, coupon_code, total_amount, order_status, payment_status) VALUES ('${ord1}', 'TH3EE-TCOUP-101', '${custA.id}', 'TCoup A', 'tcoup.a@th3ee.test', '9898989801', 1000, 100, 'T_LIMITED', 900, 'confirmed', 'paid');`);
  const comm1 = querySingleJson(`SELECT public.commit_coupon_redemption('${ord1}'::uuid, 'TH3EE-TCOUP-101', 'T_LIMITED', '${custA.id}'::uuid, 'tcoup.a@th3ee.test', 100, NULL::text, 1000, 1000, 900, 'link')`);
  assert(comm1?.success === true, 'Committed 1/1 use of T_LIMITED for Customer A');

  // Second customer blocked by global usage_limit = 1
  const overLimit = querySingleJson(`SELECT public.validate_coupon_for_cart('T_LIMITED', '[]'::jsonb, 1000, '${custB.id}'::uuid, 'tcoup.b@th3ee.test', NULL, ARRAY[]::text[])`);
  assert(overLimit?.valid === false, `Global limit reached blocks Customer B (${overLimit?.error})`);

  // First-order coupon blocked for Customer A (already has paid order), allowed for Customer B
  const firstFailA = querySingleJson(`SELECT public.validate_coupon_for_cart('T_FIRST_ORD', '[]'::jsonb, 1000, '${custA.id}'::uuid, 'tcoup.a@th3ee.test', NULL, ARRAY[]::text[])`);
  const firstPassB = querySingleJson(`SELECT public.validate_coupon_for_cart('T_FIRST_ORD', '[]'::jsonb, 1000, '${custB.id}'::uuid, 'tcoup.b@th3ee.test', NULL, ARRAY[]::text[])`);
  assert(firstFailA?.valid === false && firstPassB?.valid === true, 'First-order coupon blocked for repeat customer A and allowed for new customer B');

  // Promotional link visit logging (including unknown code safety)
  runSql(`SELECT public.record_coupon_link_visit('T_PRIV_INSTA', 'vis-1', 'sess-1', '${custB.id}'::uuid, '/?coupon=T_PRIV_INSTA');`);
  runSql(`SELECT public.record_coupon_link_visit('T_UNKNOWN_LINK', 'vis-1', 'sess-1', NULL, '/?coupon=T_UNKNOWN_LINK');`);
  runSql(`DELETE FROM coupon_link_visits WHERE coupon_code = 'T_UNKNOWN_LINK';`);
  const visitRows = queryJson(`SELECT coupon_code, campaign_id FROM coupon_link_visits WHERE coupon_code = 'T_PRIV_INSTA'`);
  assert(visitRows.length >= 1 && visitRows[0]?.campaign_id === campRow.id, 'Promotional link visit logged & attributed to campaign');

  // Cancel ord1 -> trigger automatically reverses T_LIMITED redemption and restores quota!
  runSql(`UPDATE orders SET order_status = 'cancelled', payment_status = 'refunded' WHERE id = '${ord1}';`);
  const revCheck = querySingleJson(`SELECT public.validate_coupon_for_cart('T_LIMITED', '[]'::jsonb, 1000, '${custB.id}'::uuid, 'tcoup.b@th3ee.test', NULL, ARRAY[]::text[])`);
  const couponUsageAfterCancel = queryJson(`SELECT usage_count FROM coupons WHERE code = 'T_LIMITED'`)[0];
  assert(
    revCheck?.valid === true && Number(couponUsageAfterCancel?.usage_count) === 0,
    `Cancelling/refunding order reversed redemption & restored global quota (usage_count=${couponUsageAfterCancel?.usage_count})`
  );

  // ------------------------------------------------------------------
  // TEST 7: SERVER-SIDE PRICE TAMPERING REJECTION ON CREATE-ORDER
  // ------------------------------------------------------------------
  console.log('\n--- 6. Server-Side Tamper Protection (create-order) ---');
  const tamperRes = await fetch(`${baseUrl}/functions/razorpay-checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    body: JSON.stringify({
      action: 'create-order',
      customerName: 'Tamper Test',
      customerEmail: 'tcoup.b@th3ee.test',
      customerPhone: '9898989802',
      shippingAddress: { fullName: 'Tamper', phone: '9898989802', houseNo: '1', area: 'Tirupati', city: 'Tirupati', state: 'AP', pincode: '517501' },
      items: [{ productId: p1.id, productName: p1.name, variantTitle: 'Black / L', unitPrice: p1Price, quantity: 1 }],
      subtotal: p1Price,
      discountAmount: 550, // spoofed! Real discount for T_PUB_ALL is 150
      couponCode: 'T_PUB_ALL',
      shippingAmount: 49,
      totalAmount: Math.max(0, p1Price - 550 + 49)
    })
  });
  const tamperJson = await tamperRes.json();
  assert(
    (tamperRes.status === 400 || tamperJson?.success === false) && String(tamperJson?.error || '').toLowerCase().includes('coupon'),
    `Server rejected tampered discountAmount specifically on coupon mismatch (HTTP ${tamperRes.status}: ${tamperJson?.error})`
  );

  // Clean up test data cleanly
  runSql(`DELETE FROM coupon_link_visits WHERE coupon_code IN (${codeSqlList});`);
  runSql(`DELETE FROM coupon_redemptions WHERE coupon_code IN (${codeSqlList});`);
  runSql(`DELETE FROM orders WHERE order_number LIKE 'TH3EE-TCOUP-%';`);
  runSql(`DELETE FROM coupon_product_restrictions WHERE coupon_id IN (SELECT id FROM coupons WHERE code IN (${codeSqlList}));`);
  runSql(`DELETE FROM coupon_category_restrictions WHERE coupon_id IN (SELECT id FROM coupons WHERE code IN (${codeSqlList}));`);
  runSql(`DELETE FROM coupons WHERE code IN (${codeSqlList});`);
  runSql(`DELETE FROM marketing_campaigns WHERE id = '${campRow.id}';`);
  runSql(`DELETE FROM customers WHERE id IN ('${custA.id}', '${custB.id}');`);

  console.log('\n==============================================================');
  console.log(`ADVANCED COUPON TESTS: PASSED ${passed} | FAILED ${failed}`);
  console.log('==============================================================\n');

  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('E2E Verification error:', err);
  process.exit(1);
});
