import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { randomUUID, randomBytes, scryptSync, createHmac, createHash } from 'node:crypto';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const apiBasePort = Number(process.env.TEST_API_BASE_PORT || 3001);
if (!Number.isInteger(apiBasePort) || apiBasePort < 1024 || apiBasePort > 65534) {
  throw new Error('TEST_API_BASE_PORT must be an integer between 1024 and 65534');
}
const apiSecondPort = apiBasePort + 1;
const backendDir = new URL('..', import.meta.url);
const children = new Set();
let fakeN8nRequests = 0;
let failResendRequests = false;
const fakeN8n = createServer((request,response) => {
  request.resume();
  if (request.method === 'POST' && request.url === '/webhook/tenant-test') {
    fakeN8nRequests += 1;
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end('{\"accepted\":true}');
    return;
  }
  response.writeHead(404);
  response.end();
});
const sentEmails = [];
const fakeResend = createServer(async (request,response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  if (request.method === 'POST' && request.url === '/emails' && request.headers.authorization === 'Bearer ci-only-resend-key') {
    if (failResendRequests) {
      response.writeHead(503, { 'Content-Type': 'application/json' });
      response.end('{"error":"temporary provider failure"}');
      return;
    }
    sentEmails.push(JSON.parse(body));
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end('{"id":"email-ci"}');
    return;
  }
  response.writeHead(401, { 'Content-Type': 'application/json' });
  response.end('{"error":"unauthorized"}');
});

function startApi(port, extraEnv = {}) {
  const childEnv = { ...process.env, ...extraEnv, PORT: String(port) };
  for (const [key, value] of Object.entries(extraEnv)) {
    if (value === null) delete childEnv[key];
  }
  console.log(`Starting test API on ${port}; transactional email configured: ${Boolean(childEnv.RESEND_API_KEY && childEnv.EMAIL_FROM)}`);
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: backendDir,
    env: childEnv,
    stdio: 'inherit',
  });
  children.add(child);
  child.once('exit', () => children.delete(child));
  return child;
}

async function waitForHealth(child, port, label) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`${label} API exited before becoming healthy`);
    }
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      if (response.ok) {
        const body = await response.json();
        if (body.status === 'ok' && body.database === 'connected') return;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`${label} API did not become healthy within 30 seconds`);
}

async function verifyMetaWebhook() {
  const challengeResponse = await fetch(`http://127.0.0.1:${apiBasePort}/api/public/facebook/webhook?hub.mode=subscribe&hub.verify_token=ci-test-verify-token&hub.challenge=challenge-123`);
  if (challengeResponse.status !== 200 || await challengeResponse.text() !== "challenge-123") {
    throw new Error("Meta webhook challenge verification failed");
  }
  const payload = JSON.stringify({ object: "page", entry: [] });
  const signature = "sha256=" + createHmac("sha256", "ci-test-meta-app-secret").update(payload).digest("hex");
  const validResponse = await fetch(`http://127.0.0.1:${apiBasePort}/api/public/facebook/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-hub-signature-256": signature },
    body: payload,
  });
  if (validResponse.status !== 200) throw new Error("Valid Meta webhook signature was rejected");
  const invalidResponse = await fetch(`http://127.0.0.1:${apiBasePort}/api/public/facebook/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-hub-signature-256": "sha256=" + "0".repeat(64) },
    body: payload,
  });
  if (invalidResponse.status !== 401) throw new Error("Invalid Meta webhook signature was accepted");
}

async function seedVerifiedCustomer(label) {
  const unique = randomUUID().replaceAll('-', '').slice(0, 10);
  const password = 'ci-seeded-password-123';
  const salt = randomBytes(16).toString('hex');
  const passwordHash = salt + ':' + scryptSync(password,salt,64).toString('hex');
  const email = label + '-' + unique + '@example.test';
  const { rows } = await pool.query("INSERT INTO chefox.users(full_name,username,email,password_hash,email_verified_at,terms_accepted_at,terms_version) VALUES($1,$2,$3,$4,now(),now(),'2026-12-12') RETURNING id,email,role,session_version",[label,'seed_' + unique,email,passwordHash]);
  const now = Math.floor(Date.now()/1000);
  const header = Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url');
  const payload = Buffer.from(JSON.stringify({sub:rows[0].id,email:rows[0].email,role:rows[0].role,sv:rows[0].session_version,iat:now,exp:now+3600})).toString('base64url');
  const input = header + '.' + payload;
  const token = input + '.' + createHmac('sha256',process.env.JWT_SECRET).update(input).digest('base64url');
  return { user: rows[0], password, cookie: 'chefox_session=' + token };
}

async function verifyMetaDataDeletion() {
  const unique = randomUUID().replaceAll('-', '').slice(0, 10);
  const linked = await seedVerifiedCustomer('meta-delete');
  const facebookUserId = '987654321012345';
  await pool.query('INSERT INTO chefox.facebook_identities(user_id,facebook_user_id) VALUES($1,$2)',[linked.user.id,facebookUserId]);
  const payload = Buffer.from(JSON.stringify({ algorithm: 'HMAC-SHA256', user_id: facebookUserId })).toString('base64url');
  const signature = createHmac('sha256', 'ci-test-meta-app-secret').update(payload).digest('base64url');
  const response = await fetch('http://127.0.0.1:' + apiBasePort + '/api/public/facebook/data-deletion', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ signed_request: signature + '.' + payload }) });
  const data = await response.json().catch(() => ({}));
  if (response.status !== 200 || !data.confirmation_code || !data.url) throw new Error('Valid Meta data-deletion signed request was rejected: ' + JSON.stringify(data));
  const statusUrl = new URL(data.url);
  statusUrl.protocol = 'http:';
  statusUrl.host = '127.0.0.1:' + apiBasePort;
  const status = await fetch(statusUrl);
  const statusData = await status.json().catch(() => ({}));
  if (status.status !== 200 || statusData.status !== 'completed') throw new Error('Meta data-deletion status did not complete for the linked customer');
  const deleted = await pool.query('SELECT id FROM chefox.users WHERE id=$1',[linked.user.id]);
  if (deleted.rows.length) throw new Error('Meta signed data-deletion did not erase the linked Chefox customer account');
  const invalid = await fetch('http://127.0.0.1:' + apiBasePort + '/api/public/facebook/data-deletion', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ signed_request: 'invalid.' + payload }) });
  if (invalid.status !== 401) throw new Error('Invalid Meta data-deletion signature was accepted');
}
async function verifySchema(label) {
  const migrations = await pool.query('SELECT version FROM chefox.schema_migrations ORDER BY version');
  const plans = await pool.query('SELECT slug FROM chefox.plans ORDER BY slug');
  if (migrations.rows.length !== 22 || migrations.rows[0].version !== '001_chefox_core' || migrations.rows[1].version !== '002_products_orders' || migrations.rows[2].version !== '003_facebook_token_vault' || migrations.rows[3].version !== '004_messenger_conversations' || migrations.rows[4].version !== '005_subscription_periods' || migrations.rows[5].version !== '006_facebook_webhook_idempotency' || migrations.rows[6].version !== '007_messenger_inbox_events' || migrations.rows[7].version !== '008_product_cost_tracking' || migrations.rows[8].version !== '009_plan_usage_limits' || migrations.rows[9].version !== '010_ai_usage_ledger' || migrations.rows[10].version !== '011_messenger_order_idempotency' || migrations.rows[11].version !== '012_store_delivery_settings' || migrations.rows[12].version !== '013_facebook_page_global_ownership' || migrations.rows[13].version !== '014_reject_legacy_plaintext_page_tokens' || migrations.rows[14].version !== '015_support_requests' || migrations.rows[15].version !== '016_password_reset_sessions' || migrations.rows[16].version !== '017_email_verification' || migrations.rows[17].version !== '018_terms_acceptance' || migrations.rows[18].version !== '019_align_plan_features_with_mvp' || migrations.rows[19].version !== '020_bind_facebook_oauth_state_to_session' || migrations.rows[20].version !== '021_facebook_data_deletion' || migrations.rows[21].version !== '022_anonymize_subscription_records_on_deletion') {
    throw new Error(`${label}: migration ledger is missing or contains unexpected versions`);
  }
  if (plans.rows.length !== 3) throw new Error(`${label}: expected exactly three seeded plans`);
  const planFeatures = await pool.query("SELECT slug,features FROM chefox.plans ORDER BY slug");
  const expectedFeatures = {
    starter: ['1 Facebook Page','Up to 100 products','1,000 AI messages per month','AI Messenger product replies','Order and inventory management','Sales overview and gross profit'],
    growth: ['Up to 3 Facebook Pages','Up to 1,000 products','5,000 AI messages per month','AI Messenger order collection','Multi-Page product and inventory management','Order history, sales analytics and gross profit'],
    scale: ['Up to 10 Facebook Pages','Up to 10,000 products','20,000 AI messages per month','AI Messenger order collection','Product and inventory management','Sales analytics and gross profit'],
  };
  for (const plan of planFeatures.rows) {
    if (JSON.stringify(plan.features) !== JSON.stringify(expectedFeatures[plan.slug])) {
      throw new Error(`${label}: ${plan.slug} package features do not match the shipped MVP`);
    }
  }
  const idempotencyColumn = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema='chefox' AND table_name='orders' AND column_name='source_message_id'");
  if (idempotencyColumn.rows.length !== 1) throw new Error(`${label}: Messenger order idempotency column is missing`);
  const storeSettingsTable = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema='chefox' AND table_name='store_settings'");
  if (storeSettingsTable.rows.length !== 1) throw new Error(`${label}: store settings table is missing`);
  const supportTable = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema='chefox' AND table_name='support_requests'");
  if (supportTable.rows.length !== 1) throw new Error(`${label}: support requests table is missing`);
  const pageOwnershipIndex = await pool.query("SELECT indexname FROM pg_indexes WHERE schemaname='chefox' AND indexname='chefox_facebook_pages_global_page_id_unique'");
  if (pageOwnershipIndex.rows.length !== 1) throw new Error(`${label}: global Facebook Page ownership index is missing`);
  const resetSchema = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema='chefox' AND table_name='users' AND column_name='session_version'");
  const resetTokens = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema='chefox' AND table_name='password_reset_tokens'");
  if (resetSchema.rows.length !== 1 || resetTokens.rows.length !== 1) throw new Error(`${label}: password reset session schema is missing`);
  const emailVerifiedColumn = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema='chefox' AND table_name='users' AND column_name='email_verified_at'");
  const emailTokens = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema='chefox' AND table_name='email_verification_tokens'");
  if (emailVerifiedColumn.rows.length !== 1 || emailTokens.rows.length !== 1) throw new Error(`${label}: email verification schema is missing`);
  const termsColumn = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema='chefox' AND table_name='users' AND column_name='terms_accepted_at'");
  const termsVersionColumn = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema='chefox' AND table_name='users' AND column_name='terms_version'");
  if (termsColumn.rows.length !== 1 || termsVersionColumn.rows.length !== 1) throw new Error(`${label}: terms acceptance metadata is missing`);
  const oauthSessionColumn = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema='chefox' AND table_name='facebook_oauth_states' AND column_name='session_token_hash'");
  if (oauthSessionColumn.rows.length !== 1) throw new Error(`${label}: Facebook OAuth session binding is missing`);
  const limits = await pool.query("SELECT slug,max_pages,max_products,monthly_ai_messages FROM chefox.plans ORDER BY slug");
  if (limits.rows.find((row) => row.slug === 'starter')?.max_pages !== 1 || limits.rows.find((row) => row.slug === 'growth')?.max_pages !== 3 || limits.rows.find((row) => row.slug === 'scale')?.max_pages !== 10) throw new Error(`${label}: plan limits are incorrect`);
  const tables = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema='chefox'");
  const tableNames = new Set(tables.rows.map((row) => row.table_name));
  for (const name of ['products','orders','order_items','facebook_page_secrets','messenger_conversations','facebook_message_events','ai_usage_events','support_requests','facebook_identities','facebook_data_deletion_requests']) if (!tableNames.has(name)) throw new Error(`${label}: missing ${name} table`);
}

async function apiRequest(path, { method = 'GET', cookie, body, internalKey, port = apiBasePort } = {}) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      Origin: 'http://localhost:8080',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(internalKey ? { 'x-chefox-internal-key': internalKey } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

async function createVerifiedAccount(account) {
  const signup = await apiRequest('/api/auth/signup', { method: 'POST', body: { ...account, termsAccepted: true } });
  if (signup.response.status !== 201 || signup.data.verificationRequired !== true) {
    throw new Error('Customer signup did not require email verification: ' + JSON.stringify(signup.data));
  }
  const initialEmail = sentEmails.pop();
  const initialLink = initialEmail?.html?.match(/href="([^"]+)"/)?.[1];
  const initialToken = initialLink ? new URL(initialLink).searchParams.get('token') : null;
  if (!initialToken) throw new Error('Signup verification email did not contain a token');
  const blockedLogin = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { identifier: account.email, password: account.password },
  });
  if (blockedLogin.response.status !== 403) throw new Error('Unverified account was allowed to log in');
  const resend = await apiRequest('/api/auth/resend-verification', {
    method: 'POST',
    body: { email: account.email },
  });
  if (resend.response.status !== 200 || sentEmails.length !== 1) throw new Error('Verification resend did not send a new link');
  const resendEmail = sentEmails.pop();
  const resendLink = resendEmail?.html?.match(/href="([^"]+)"/)?.[1];
  const verificationToken = resendLink ? new URL(resendLink).searchParams.get('token') : null;
  if (!verificationToken) throw new Error('Resent verification email did not contain a token');
  const oldToken = await apiRequest('/api/auth/verify-email', { method: 'POST', body: { token: initialToken } });
  if (oldToken.response.status !== 400) throw new Error('Resending verification did not invalidate the previous token');
  const unknownResend = await apiRequest('/api/auth/resend-verification', {
    method: 'POST',
    body: { email: 'not-registered@example.test' },
  });
  if (unknownResend.response.status !== 200 || sentEmails.length !== 0) throw new Error('Verification resend revealed account existence');
  const verified = await apiRequest('/api/auth/verify-email', { method: 'POST', body: { token: verificationToken } });
  if (verified.response.status !== 200) throw new Error('Email verification failed: ' + JSON.stringify(verified.data));
  const reused = await apiRequest('/api/auth/verify-email', { method: 'POST', body: { token: verificationToken } });
  if (reused.response.status !== 400) throw new Error('Email verification token was reusable');
  const login = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { identifier: account.email, password: account.password },
  });
  if (login.response.status !== 200) throw new Error('Verified account could not log in: ' + JSON.stringify(login.data));
  const { rows } = await pool.query('SELECT id,full_name,username,email,role,terms_accepted_at,terms_version FROM chefox.users WHERE email=$1', [account.email]);
  if (!rows[0]) throw new Error('Verified customer record was not found');
  if (!rows[0].terms_accepted_at || rows[0].terms_version !== '2026-12-12') throw new Error('Customer Terms acceptance was not recorded with the current version');
  return { response: { status: 201, headers: login.response.headers }, data: { user: rows[0] } };
}

async function verifySignupRollsBackOnEmailFailure() {
  const unique = randomUUID().replaceAll('-', '').slice(0, 10);
  const email = `email-failure-${unique}@example.test`;
  failResendRequests = true;
  let attempt;
  try {
    attempt = await apiRequest('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Email Provider Failure',
        username: `email_failure_${unique}`,
        email,
        password: 'ci-test-password-123',
        termsAccepted: true,
      },
    });
  } finally {
    failResendRequests = false;
  }
  if (attempt.response.status !== 503) {
    throw new Error('Signup did not fail safely when the email provider rejected delivery');
  }
  const stored = await pool.query('SELECT id FROM chefox.users WHERE email=$1', [email]);
  if (stored.rows.length !== 0) {
    throw new Error('Signup left an unverified customer account after email delivery failed');
  }
}

async function verifySignupRequiresEmailDelivery() {
  const unique = randomUUID().replaceAll('-', '').slice(0, 10);
  const email = `email-disabled-${unique}@example.test`;
  const attempt = await apiRequest('/api/auth/signup', {
    method: 'POST',
    port: apiSecondPort,
    body: {
      fullName: 'Email Disabled',
      username: `emoff_${unique}`,
      email,
      password: 'ci-test-password-123',
      termsAccepted: true,
    },
  });
  if (attempt.response.status !== 503) {
    throw new Error('Signup was accepted while transactional email was disabled (HTTP ' + attempt.response.status + ' on port ' + apiSecondPort + '): ' + JSON.stringify(attempt.data));
  }
  const stored = await pool.query('SELECT id FROM chefox.users WHERE email=$1', [email]);
  if (stored.rows.length !== 0) {
    throw new Error('Signup created an unverified account without a deliverable verification email');
  }
}

async function verifyCustomerWorkflows() {
  const unique = randomUUID().replaceAll('-', '').slice(0, 10);
  const termsRejected = await apiRequest('/api/auth/signup', {
    method: 'POST',
    body: { fullName: 'CI No Terms', username: `no_terms_${unique}`, email: `no-terms-${unique}@example.test`, password: 'ci-test-password-123', termsAccepted: false },
  });
  if (termsRejected.response.status !== 400) throw new Error('Signup was allowed without Terms acceptance');
  const signup = await createVerifiedAccount({
      fullName: 'CI Customer',
      username: `ci_${unique}`,
      email: `ci-${unique}@example.test`,
      password: 'ci-test-password-123',
  });
  if (signup.response.status !== 201) throw new Error('Customer signup API failed: ' + JSON.stringify(signup.data));
  const cookie = signup.response.headers.get('set-cookie')?.split(';', 1)[0];
  if (!cookie) throw new Error('Signup did not issue an HttpOnly session cookie');
  const oauthState = randomUUID();
  const rawSessionToken = cookie.slice(cookie.indexOf('=') + 1);
  const sessionHash = createHash('sha256').update(rawSessionToken).digest('hex');
  await pool.query("INSERT INTO chefox.facebook_oauth_states(state,user_id,session_token_hash,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')", [oauthState,signup.data.user.id,sessionHash]);
  const callbackUrl = 'http://127.0.0.1:' + apiBasePort + '/api/public/facebook/callback?state=' + encodeURIComponent(oauthState) + '&code=ci-unused-code';
  const crossBrowserCallback = await fetch(callbackUrl, { redirect: 'manual' });
  if (crossBrowserCallback.status !== 302 || !String(crossBrowserCallback.headers.get('location') || '').includes('facebook=invalid_state')) throw new Error('Facebook OAuth callback accepted state without its initiating browser session');
  const preservedOAuthState = await pool.query("SELECT state FROM chefox.facebook_oauth_states WHERE state=$1", [oauthState]);
  if (preservedOAuthState.rows.length !== 1) throw new Error('Rejected cross-browser OAuth callback consumed the legitimate session state');
  await pool.query("DELETE FROM chefox.facebook_oauth_states WHERE state=$1", [oauthState]);
  const accountOverview = await apiRequest('/api/account/overview', { cookie });
  if (accountOverview.response.status !== 200 || accountOverview.data.paymentNumbers?.bkash !== '01700000000' || accountOverview.data.paymentNumbers?.nagad !== '01800000000' || accountOverview.data.paymentModes?.bkash !== 'send_money') {
    throw new Error('Customer checkout did not receive the configured merchant payment destinations');
  }
  const unavailableMethod = await apiRequest('/api/subscriptions', {
    method: 'POST', cookie, port: apiSecondPort,
    body: { planId: (await pool.query("SELECT id FROM chefox.plans WHERE slug='starter' LIMIT 1")).rows[0].id, billingCycle: 'monthly', paymentMethod: 'nagad', senderNumber: '01712345678', transactionId: 'CI-NAGAD-OFF-' + unique },
  });
  if (unavailableMethod.response.status !== 503) throw new Error('Subscription API accepted a payment method without a configured merchant destination');

  const starterPlan = await pool.query("SELECT id FROM chefox.plans WHERE slug='starter' LIMIT 1");
  const payment = await apiRequest('/api/subscriptions', {
    method: 'POST', cookie,
    body: { planId: starterPlan.rows[0].id, billingCycle: 'monthly', paymentMethod: 'bkash', senderNumber: '01712345678', transactionId: 'CI-PAY-' + unique },
  });
  if (payment.response.status !== 201 || payment.data.subscription?.status !== 'pending_review') {
    throw new Error('Customer payment submission failed: ' + JSON.stringify(payment.data));
  }
  const duplicatePayment = await apiRequest('/api/subscriptions', {
    method: 'POST', cookie,
    body: { planId: starterPlan.rows[0].id, billingCycle: 'monthly', paymentMethod: 'bkash', senderNumber: '01712345678', transactionId: 'CI-PAY-' + unique },
  });
  if (duplicatePayment.response.status !== 409) throw new Error('Duplicate merchant transaction ID was accepted');
  await pool.query(
    "INSERT INTO chefox.subscriptions(user_id,plan_id,billing_cycle,amount_bdt,payment_method,sender_number,transaction_id,status,current_period_start,current_period_end) VALUES($1,$2,'monthly',499,'bkash','01712345678',$3,'active',now(),now()+interval '1 month')",
    [signup.data.user.id,starterPlan.rows[0].id,'CI-'+unique],
  );

  await pool.query("UPDATE chefox.plans SET max_products=1 WHERE slug='starter'");
  const product = await apiRequest('/api/products', {
    method: 'POST',
    cookie,
    body: { name: 'CI inventory item', sku: `CI-${unique}`, category: 'Testing', price: 100, costPrice: 60, stock: 5 },
  });
  if (product.response.status !== 201) throw new Error('Product creation API failed: ' + JSON.stringify(product.data));
  const overLimitProduct = await apiRequest('/api/products', {
    method: 'POST',
    cookie,
    body: { name: 'Second CI item', sku: `CI-SECOND-${unique}`, category: 'Testing', price: 50, costPrice: 20, stock: 2 },
  });
  if (overLimitProduct.response.status !== 403) throw new Error('Starter product limit was not enforced');
  await pool.query("UPDATE chefox.plans SET max_products=100 WHERE slug='starter'");

  // Two simultaneous creates must not both pass a one-product subscription quota.
  const raceSignup = await createVerifiedAccount({
      fullName: 'CI Concurrent Customer',
      username: `race_${unique}`,
      email: `race-${unique}@example.test`,
      password: 'ci-test-password-123',
  });
  if (raceSignup.response.status !== 201) throw new Error('Concurrent quota test signup failed');
  const raceCookie = raceSignup.response.headers.get('set-cookie')?.split(';', 1)[0];
  await pool.query(
    "INSERT INTO chefox.subscriptions(user_id,plan_id,billing_cycle,amount_bdt,payment_method,sender_number,transaction_id,status,current_period_start,current_period_end) VALUES($1,$2,'monthly',499,'bkash','01712345678',$3,'active',now(),now()+interval '1 month')",
    [raceSignup.data.user.id,starterPlan.rows[0].id,'CI-RACE-'+unique],
  );
  await pool.query("UPDATE chefox.plans SET max_products=1 WHERE slug='starter'");
  const concurrentProducts = await Promise.all([1, 2].map((number) => apiRequest('/api/products', {
    method: 'POST',
    cookie: raceCookie,
    body: { name: `Concurrent item ${number}`, sku: `RACE-${unique}-${number}`, price: 25, stock: 1 },
  })));
  const concurrentCreated = concurrentProducts.filter((item) => item.response.status === 201).length;
  const concurrentBlocked = concurrentProducts.filter((item) => item.response.status === 403).length;
  if (concurrentCreated !== 1 || concurrentBlocked !== 1) {
    throw new Error('Concurrent product requests bypassed the subscription quota: ' + JSON.stringify(concurrentProducts.map((item) => ({ status: item.response.status, data: item.data }))));
  }
  await pool.query("UPDATE chefox.plans SET max_products=100 WHERE slug='starter'");

  const deliverySettings = await apiRequest('/api/store/settings', {
    cookie,
  });
  if (deliverySettings.response.status !== 200 || Number(deliverySettings.data.settings.delivery_fee_bdt) !== 0) throw new Error('Store delivery settings default was not returned');
  const savedDeliverySettings = await apiRequest('/api/store/settings', {
    method: 'PATCH',
    cookie,
    body: { deliveryFee: 45, freeDeliveryThreshold: 200 },
  });
  if (savedDeliverySettings.response.status !== 200) throw new Error('Merchant delivery settings could not be saved');
  const tenantCatalog = await apiRequest('/internal/tenant/products', {
    method: 'POST',
    internalKey: process.env.N8N_TENANT_WEBHOOK_SECRET,
    body: { userId: signup.data.user.id },
  });
  if (tenantCatalog.response.status !== 200 || Number(tenantCatalog.data.storeSettings?.delivery_fee_bdt) !== 45 || Number(tenantCatalog.data.storeSettings?.free_delivery_threshold_bdt) !== 200) {
    throw new Error('Private Messenger catalog did not receive the saved merchant delivery policy');
  }
  const order = await apiRequest('/api/orders', {
    method: 'POST',
    cookie,
    body: {
      customerName: 'CI Buyer',
      customerPhone: '01712345678',
      deliveryAddress: '1 Test Road, Dhaka',
      channel: 'website',
      deliveryFee: 10,
      items: [{ productId: product.data.product.id, quantity: 2 }],
    },
  });
  if (order.response.status !== 201 || Number(order.data.order.total) !== 200) {
    throw new Error('Order creation or total calculation failed (HTTP ' + order.response.status + '): ' + JSON.stringify(order.data));
  }

  const inventory = await apiRequest('/api/products', { cookie });
  const savedProduct = inventory.data.products?.find((item) => item.id === product.data.product.id);
  if (!savedProduct || savedProduct.stock !== 3) throw new Error('Order did not decrement inventory correctly');

  const cancelled = await apiRequest('/api/orders/' + encodeURIComponent(order.data.order.id), {
    method: 'PATCH',
    cookie,
    body: { status: 'Cancelled' },
  });
  if (cancelled.response.status !== 200) throw new Error('Order cancellation failed');
  const restoredInventory = await apiRequest('/api/products', { cookie });
  if (restoredInventory.data.products?.find((item) => item.id === product.data.product.id)?.stock !== 5) {
    throw new Error('Cancelling an order did not restore reserved inventory');
  }

  const reopened = await apiRequest('/api/orders/' + encodeURIComponent(order.data.order.id), {
    method: 'PATCH',
    cookie,
    body: { status: 'Processing' },
  });
  if (reopened.response.status !== 200) throw new Error('Cancelled order could not be safely reopened');
  const reservedAgain = await apiRequest('/api/products', { cookie });
  if (reservedAgain.data.products?.find((item) => item.id === product.data.product.id)?.stock !== 3) {
    throw new Error('Reopening an order did not reserve inventory again');
  }

  const insufficient = await apiRequest('/api/orders', {
    method: 'POST',
    cookie,
    body: {
      customerName: 'CI Buyer',
      customerPhone: '01712345678',
      deliveryAddress: '1 Test Road, Dhaka',
      items: [{ productId: product.data.product.id, quantity: 4 }],
    },
  });
  if (insufficient.response.status !== 409) throw new Error('Insufficient inventory was not rejected');

  const delivered = await apiRequest('/api/orders/' + encodeURIComponent(order.data.order.id), {
    method: 'PATCH',
    cookie,
    body: { status: 'Delivered' },
  });
  if (delivered.response.status !== 200) throw new Error('Order could not transition to Delivered');

  const invalidDeliveredCancellation = await apiRequest('/api/orders/' + encodeURIComponent(order.data.order.id), {
    method: 'PATCH',
    cookie,
    body: { status: 'Cancelled' },
  });
  if (invalidDeliveredCancellation.response.status !== 409) throw new Error('Delivered order was allowed to release stock through cancellation');

  const returned = await apiRequest('/api/orders/' + encodeURIComponent(order.data.order.id), {
    method: 'PATCH',
    cookie,
    body: { status: 'Returned' },
  });
  if (returned.response.status !== 200) throw new Error('Returned order status update failed');
  const reopenedReturned = await apiRequest('/api/orders/' + encodeURIComponent(order.data.order.id), {
    method: 'PATCH',
    cookie,
    body: { status: 'Processing' },
  });
  if (reopenedReturned.response.status !== 409) throw new Error('Returned order was reopened without inspection');

  const secondSignup = await createVerifiedAccount({
      fullName: 'Other Customer',
      username: `other_${unique}`,
      email: `other-${unique}@example.test`,
      password: 'ci-test-password-123',
  });
  if (secondSignup.response.status !== 201) throw new Error('Second customer signup failed');
  const secondCookie = secondSignup.response.headers.get('set-cookie')?.split(';', 1)[0];
  const otherInventory = await apiRequest('/api/products', { cookie: secondCookie });
  if (otherInventory.data.products?.length !== 0) throw new Error('Product ownership isolation failed');
  const forbiddenUpdate = await apiRequest(`/api/products/${product.data.product.id}`, {
    method: 'PATCH',
    cookie: secondCookie,
    body: { stock: 999 },
  });
  if (forbiddenUpdate.response.status !== 404) throw new Error('Cross-customer product update was not blocked');

  const pageResult = await pool.query(
    "INSERT INTO chefox.facebook_pages(user_id,page_id,page_name,status,webhook_subscribed) VALUES($1,$2,$3,'automation_active',true) RETURNING id",
    [signup.data.user.id, '123456789012345', 'CI Test Page'],
  );
  const pageRecordId = pageResult.rows[0].id;
  let duplicatePageOwnershipBlocked = false;
  try {
    await pool.query(
      "INSERT INTO chefox.facebook_pages(user_id,page_id,page_name,status,webhook_subscribed) VALUES($1,$2,$3,'connected',true)",
      [secondSignup.data.user.id,'123456789012345','Duplicate CI Page'],
    );
  } catch (error) {
    if (error.code === '23505') duplicatePageOwnershipBlocked = true;
    else throw error;
  }
  if (!duplicatePageOwnershipBlocked) throw new Error('One Facebook Page was allowed to be owned by multiple Chefox tenants');
  const internalKey = process.env.N8N_TENANT_WEBHOOK_SECRET;
  if (!internalKey || internalKey.length < 32) throw new Error('CI internal webhook secret is not configured');

  const starterOrderAttempt = await apiRequest('/internal/tenant/orders', {
    method: 'POST',
    internalKey,
    body: {
      userId: signup.data.user.id,
      pageRecordId,
      senderId: '1234567890',
      sourceMessageId: 'ci-starter-order-'+unique,
      confirmationMessage: 'Yes please confirm this order.',
      customerName: 'Starter Buyer',
      customerPhone: '01712345678',
      deliveryAddress: '1 Starter Road, Dhaka',
      items: [{ productId: product.data.product.id, quantity: 1 }],
    },
  });
  if (starterOrderAttempt.response.status !== 403) throw new Error('Starter package was allowed to use Messenger order automation');

  await pool.query("UPDATE chefox.plans SET monthly_ai_messages=1 WHERE slug='starter'");
  await pool.query(
    "INSERT INTO chefox.ai_usage_events(message_id,user_id) VALUES($1,$2)",
    ['ci-prior-forwarded-'+unique,signup.data.user.id],
  );
  await pool.query(
    "INSERT INTO chefox.facebook_message_events(message_id,page_record_id,sender_id,message_text,status) VALUES($1,$2,$3,$4,'forwarded')",
    ['ci-prior-forwarded-'+unique,pageRecordId,'1234567890','previous message'],
  );
  const quotaPayload = JSON.stringify({
    object: 'page',
    entry: [{ id: '123456789012345', messaging: [{ sender: { id: '1234567890' }, message: { mid: 'ci-quota-'+unique, text: 'Is this available?' }, timestamp: Date.now() }] }],
  });
  const quotaSignature = 'sha256=' + createHmac('sha256','ci-test-meta-app-secret').update(quotaPayload).digest('hex');
  const quotaResponse = await fetch(`http://127.0.0.1:${apiBasePort}/api/public/facebook/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': quotaSignature },
    body: quotaPayload,
  });
  if (quotaResponse.status !== 200) throw new Error('Meta webhook quota test request failed');
  const quotaEvent = await pool.query("SELECT status FROM chefox.facebook_message_events WHERE message_id=$1", ['ci-quota-'+unique]);
  if (quotaEvent.rows[0]?.status !== 'pending') throw new Error('Monthly AI message quota was not enforced');
  if (fakeN8nRequests !== 0) throw new Error('An event over the monthly quota was forwarded to n8n');
  await pool.query("UPDATE chefox.plans SET monthly_ai_messages=1000 WHERE slug='starter'");
  const retried = await apiRequest('/api/inbox/events/' + encodeURIComponent('ci-quota-'+unique) + '/retry', {
    method: 'POST',
    cookie,
  });
  if (retried.response.status !== 200 || fakeN8nRequests !== 1) throw new Error('Pending Messenger event could not be retried after quota reset');
  const retriedStatus = await pool.query("SELECT status FROM chefox.facebook_message_events WHERE message_id=$1", ['ci-quota-'+unique]);
  if (retriedStatus.rows[0]?.status !== 'forwarded') throw new Error('Retried Messenger event was not marked forwarded');

  // Concurrent Meta deliveries must reserve the final available monthly AI slot only once.
  // Two successful usage rows already exist for this customer at this point.
  await pool.query("UPDATE chefox.plans SET monthly_ai_messages=3 WHERE slug='starter'");
  const concurrentWebhookIds = ['ci-concurrent-a-'+unique,'ci-concurrent-b-'+unique];
  const concurrentWebhookResponses = await Promise.all(concurrentWebhookIds.map(async (messageId) => {
    const payload = JSON.stringify({
      object: 'page',
      entry: [{ id: '123456789012345', messaging: [{ sender: { id: '1234567890' }, message: { mid: messageId, text: 'Do you have this item?' }, timestamp: Date.now() }] }],
    });
    const signature = 'sha256=' + createHmac('sha256','ci-test-meta-app-secret').update(payload).digest('hex');
    return fetch(`http://127.0.0.1:${apiBasePort}/api/public/facebook/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': signature },
      body: payload,
    });
  }));
  if (concurrentWebhookResponses.some((response) => response.status !== 200)) {
    throw new Error('Concurrent Meta webhook delivery did not receive an acknowledgement');
  }
  const concurrentWebhookEvents = await pool.query(
    "SELECT status FROM chefox.facebook_message_events WHERE message_id=ANY($1::text[]) ORDER BY status",
    [concurrentWebhookIds],
  );
  if (concurrentWebhookEvents.rows.filter((row) => row.status === 'forwarded').length !== 1 ||
      concurrentWebhookEvents.rows.filter((row) => row.status === 'pending').length !== 1 ||
      fakeN8nRequests !== 2) {
    throw new Error('Concurrent Meta deliveries exceeded the monthly AI quota: ' + JSON.stringify(concurrentWebhookEvents.rows));
  }
  await pool.query("UPDATE chefox.plans SET monthly_ai_messages=1000 WHERE slug='starter'");

  const adminSignup = await createVerifiedAccount({
      fullName: 'CI Admin',
      username: `admin_${unique}`,
      email: `admin-${unique}@example.test`,
      password: 'ci-test-password-123',
  });
  if (adminSignup.response.status !== 201) throw new Error('CI admin signup failed');
  await pool.query("UPDATE chefox.users SET role='admin' WHERE id=$1", [adminSignup.data.user.id]);
  const adminCookie = adminSignup.response.headers.get('set-cookie')?.split(';', 1)[0];
  const supportRequest = await apiRequest('/api/support', {
    method: 'POST',
    body: { name: 'CI Customer', email: 'support-ci@example.test', category: 'account_deletion', subject: 'Please delete my test account', message: 'This is a CI test account deletion request.' },
  });
  if (supportRequest.response.status !== 201) throw new Error('Public support request could not be saved');
  const supportList = await apiRequest('/api/admin/support', { cookie: adminCookie });
  if (supportList.response.status !== 200 || !supportList.data.requests.some((item) => item.id === supportRequest.data.request.id)) throw new Error('Admin could not view the support request');
  const supportResolved = await apiRequest('/api/admin/support/' + encodeURIComponent(supportRequest.data.request.id), {
    method: 'PATCH',
    cookie: adminCookie,
    body: { status: 'resolved' },
  });
  if (supportResolved.response.status !== 200 || supportResolved.data.request.status !== 'resolved') throw new Error('Admin could not resolve the support request');

  const growthPlan = await pool.query("SELECT id FROM chefox.plans WHERE slug='growth' LIMIT 1");
  const pendingRenewal = await pool.query(
    "INSERT INTO chefox.subscriptions(user_id,plan_id,billing_cycle,amount_bdt,payment_method,sender_number,transaction_id,status) VALUES($1,$2,'yearly',9590,'bkash','01712345678',$3,'pending_review') RETURNING id",
    [signup.data.user.id,growthPlan.rows[0].id,'CI-RENEW-'+unique],
  );
  const approval = await apiRequest('/api/admin/subscriptions/' + pendingRenewal.rows[0].id, {
    method: 'PATCH',
    cookie: adminCookie,
    body: { status: 'active', adminNote: 'CI approved' },
  });
  if (approval.response.status !== 200) throw new Error('Admin subscription approval failed: ' + JSON.stringify(approval.data));
  const periods = await pool.query(
    "SELECT status,current_period_start,current_period_end,approved_by FROM chefox.subscriptions WHERE user_id=$1 AND status IN ('active','expired') ORDER BY created_at",
    [signup.data.user.id],
  );
  if (periods.rows[0].status !== 'expired' || periods.rows[1].status !== 'active' || !periods.rows[1].current_period_end || periods.rows[1].approved_by !== adminSignup.data.user.id) {
    throw new Error('Subscription renewal did not expire the old package and activate the new billing period: ' + JSON.stringify(periods.rows));
  }

  const extraPage = await pool.query(
    "INSERT INTO chefox.facebook_pages(user_id,page_id,page_name,status,webhook_subscribed) VALUES($1,'987654321098765','Extra CI Page','connected',true) RETURNING id",
    [signup.data.user.id],
  );
  const pendingDowngrade = await pool.query(
    "INSERT INTO chefox.subscriptions(user_id,plan_id,billing_cycle,amount_bdt,payment_method,sender_number,transaction_id,status) VALUES($1,$2,'monthly',499,'bkash','01712345678',$3,'pending_review') RETURNING id",
    [signup.data.user.id,starterPlan.rows[0].id,'CI-DOWNGRADE-'+unique],
  );
  const blockedDowngrade = await apiRequest('/api/admin/subscriptions/' + pendingDowngrade.rows[0].id, {
    method: 'PATCH',
    cookie: adminCookie,
    body: { status: 'active', adminNote: 'CI downgrade limit check' },
  });
  if (blockedDowngrade.response.status !== 409) throw new Error('Admin approved a package downgrade while connected Pages exceeded the new plan limit');
  await pool.query("DELETE FROM chefox.facebook_pages WHERE id=$1", [extraPage.rows[0].id]);

  const savedContext = await apiRequest('/internal/tenant/conversation/save', {
    method: 'POST',
    internalKey,
    body: { userId: signup.data.user.id, pageRecordId, senderId: '1234567890', context: { selectedProduct: product.data.product.id, quantity: 1 } },
  });
  if (savedContext.response.status !== 200) throw new Error('Messenger conversation context could not be saved');
  const loadedContext = await apiRequest('/internal/tenant/conversation/get', {
    method: 'POST',
    internalKey,
    body: { userId: signup.data.user.id, pageRecordId, senderId: '1234567890' },
  });
  if (loadedContext.data.context?.selectedProduct !== product.data.product.id) throw new Error('Messenger conversation context was not isolated and persisted');

  const messengerOrderPayload = {
    userId: signup.data.user.id,
    pageRecordId,
    senderId: '1234567890',
    sourceMessageId: 'ci-messenger-order-'+unique,
    confirmationMessage: 'Yes, please confirm this order.',
    customerName: 'Messenger Buyer',
    customerPhone: '01712345678',
    deliveryAddress: '2 Messenger Road, Dhaka',
    // Untrusted AI output must not override the merchant's saved delivery fee.
    deliveryFee: 99999,
    items: [{ productId: product.data.product.id, quantity: 1 }],
  };
  const pendingOrderContext = {
    customerName: messengerOrderPayload.customerName,
    customerPhone: messengerOrderPayload.customerPhone,
    deliveryAddress: messengerOrderPayload.deliveryAddress,
    items: [{ ...messengerOrderPayload.items[0], unitPrice: Number(product.data.product.price) }],
    subtotal: 100,
    deliveryFee: 45,
    total: 145,
  };
  const savePendingOrderContext = (pendingOrder) => apiRequest('/internal/tenant/conversation/save', {
    method: 'POST',
    internalKey,
    body: {
      userId: signup.data.user.id,
      pageRecordId,
      senderId: messengerOrderPayload.senderId,
      context: { pendingOrder },
    },
  });
  const savedPendingOrder = await savePendingOrderContext(pendingOrderContext);
  if (savedPendingOrder.response.status !== 200) throw new Error('Pending Messenger order details could not be saved');
  const stockBeforeUnconfirmed = await pool.query("SELECT stock FROM chefox.products WHERE id=$1", [product.data.product.id]);
  const unconfirmedAttempt = await apiRequest('/internal/tenant/orders', {
    method: 'POST',
    internalKey,
    body: { ...messengerOrderPayload, sourceMessageId: 'ci-unconfirmed-'+unique, confirmationMessage: 'What is the delivery fee?' },
  });
  const stockAfterUnconfirmed = await pool.query("SELECT stock FROM chefox.products WHERE id=$1", [product.data.product.id]);
  if (unconfirmedAttempt.response.status !== 409 || stockAfterUnconfirmed.rows[0].stock !== stockBeforeUnconfirmed.rows[0].stock) {
    throw new Error('Messenger order was created or inventory changed without explicit customer confirmation');
  }
  await savePendingOrderContext({ ...pendingOrderContext, subtotal: 999 });
  const staleQuoteAttempt = await apiRequest('/internal/tenant/orders', {
    method: 'POST',
    internalKey,
    body: { ...messengerOrderPayload, sourceMessageId: 'ci-stale-quote-'+unique },
  });
  const stockAfterStaleQuote = await pool.query("SELECT stock FROM chefox.products WHERE id=$1", [product.data.product.id]);
  if (staleQuoteAttempt.response.status !== 409 || stockAfterStaleQuote.rows[0].stock !== stockBeforeUnconfirmed.rows[0].stock) {
    throw new Error('Messenger order accepted a stale or incorrect quoted total');
  }
  await savePendingOrderContext(pendingOrderContext);
  // Simulate Meta/n8n retry overlap: both requests arrive before either
  // transaction has finished creating the order.
  const concurrentAttempts = await Promise.all([
    apiRequest('/internal/tenant/orders', { method: 'POST', internalKey, body: messengerOrderPayload }),
    apiRequest('/internal/tenant/orders', { method: 'POST', internalKey, body: messengerOrderPayload }),
  ]);
  const internalOrder = concurrentAttempts.find((attempt) => attempt.response.status === 201);
  const duplicateInternalOrder = concurrentAttempts.find((attempt) => attempt.response.status === 200 && attempt.data.duplicate === true);
  if (!internalOrder || internalOrder.data.order.channel !== 'messenger') {
    throw new Error('Concurrent Messenger order creation failed: ' + JSON.stringify(concurrentAttempts.map((attempt) => ({ status: attempt.response.status, data: attempt.data }))));
  }
  if (Number(internalOrder.data.order.delivery_fee) !== 45 || Number(internalOrder.data.order.total) !== 145) {
    throw new Error('Messenger order did not use the merchant delivery fee instead of the AI-supplied fee');
  }
  if (!duplicateInternalOrder || duplicateInternalOrder.data.order.id !== internalOrder.data.order.id) {
    throw new Error('Concurrent duplicate Messenger delivery did not return the existing order: ' + JSON.stringify(concurrentAttempts.map((attempt) => ({ status: attempt.response.status, data: attempt.data }))));
  }
  const clearedPendingOrder = await apiRequest('/internal/tenant/conversation/get', {
    method: 'POST',
    internalKey,
    body: { userId: signup.data.user.id, pageRecordId, senderId: messengerOrderPayload.senderId },
  });
  if (clearedPendingOrder.response.status !== 200 || clearedPendingOrder.data.context?.pendingOrder) {
    throw new Error('Successful Messenger order did not clear the confirmed pending order context');
  }
  const stockAfterDuplicate = await pool.query("SELECT stock FROM chefox.products WHERE id=$1", [product.data.product.id]);
  if (stockAfterDuplicate.rows[0].stock !== 2) throw new Error('Duplicate Messenger delivery reserved inventory twice');
  const clearedContext = await apiRequest('/internal/tenant/conversation/get', {
    method: 'POST',
    internalKey,
    body: { userId: signup.data.user.id, pageRecordId, senderId: '1234567890' },
  });
  if (Object.keys(clearedContext.data.context || {}).length !== 0) throw new Error('Successful order did not clear Messenger conversation context');

  const crossTenantContext = await apiRequest('/internal/tenant/conversation/save', {
    method: 'POST',
    internalKey,
    body: { userId: secondSignup.data.user.id, pageRecordId, senderId: '1234567890', context: { hijack: true } },
  });
  if (crossTenantContext.response.status !== 404) throw new Error('Cross-customer Messenger context write was not blocked');

  const disconnected = await apiRequest('/api/facebook/pages/' + encodeURIComponent(pageRecordId), {
    method: 'DELETE',
    cookie,
  });
  if (disconnected.response.status !== 200) throw new Error('Customer could not disconnect their Facebook Page');
  const removedPage = await pool.query("SELECT id FROM chefox.facebook_pages WHERE id=$1", [pageRecordId]);
  if (removedPage.rows.length !== 0) throw new Error('Disconnected Page record was not deleted');
  const retainedUsage = await pool.query("SELECT message_id FROM chefox.ai_usage_events WHERE user_id=$1 AND message_id=$2", [signup.data.user.id,'ci-prior-forwarded-'+unique]);
  if (retainedUsage.rows.length !== 1) throw new Error('Page disconnect incorrectly reset the monthly AI usage ledger');

  const unauthorizedInternal = await apiRequest('/internal/tenant/products', {
    method: 'POST',
    internalKey: 'incorrect-internal-key',
    body: { userId: signup.data.user.id },
  });
  if (unauthorizedInternal.response.status !== 401) throw new Error('Internal API accepted an invalid secret');

  const orders = await apiRequest('/api/orders', { cookie });
  if (orders.data.orders?.length !== 2) throw new Error('Customer order history was not persisted');
  const savedOrder = orders.data.orders.find((item) => item.id === order.data.order.id);
  if (Number(savedOrder?.items?.[0]?.unitCost) !== 60) throw new Error('Order did not preserve the product cost snapshot');

  const recoverySignup = await createVerifiedAccount({
      fullName: 'CI Recovery Customer',
      username: `recover_${unique}`,
      email: `recover-${unique}@example.test`,
      password: 'ci-old-password-123',
  });
  if (recoverySignup.response.status !== 201) throw new Error('Password recovery test signup failed');
  const oldRecoveryCookie = recoverySignup.response.headers.get('set-cookie')?.split(';', 1)[0];
  const forgot = await apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: { email: `recover-${unique}@example.test` },
  });
  if (forgot.response.status !== 200 || sentEmails.length !== 1) throw new Error('Password reset email was not sent');
  const resetLink = sentEmails.pop()?.html?.match(/href="([^"]+)"/)?.[1];
  if (!resetLink) throw new Error('Password reset email did not contain a reset link');
  const resetToken = new URL(resetLink).searchParams.get('token');
  if (!resetToken) throw new Error('Password reset token was missing from the email link');
  const unknownForgot = await apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: { email: 'not-registered@example.test' },
  });
  if (unknownForgot.response.status !== forgot.response.status || sentEmails.length !== 0) {
    throw new Error('Password recovery reveals whether an email address is registered');
  }
  const reset = await apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, password: 'ci-new-password-456' },
  });
  if (reset.response.status !== 200) throw new Error('Password reset failed: ' + JSON.stringify(reset.data));
  const reusedReset = await apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, password: 'ci-reused-password-789' },
  });
  if (reusedReset.response.status !== 400) throw new Error('Password reset token was reusable');
  const revokedSession = await apiRequest('/api/auth/me', { cookie: oldRecoveryCookie });
  if (revokedSession.response.status !== 401) throw new Error('Password reset did not revoke existing sessions');
  const newLogin = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { identifier: `recover-${unique}@example.test`, password: 'ci-new-password-456' },
  });
  if (newLogin.response.status !== 200) throw new Error('New password could not be used to log in');
  const newCookie = newLogin.response.headers.get('set-cookie')?.split(';', 1)[0];
  const logout = await apiRequest('/api/auth/logout', { method: 'POST', cookie: newCookie });
  if (logout.response.status !== 200) throw new Error('Secure logout failed');
  const revokedByLogout = await apiRequest('/api/auth/me', { cookie: newCookie });
  if (revokedByLogout.response.status !== 401) throw new Error('Logout did not revoke the session');
  const deletionSignup = await seedVerifiedCustomer('delete-account');
  const deletionCookie = deletionSignup.cookie;
  const ledgerPlan = await pool.query("SELECT id FROM chefox.plans WHERE slug='starter' LIMIT 1");
  await pool.query("INSERT INTO chefox.subscriptions(user_id,plan_id,billing_cycle,amount_bdt,payment_method,sender_number,transaction_id,status) VALUES($1,$2,'monthly',499,'bkash','01712345678',$3,'pending_review')",[deletionSignup.user.id,ledgerPlan.rows[0].id,'CI-DELETE-'+unique]);
  const wrongDelete = await apiRequest('/api/auth/delete-account',{method:'POST',cookie:deletionCookie,body:{password:'incorrect-password'}});
  if (wrongDelete.response.status !== 401) throw new Error('Account deletion accepted an incorrect password');
  const deleteAccount = await apiRequest('/api/auth/delete-account',{method:'POST',cookie:deletionCookie,body:{password:deletionSignup.password}});
  if (deleteAccount.response.status !== 200) throw new Error('Confirmed customer account deletion failed: '+JSON.stringify(deleteAccount.data));
  const deletedAccount = await pool.query('SELECT id FROM chefox.users WHERE email=$1',[deletionSignup.user.email]);
  if (deletedAccount.rows.length !== 0) throw new Error('Customer account record remained after confirmed deletion');
  const retainedLedger = await pool.query("SELECT user_id,sender_number,transaction_id FROM chefox.subscriptions WHERE transaction_id='deleted-'||id::text AND sender_number='[deleted]'");
  if (retainedLedger.rows.length !== 1 || retainedLedger.rows[0].user_id !== null) throw new Error('Account deletion did not preserve an anonymized payment ledger entry');
}

async function stopApi(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  await new Promise((resolve, reject) => {
    child.once('exit', resolve);
    child.once('error', reject);
    child.kill('SIGTERM');
  });
  children.delete(child);
}

await new Promise((resolve) => fakeN8n.listen(9999, '127.0.0.1', resolve));
await new Promise((resolve) => fakeResend.listen(9998, '127.0.0.1', resolve));

try {
  // Start two API instances together to exercise the PostgreSQL advisory lock.
  // Keep integration tests deterministic and isolated from the operator's real payment/email credentials.
  const ciPaymentAndEmail = {
    PAYMENT_BKASH_NUMBER: '01700000000',
    PAYMENT_BKASH_MODE: 'send_money',
    PAYMENT_NAGAD_NUMBER: '01800000000',
    RESEND_API_KEY: 'ci-only-resend-key',
    EMAIL_FROM: 'Chefox CI <ci@example.test>',
    RESEND_API_BASE_URL: 'http://127.0.0.1:9998',
  };
  const first = startApi(apiBasePort, ciPaymentAndEmail);
  const second = startApi(apiSecondPort, ciPaymentAndEmail);
  await Promise.all([
    waitForHealth(first, apiBasePort, 'first'),
    waitForHealth(second, apiSecondPort, 'second'),
  ]);
  await verifySchema('concurrent startup');
  await Promise.all([stopApi(first), stopApi(second)]);

  // Restart after the first migration has been recorded; it must not reapply it.
  const restarted = startApi(apiBasePort, ciPaymentAndEmail);
  await waitForHealth(restarted, apiBasePort, 'restarted');
  await verifySchema('restart');
  const unconfiguredPaymentApi = startApi(apiSecondPort, { PAYMENT_NAGAD_NUMBER: '', RESEND_API_KEY: null, EMAIL_FROM: null });
  await waitForHealth(unconfiguredPaymentApi, apiSecondPort, 'unconfigured-payment-and-email');
  await verifySignupRequiresEmailDelivery();
  await verifySignupRollsBackOnEmailFailure();
  await verifyCustomerWorkflows();
  await verifyMetaWebhook();
  await verifyMetaDataDeletion();
  await stopApi(unconfiguredPaymentApi);
  await stopApi(restarted);
  console.log('PostgreSQL migration concurrency and restart tests passed');
} finally {
  await Promise.all([new Promise((resolve) => fakeN8n.close(resolve)),new Promise((resolve) => fakeResend.close(resolve))]);
  await Promise.all([...children].map((child) => stopApi(child)));
  await pool.end();
}
