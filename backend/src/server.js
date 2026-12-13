import express from "express";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import pg from "pg";
import {
  randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual, createHash,
  createHmac, createCipheriv, createDecipheriv,
} from "node:crypto";
import { promisify } from "node:util";
import { normalizePhone } from "./phone.js";

const app = express();
const port = Number(process.env.PORT || 3001);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const scrypt = promisify(scryptCallback);
const jwtSecret = process.env.JWT_SECRET;
const allowedOrigins = (process.env.CORS_ORIGINS || "").split(",").map((v) => v.trim()).filter(Boolean);
const sessionCookieName = "chefox_session";
const cookieSecure = process.env.COOKIE_SECURE !== "false";
const facebookGraphVersion = process.env.FACEBOOK_GRAPH_VERSION || "v27.0";
const facebookAppId = process.env.FACEBOOK_APP_ID || "";
const facebookAppSecret = process.env.FACEBOOK_APP_SECRET || "";
const facebookRedirectUri = process.env.FACEBOOK_REDIRECT_URI || "";
const facebookVerifyToken = process.env.FACEBOOK_VERIFY_TOKEN || "";
const n8nTenantWebhookUrl = process.env.N8N_TENANT_WEBHOOK_URL || "";
const n8nTenantWebhookSecret = process.env.N8N_TENANT_WEBHOOK_SECRET || "";
const resendApiKey = process.env.RESEND_API_KEY || "";
const emailFrom = process.env.EMAIL_FROM || "";
const resendApiBaseUrl = (process.env.RESEND_API_BASE_URL || "https://api.resend.com").replace(/\/$/, "");
const paymentNumbers = {
  bkash: String(process.env.PAYMENT_BKASH_NUMBER || "").trim(),
  nagad: String(process.env.PAYMENT_NAGAD_NUMBER || "").trim(),
};
const paymentModes = {
  bkash: process.env.PAYMENT_BKASH_MODE === "send_money" ? "send_money" : "merchant",
  nagad: "merchant",
};
const frontendUrl = (process.env.FRONTEND_URL || "https://chefoxai.com").replace(/\/$/, "");
const termsVersion = process.env.TERMS_VERSION || "2026-12-12";

app.disable("x-powered-by");
// Nginx is the single trusted reverse proxy in front of this API.
app.set("trust proxy", 1);
app.use(express.json({ limit: "32kb", verify: (req, _res, buffer) => { if (req.originalUrl?.startsWith("/api/public/facebook/webhook")) req.rawBody = Buffer.from(buffer); } }));

// Small per-process throttles for public credential endpoints. For a multi-instance
// deployment, move these counters to a shared store (for example Redis).
const authAttempts = new Map();
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 10;
function authRateLimit(keyForRequest, maxAttempts = AUTH_MAX_ATTEMPTS) {
  return (req, res, next) => {
    const key = String((req.ip || "unknown") + ":" + (keyForRequest(req) || "unknown")).slice(0, 300);
    const now = Date.now();
    let entry = authAttempts.get(key);
    if (!entry || entry.resetAt <= now) {
      if (!entry && authAttempts.size >= 10000) {
        for (const [storedKey, storedEntry] of authAttempts) {
          if (storedEntry.resetAt <= now) authAttempts.delete(storedKey);
        }
        if (authAttempts.size >= 10000) authAttempts.delete(authAttempts.keys().next().value);
      }
      entry = { count: 0, resetAt: now + AUTH_WINDOW_MS };
      authAttempts.set(key, entry);
    }
    if (entry.count >= maxAttempts) {
      res.setHeader("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      return fail(res, 429, "Too many attempts. Please try again later.");
    }
    entry.count += 1;
    next();
  };
}
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !allowedOrigins.includes(origin)) return fail(res, 403, "Origin is not allowed");
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

function facebookTokenKey() {
  const value = process.env.FACEBOOK_TOKEN_ENCRYPTION_KEY || "";
  if (!/^[a-f0-9]{64}$/i.test(value)) throw new Error("FACEBOOK_TOKEN_ENCRYPTION_KEY must be 64 hexadecimal characters");
  return Buffer.from(value, "hex");
}
function encryptFacebookToken(token) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", facebookTokenKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return { ciphertext: ciphertext.toString("base64"), iv: iv.toString("base64"), authTag: cipher.getAuthTag().toString("base64") };
}
function decryptFacebookToken(record) {
  const decipher = createDecipheriv("aes-256-gcm", facebookTokenKey(), Buffer.from(record.access_token_iv, "base64"));
  decipher.setAuthTag(Buffer.from(record.access_token_auth_tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(record.access_token_ciphertext, "base64")), decipher.final()]).toString("utf8");
}
function facebookAppSecretProof(accessToken) {
  if (!facebookAppSecret || !accessToken) return null;
  return createHmac("sha256",facebookAppSecret).update(accessToken).digest("hex");
}
async function facebookGraphGet(path, params = {}) {
  const url = new URL("https://graph.facebook.com/" + facebookGraphVersion + "/" + path);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const proof = facebookAppSecretProof(params.access_token);
  if (proof) url.searchParams.set("appsecret_proof",proof);
  const response = await fetch(url);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) throw new Error("Meta Graph API request failed");
  return data;
}
async function subscribeFacebookPage(pageId, pageToken) {
  const url = new URL("https://graph.facebook.com/" + facebookGraphVersion + "/" + pageId + "/subscribed_apps");
  url.searchParams.set("subscribed_fields", "messages,messaging_postbacks");
  url.searchParams.set("access_token", pageToken);
  const proof = facebookAppSecretProof(pageToken);
  if (proof) url.searchParams.set("appsecret_proof",proof);
  const response = await fetch(url, { method: "POST" });
  const data = await response.json().catch(() => ({}));
  return response.ok && data.success === true;
}
function fail(res, status, message) { return res.status(status).json({ error: message }); }
function hashOpaqueToken(token) { return createHash("sha256").update(String(token)).digest("hex"); }
async function sendTransactionalEmail(to, subject, html) {
  if (!resendApiKey || !emailFrom) throw new Error("Transactional email is not configured");
  const response = await fetch(resendApiBaseUrl + "/emails", {
    method: "POST",
    headers: { "Authorization": "Bearer " + resendApiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ from: emailFrom, to: [to], subject, html }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Transactional email provider rejected the message");
  return response.json().catch(() => ({}));
}
function readCookie(req, name) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      try { return decodeURIComponent(part.slice(index + 1).trim()); } catch { return ""; }
    }
  }
  return "";
}
function setSessionCookie(res, token) {
  const attributes = [
    sessionCookieName + "=" + encodeURIComponent(token),
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Priority=High",
    "Max-Age=" + (7 * 24 * 60 * 60),
  ];
  if (cookieSecure) attributes.push("Secure");
  res.setHeader("Set-Cookie", attributes.join("; "));
  res.setHeader("Cache-Control", "no-store");
}
function clearSessionCookie(res) {
  const attributes = [sessionCookieName + "=", "Path=/", "HttpOnly", "SameSite=Lax", "Priority=High", "Max-Age=0"];
  if (cookieSecure) attributes.push("Secure");
  res.setHeader("Set-Cookie", attributes.join("; "));
  res.setHeader("Cache-Control", "no-store");
}
function signToken(user) {
  if (!jwtSecret || jwtSecret.length < 32) throw new Error("JWT_SECRET must contain at least 32 characters");
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub: user.id, email: user.email, role: user.role, sv: Number(user.session_version || 0), iat: now, exp: now + 60 * 60 * 24 * 7 })).toString("base64url");
  const input = header + "." + payload;
  return input + "." + createHmac("sha256", jwtSecret).update(input).digest("base64url");
}
function verifyToken(token) {
  if (!jwtSecret || jwtSecret.length < 32) throw new Error("JWT_SECRET is not configured");
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return null;
  const input = parts[0] + "." + parts[1];
  const expected = createHmac("sha256", jwtSecret).update(input).digest();
  let actual;
  try { actual = Buffer.from(parts[2], "base64url"); } catch { return null; }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (header.alg !== "HS256" || header.typ !== "JWT") return null;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.sub !== "string" || !payload.sub ||
        !Number.isInteger(payload.exp) || payload.exp <= now ||
        !Number.isInteger(payload.iat) || payload.iat > now + 60 ||
        (payload.sv !== undefined && (!Number.isInteger(payload.sv) || payload.sv < 0))) return null;
    return payload;
  } catch { return null; }
}
async function auth(req, res, next) {
  const token = readCookie(req, sessionCookieName);
  const payload = verifyToken(token);
  if (!payload) return fail(res, 401, "Please log in to continue");
  // Cookie-authenticated writes must originate from one of the explicitly
  // allowed frontend origins to prevent cross-site request forgery.
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      (!req.headers.origin || !allowedOrigins.includes(req.headers.origin))) {
    return fail(res, 403, "Request origin could not be verified");
  }
  try {
    const { rows } = await pool.query("SELECT session_version FROM chefox.users WHERE id=$1", [payload.sub]);
    if (!rows[0] || Number(rows[0].session_version || 0) !== Number(payload.sv || 0)) {
      clearSessionCookie(res);
      return fail(res, 401, "Your session has expired. Please log in again.");
    }
    req.user = payload;
    next();
  } catch (error) {
    console.error("Session validation failed:", error.message);
    fail(res, 503, "Could not verify your session");
  }
}
async function admin(req, res, next) {
  try {
    // Read the current role from PostgreSQL so a revoked admin cannot keep
    // using a previously issued seven-day token.
    const { rows } = await pool.query("SELECT role FROM chefox.users WHERE id=$1", [req.user.sub]);
    if (rows[0]?.role !== "admin") return fail(res, 403, "Admin access required");
    req.user.role = rows[0].role;
    next();
  } catch (error) {
    console.error("Admin authorization failed:", error.message);
    fail(res, 503, "Could not verify administrator access");
  }
}
async function passwordHash(password, salt = randomBytes(16).toString("hex")) {
  const key = await scrypt(password, salt, 64);
  return salt + ":" + Buffer.from(key).toString("hex");
}
async function passwordMatches(password, stored) {
  const [salt, hex] = String(stored).split(":");
  if (!salt || !hex) return false;
  const expected = Buffer.from(hex, "hex");
  const actual = Buffer.from(await scrypt(password, salt, expected.length));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// Atomically reserve one monthly AI message slot per tenant before dispatching
// to n8n. This prevents concurrent Meta webhook deliveries/retries from racing
// past the subscription quota.
async function reserveAiUsage(userId, messageId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [userId]);
    const { rows: existing } = await client.query(
      "SELECT message_id FROM chefox.ai_usage_events WHERE message_id=$1 AND user_id=$2",
      [messageId,userId],
    );
    if (existing[0]) {
      await client.query("COMMIT");
      return true;
    }
    const { rows: plans } = await client.query(
      "SELECT p.monthly_ai_messages FROM chefox.subscriptions s JOIN chefox.plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>now() ORDER BY s.created_at DESC LIMIT 1",
      [userId],
    );
    if (!plans[0]) {
      await client.query("ROLLBACK");
      return false;
    }
    const { rows: usage } = await client.query(
      "SELECT count(*)::int AS used FROM chefox.ai_usage_events WHERE user_id=$1 AND counted_at>=date_trunc('month',now())",
      [userId],
    );
    if (usage[0].used >= plans[0].monthly_ai_messages) {
      await client.query("ROLLBACK");
      return false;
    }
    await client.query(
      "INSERT INTO chefox.ai_usage_events(message_id,user_id) VALUES($1,$2) ON CONFLICT(message_id) DO NOTHING",
      [messageId,userId],
    );
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

app.get("/health", async (_req, res) => {
  try { await pool.query("SELECT 1"); res.json({ status: "ok", service: "chefox-api", database: "connected" }); }
  catch (error) { console.error("Database health check failed:", error.message); fail(res, 503, "Database unavailable"); }
});

app.get("/api/plans", async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT id,slug,name,description,monthly_price_bdt,yearly_price_bdt,features FROM chefox.plans WHERE active=true ORDER BY monthly_price_bdt");
    res.json({ plans: rows });
  } catch (error) { console.error(error); fail(res, 500, "Could not load packages"); }
});

app.post("/api/auth/signup",
  authRateLimit(() => "signup-ip", 30),
  authRateLimit((req) => "signup:" + String(req.body?.email || "").trim().toLowerCase(), 10),
  async (req, res) => {
  const fullName = String(req.body?.fullName || "").trim();
  const username = String(req.body?.username || "").trim().toLowerCase();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const termsAccepted = req.body?.termsAccepted === true;
  if (!termsAccepted) return fail(res, 400, "You must accept the Terms of Service and Privacy Policy");
  if (fullName.length < 2 || fullName.length > 80) return fail(res, 400, "Enter your full name");
  if (!/^[a-z0-9_]{3,24}$/.test(username)) return fail(res, 400, "Username must be 3–24 lowercase letters, numbers or underscores");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return fail(res, 400, "Enter a valid email address");
  if (password.length < 8 || password.length > 200) return fail(res, 400, "Password must be at least 8 characters");
  // Do not create an account that cannot receive its mandatory verification link.
  // Operators must configure a verified transactional-email sender before signup
  // becomes available; users should never be left with an unverified orphan account.
  if (!resendApiKey || !emailFrom) {
    return fail(res, 503, "New account registration is temporarily unavailable while email verification is being configured. Please try again later.");
  }
  try {
    const hash = await passwordHash(password);
    // Public signup must never grant administrator privileges based on an email address.
    const role = "user";
    const { rows } = await pool.query(
      "INSERT INTO chefox.users(full_name,username,email,password_hash,role,terms_accepted_at,terms_version) VALUES($1,$2,$3,$4,$5,now(),$6) RETURNING id,full_name,username,email,role,session_version,created_at",
      [fullName, username, email, hash, role, termsVersion],
    );
    const user = rows[0];
    const verificationToken = randomBytes(32).toString("base64url");
    await pool.query(
      "INSERT INTO chefox.email_verification_tokens(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '24 hours')",
      [hashOpaqueToken(verificationToken),user.id],
    );
    const verifyUrl = new URL("/verify-email", frontendUrl);
    verifyUrl.searchParams.set("token", verificationToken);
    try {
      await sendTransactionalEmail(
        user.email,
        "Verify your Chefox AI email",
        "<p>Hello " + String(user.full_name).replace(/[&<>\"]/g, "") + ",</p><p>Verify your email address to activate your Chefox AI account. This link expires in 24 hours and can only be used once.</p><p><a href=\"" + verifyUrl.toString() + "\">Verify email address</a></p><p>If you did not create this account, you can ignore this email.</p>",
      );
    } catch (emailError) {
      console.error("Signup verification email failed:", emailError.message);
      // Do not strand an unverified account when the provider rejects or
      // cannot confirm delivery. The customer can safely retry signup.
      await pool.query("DELETE FROM chefox.users WHERE id=$1 AND email_verified_at IS NULL", [user.id]);
      return fail(res, 503, "We could not send your verification email. Your account was not created; please try again shortly.");
    }
    res.status(201).json({
      verificationRequired: true,
      email: user.email,
      message: "Your account was created. Check your email to verify it before logging in.",
    });
  } catch (error) {
    if (error.code === "23505") return fail(res, 409, "That username or email is already registered");
    console.error(error); fail(res, 500, "Could not create your account");
  }
});

app.post("/api/auth/resend-verification",
  authRateLimit(() => "resend-verification-ip", 20),
  authRateLimit((req) => "resend-verification:" + String(req.body?.email || "").trim().toLowerCase(), 5),
  async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return fail(res, 400, "Enter a valid email address");
    if (!resendApiKey || !emailFrom) return fail(res, 503, "Email verification is not configured yet");
    try {
      const { rows } = await pool.query("SELECT id,full_name,email FROM chefox.users WHERE email=$1 AND email_verified_at IS NULL LIMIT 1", [email]);
      if (rows[0]) {
        const token = randomBytes(32).toString("base64url");
        await pool.query("DELETE FROM chefox.email_verification_tokens WHERE user_id=$1 AND consumed_at IS NULL", [rows[0].id]);
        await pool.query("INSERT INTO chefox.email_verification_tokens(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '24 hours')", [hashOpaqueToken(token),rows[0].id]);
        const verifyUrl = new URL("/verify-email", frontendUrl);
        verifyUrl.searchParams.set("token", token);
        await sendTransactionalEmail(
          rows[0].email,
          "Verify your Chefox AI email",
          "<p>Hello " + String(rows[0].full_name).replace(/[&<>"]/g, "") + ",</p><p>Verify your email address to activate your account. This link expires in 24 hours and can only be used once.</p><p><a href=\"" + verifyUrl.toString() + "\">Verify email address</a></p>",
        );
      }
      res.json({ success: true, message: "If the account needs verification, a new link has been sent." });
    } catch (error) {
      console.error("Email verification resend failed:", error.message);
      res.json({ success: true, message: "If the account needs verification, a new link has been sent." });
    }
  },
);

app.post("/api/auth/verify-email", authRateLimit(() => "verify-email-ip", 30), async (req, res) => {
  const token = String(req.body?.token || "");
  if (token.length < 32 || token.length > 200) return fail(res, 400, "This verification link is invalid or expired");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      "SELECT user_id FROM chefox.email_verification_tokens WHERE token_hash=$1 AND consumed_at IS NULL AND expires_at>now() FOR UPDATE",
      [hashOpaqueToken(token)],
    );
    if (!rows[0]) {
      await client.query("ROLLBACK");
      return fail(res, 400, "This verification link is invalid or expired");
    }
    await client.query("UPDATE chefox.users SET email_verified_at=COALESCE(email_verified_at,now()) WHERE id=$1", [rows[0].user_id]);
    await client.query("UPDATE chefox.email_verification_tokens SET consumed_at=now() WHERE token_hash=$1", [hashOpaqueToken(token)]);
    await client.query("DELETE FROM chefox.email_verification_tokens WHERE user_id=$1 AND token_hash<>$2", [rows[0].user_id,hashOpaqueToken(token)]);
    await client.query("COMMIT");
    res.json({ success: true, message: "Your email is verified. You can now log in." });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Email verification failed:", error.message);
    fail(res, 500, "Could not verify your email");
  } finally {
    client.release();
  }
});

app.post("/api/auth/login",
  authRateLimit(() => "login-ip", 60),
  authRateLimit((req) => "login:" + String(req.body?.identifier || "").trim().toLowerCase(), 10),
  async (req, res) => {
  const identifier = String(req.body?.identifier || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!identifier || !password) return fail(res, 400, "Enter your username/email and password");
  try {
    const { rows } = await pool.query(
      "SELECT id,full_name,username,email,role,password_hash,session_version,email_verified_at,created_at FROM chefox.users WHERE email=$1 OR username=$1 LIMIT 1",
      [identifier],
    );
    const user = rows[0];
    if (!user || !(await passwordMatches(password, user.password_hash))) return fail(res, 401, "Invalid username/email or password");
    if (!user.email_verified_at) return fail(res, 403, "Verify your email before logging in. Use the resend verification option if needed.");
    delete user.password_hash;
    delete user.email_verified_at;
    setSessionCookie(res, signToken(user));
    delete user.session_version;
    res.json({ user });
  } catch (error) { console.error(error); fail(res, 500, "Could not log in"); }
});

app.post("/api/auth/logout", auth, async (req, res) => {
  try {
    await pool.query("UPDATE chefox.users SET session_version=session_version+1 WHERE id=$1", [req.user.sub]);
    clearSessionCookie(res);
    res.json({ success: true });
  } catch (error) {
    console.error("Logout session revocation failed:", error.message);
    fail(res, 500, "Could not securely end your session");
  }
});

// Customer-initiated account deletion. Password confirmation is required; connected Page subscriptions
// are revoked before the tenant record is deleted. Existing GITOS automation is not touched.
app.post("/api/auth/delete-account", auth, authRateLimit(() => "delete-account", 3), async (req, res) => {
  const password = String(req.body?.password || "");
  if (password.length < 8 || password.length > 200) return fail(res, 400, "Enter your current password to confirm account deletion");
  const client = await pool.connect();
  try {
    const { rows: users } = await client.query("SELECT id,password_hash FROM chefox.users WHERE id=$1", [req.user.sub]);
    if (!users[0] || !(await passwordMatches(password,users[0].password_hash))) return fail(res, 401, "Password confirmation failed");
    const { rows: pages } = await client.query(
      "SELECT p.page_id,s.access_token_ciphertext,s.access_token_iv,s.access_token_auth_tag FROM chefox.facebook_pages p LEFT JOIN chefox.facebook_page_secrets s ON s.page_id=p.id WHERE p.user_id=$1",
      [req.user.sub],
    );
    for (const page of pages) {
      if (!page.access_token_ciphertext) continue;
      const accessToken = decryptFacebookToken(page);
      const url = new URL("https://graph.facebook.com/" + facebookGraphVersion + "/" + page.page_id + "/subscribed_apps");
      url.searchParams.set("access_token",accessToken);
      const proof = facebookAppSecretProof(accessToken);
      if (proof) url.searchParams.set("appsecret_proof",proof);
      const response = await fetch(url,{method:"DELETE",signal:AbortSignal.timeout(8000)});
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.error) return fail(res,502,"Could not revoke a connected Facebook Page. Account data was not deleted; disconnect the Page or retry.");
    }
    await client.query("BEGIN");
    await client.query("UPDATE chefox.support_requests SET user_id=NULL,name='Deleted account',email='deleted-'||id||'@privacy.invalid',message='[Account deleted]',admin_note=COALESCE(admin_note,'') WHERE user_id=$1",[req.user.sub]);
    await client.query("UPDATE chefox.subscriptions SET user_id=NULL,sender_number='[deleted]',transaction_id='deleted-'||id::text WHERE user_id=$1",[req.user.sub]);
    await client.query("DELETE FROM chefox.users WHERE id=$1",[req.user.sub]);
    await client.query("COMMIT");
    clearSessionCookie(res);
    res.json({success:true,message:"Your Chefox account and associated tenant data have been deleted."});
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Customer account deletion failed:",error.message);
    fail(res,500,"Could not delete your account. No completion was reported.");
  } finally {
    client.release();
  }
});

app.post("/api/auth/forgot-password",
  authRateLimit(() => "forgot-password-ip", 20),
  authRateLimit((req) => "forgot-password:" + String(req.body?.email || "").trim().toLowerCase(), 5),
  async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return fail(res, 400, "Enter a valid email address");
    if (!resendApiKey || !emailFrom) return fail(res, 503, "Password recovery email is not configured yet");
    try {
      const { rows } = await pool.query("SELECT id,full_name,email FROM chefox.users WHERE email=$1 AND email_verified_at IS NOT NULL LIMIT 1", [email]);
      if (rows[0]) {
        const token = randomBytes(32).toString("base64url");
        await pool.query("DELETE FROM chefox.password_reset_tokens WHERE user_id=$1 AND consumed_at IS NULL", [rows[0].id]);
        await pool.query(
          "INSERT INTO chefox.password_reset_tokens(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 minutes')",
          [hashOpaqueToken(token),rows[0].id],
        );
        const resetUrl = new URL("/reset-password", frontendUrl);
        resetUrl.searchParams.set("token", token);
        await sendTransactionalEmail(
          rows[0].email,
          "Reset your Chefox AI password",
          "<p>Hello " + String(rows[0].full_name).replace(/[&<>"]/g, "") + ",</p><p>Use the secure link below to choose a new password. This link expires in 30 minutes and can only be used once.</p><p><a href=\"" + resetUrl.toString() + "\">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>",
        );
      }
      res.json({ success: true, message: "If an account exists for that email, a password reset link has been sent." });
    } catch (error) {
      // Keep the same public response for known and unknown addresses even if
      // the email provider is temporarily unavailable.
      console.error("Password reset email request failed:", error.message);
      res.json({ success: true, message: "If an account exists for that email, a password reset link has been sent." });
    }
  },
);

app.post("/api/auth/reset-password", authRateLimit(() => "reset-password-ip", 20), async (req, res) => {
  const token = String(req.body?.token || "");
  const password = String(req.body?.password || "");
  if (token.length < 32 || token.length > 200) return fail(res, 400, "This password reset link is invalid or expired");
  if (password.length < 8 || password.length > 200) return fail(res, 400, "Password must be 8–200 characters");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      "SELECT user_id FROM chefox.password_reset_tokens WHERE token_hash=$1 AND consumed_at IS NULL AND expires_at>now() FOR UPDATE",
      [hashOpaqueToken(token)],
    );
    if (!rows[0]) {
      await client.query("ROLLBACK");
      return fail(res, 400, "This password reset link is invalid or expired");
    }
    const newHash = await passwordHash(password);
    await client.query(
      "UPDATE chefox.users SET password_hash=$1,session_version=session_version+1 WHERE id=$2",
      [newHash,rows[0].user_id],
    );
    await client.query("UPDATE chefox.password_reset_tokens SET consumed_at=now() WHERE token_hash=$1", [hashOpaqueToken(token)]);
    await client.query("DELETE FROM chefox.password_reset_tokens WHERE user_id=$1 AND token_hash<>$2", [rows[0].user_id,hashOpaqueToken(token)]);
    await client.query("COMMIT");
    res.json({ success: true, message: "Your password has been reset. Please log in with your new password." });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Password reset failed:", error.message);
    fail(res, 500, "Could not reset your password");
  } finally {
    client.release();
  }
});


app.get("/api/auth/me", auth, async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT id,full_name,username,email,role,created_at FROM chefox.users WHERE id=$1", [req.user.sub]);
    if (!rows[0]) return fail(res, 401, "Account not found");
    res.json({ user: rows[0] });
  } catch (error) { console.error(error); fail(res, 500, "Could not load account"); }
});

app.get("/api/account/overview", auth, async (req, res) => {
  try {
    const userId = req.user.sub;
    const [profile, subscriptions, pages, plans, usage] = await Promise.all([
      pool.query("SELECT id,full_name,username,email,created_at FROM chefox.users WHERE id=$1", [userId]),
      pool.query("SELECT s.id,s.billing_cycle,s.amount_bdt,s.payment_method,s.sender_number,s.transaction_id,CASE WHEN s.status='active' AND s.current_period_end<=now() THEN 'expired' ELSE s.status END AS status,s.admin_note,s.created_at,s.current_period_start,s.current_period_end,json_build_object('name',p.name,'slug',p.slug) AS plans FROM chefox.subscriptions s JOIN chefox.plans p ON p.id=s.plan_id WHERE s.user_id=$1 ORDER BY s.created_at DESC LIMIT 30", [userId]),
      pool.query("SELECT id,page_id,page_name,page_url,status,webhook_subscribed,connected_at FROM chefox.facebook_pages WHERE user_id=$1 ORDER BY connected_at DESC LIMIT 30", [userId]),
      pool.query("SELECT id,slug,name,monthly_price_bdt,yearly_price_bdt,max_pages,max_products,monthly_ai_messages FROM chefox.plans WHERE active=true ORDER BY monthly_price_bdt"),
      pool.query("SELECT (SELECT count(*)::int FROM chefox.products WHERE user_id=$1 AND active=true) AS products,(SELECT count(*)::int FROM chefox.facebook_pages WHERE user_id=$1) AS pages,(SELECT count(*)::int FROM chefox.ai_usage_events WHERE user_id=$1 AND counted_at>=date_trunc('month',now())) AS monthly_ai_messages", [userId]),
    ]);
    res.json({ profile: profile.rows[0], subscriptions: subscriptions.rows, pages: pages.rows, plans: plans.rows, usage: usage.rows[0], paymentNumbers, paymentModes, isAdmin: req.user.role === "admin" });
  } catch (error) { console.error(error); fail(res, 500, "Could not load account overview"); }
});

app.post("/api/subscriptions", auth, async (req, res) => {
  const { planId, billingCycle, paymentMethod, senderNumber, transactionId } = req.body || {};
  if (!/^[0-9a-f-]{36}$/i.test(String(planId || ""))) return fail(res, 400, "Choose a valid package");
  if (!["monthly","yearly"].includes(billingCycle)) return fail(res, 400, "Choose a billing cycle");
  if (!["bkash","nagad"].includes(paymentMethod)) return fail(res, 400, "Choose bKash or Nagad");
  if (!paymentNumbers[paymentMethod]) return fail(res, 503, `${paymentMethod === "bkash" ? "bKash" : "Nagad"} payments are not configured yet. Please contact Chefox AI support.`);
  if (!/^01[3-9][0-9]{8}$/.test(String(senderNumber || ""))) return fail(res, 400, "Enter a valid Bangladesh mobile number");
  const tx = String(transactionId || "").trim().toUpperCase();
  if (tx.length < 4 || tx.length > 40) return fail(res, 400, "Enter a valid transaction ID");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: plans } = await client.query("SELECT monthly_price_bdt,yearly_price_bdt FROM chefox.plans WHERE id=$1 AND active=true", [planId]);
    if (!plans[0]) { await client.query("ROLLBACK"); return fail(res, 404, "Package is not available"); }
    const amount = billingCycle === "yearly" ? plans[0].yearly_price_bdt : plans[0].monthly_price_bdt;
    const { rows } = await client.query(
      "INSERT INTO chefox.subscriptions(user_id,plan_id,billing_cycle,amount_bdt,payment_method,sender_number,transaction_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,status,amount_bdt",
      [req.user.sub,planId,billingCycle,amount,paymentMethod,String(senderNumber).trim(),tx],
    );
    await client.query("COMMIT");
    res.status(201).json({ success: true, subscription: rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") return fail(res, 409, "This transaction ID has already been submitted");
    console.error(error); fail(res, 500, "Could not submit payment");
  } finally { client.release(); }
});

app.get("/api/store/settings", auth, async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT delivery_fee_bdt,free_delivery_threshold_bdt FROM chefox.store_settings WHERE user_id=$1", [req.user.sub]);
    res.json({ settings: rows[0] || { delivery_fee_bdt: 0, free_delivery_threshold_bdt: null } });
  } catch (error) {
    console.error("Store settings lookup failed:", error.message);
    fail(res, 500, "Could not load store settings");
  }
});

app.patch("/api/store/settings", auth, authRateLimit(() => "store-settings", 20), async (req, res) => {
  const deliveryFee = Number(req.body?.deliveryFee);
  const thresholdInput = req.body?.freeDeliveryThreshold;
  const freeDeliveryThreshold = thresholdInput === null || thresholdInput === "" || thresholdInput === undefined ? null : Number(thresholdInput);
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0 || deliveryFee > 100000) return fail(res, 400, "Enter a valid delivery fee");
  if (freeDeliveryThreshold !== null && (!Number.isFinite(freeDeliveryThreshold) || freeDeliveryThreshold <= 0 || freeDeliveryThreshold > 10000000)) return fail(res, 400, "Enter a valid free delivery threshold");
  try {
    const { rows: active } = await pool.query("SELECT id FROM chefox.subscriptions WHERE user_id=$1 AND status='active' AND current_period_end>now() LIMIT 1", [req.user.sub]);
    if (!active[0]) return fail(res, 403, "An active subscription is required to change store settings");
    const { rows } = await pool.query(
      "INSERT INTO chefox.store_settings(user_id,delivery_fee_bdt,free_delivery_threshold_bdt) VALUES($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET delivery_fee_bdt=EXCLUDED.delivery_fee_bdt,free_delivery_threshold_bdt=EXCLUDED.free_delivery_threshold_bdt,updated_at=now() RETURNING delivery_fee_bdt,free_delivery_threshold_bdt",
      [req.user.sub,deliveryFee,freeDeliveryThreshold],
    );
    res.json({ settings: rows[0] });
  } catch (error) {
    console.error("Store settings update failed:", error.message);
    fail(res, 500, "Could not update store settings");
  }
});

app.get("/api/inbox/events", auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT e.message_id,e.sender_id,e.message_text,e.status,e.received_at,e.processed_at,p.page_name,p.page_id FROM chefox.facebook_message_events e JOIN chefox.facebook_pages p ON p.id=e.page_record_id WHERE p.user_id=$1 ORDER BY e.received_at DESC LIMIT 200",
      [req.user.sub],
    );
    res.json({ events: rows });
  } catch (error) {
    console.error("Inbox event lookup failed:", error.message);
    fail(res, 500, "Could not load Messenger inbox");
  }
});

app.post("/api/inbox/events/:messageId/retry", auth, authRateLimit(() => "inbox-retry", 20), async (req, res) => {
  if (!n8nTenantWebhookUrl || !n8nTenantWebhookSecret) return fail(res, 503, "Messenger automation is not configured");
  try {
    const { rows } = await pool.query(
      "SELECT e.message_id,e.sender_id,e.message_text,e.status,p.id AS page_record_id,p.page_id,p.page_name,p.webhook_subscribed FROM chefox.facebook_message_events e JOIN chefox.facebook_pages p ON p.id=e.page_record_id WHERE e.message_id=$1 AND p.user_id=$2",
      [req.params.messageId,req.user.sub],
    );
    const event = rows[0];
    if (!event) return fail(res, 404, "Messenger event not found");
    if (!["failed","pending","received"].includes(event.status)) return fail(res, 409, "Only failed or pending Messenger events can be retried");
    if (!event.webhook_subscribed) return fail(res, 409, "The Facebook Page webhook is not subscribed");
    const reserved = await reserveAiUsage(req.user.sub,event.message_id);
    if (!reserved) return fail(res, 429, "Your monthly AI message limit has been reached");
    const response = await fetch(n8nTenantWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: req.user.sub, pageRecordId: event.page_record_id, pageId: event.page_id, pageName: event.page_name, senderId: event.sender_id, messageId: event.message_id, text: event.message_text, timestamp: null }),
      signal: AbortSignal.timeout(8000),
    });
    await pool.query("UPDATE chefox.facebook_message_events SET status=$1,processed_at=now() WHERE message_id=$2", [response.ok ? "forwarded" : "failed",event.message_id]);
    if (!response.ok) {
      await pool.query("DELETE FROM chefox.ai_usage_events WHERE message_id=$1 AND user_id=$2", [event.message_id,req.user.sub]);
      return fail(res, 502, "The n8n workflow did not accept this message");
    }
    res.json({ success: true });
  } catch (error) {
    console.error("Messenger event retry failed:", error.message);
    fail(res, 502, "Could not retry the Messenger event");
  }
});

app.post("/api/facebook/connect", auth, authRateLimit(() => "facebook-connect", 10), async (req, res) => {
  if (!facebookAppId || !facebookAppSecret || !facebookRedirectUri) return fail(res, 503, "Facebook connection is not configured yet");
  try { facebookTokenKey(); } catch { return fail(res, 503, "Facebook token encryption is not configured yet"); }
  try {
    const { rows } = await pool.query("SELECT id FROM chefox.subscriptions WHERE user_id=$1 AND status='active' AND current_period_end>now() ORDER BY created_at DESC LIMIT 1", [req.user.sub]);
    if (!rows[0]) return fail(res, 403, "Activate a package before connecting a Facebook Page");
    await pool.query("DELETE FROM chefox.facebook_oauth_states WHERE expires_at<=now()");
    const state = randomBytes(32).toString("hex");
    await pool.query("INSERT INTO chefox.facebook_oauth_states(state,user_id,session_token_hash,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')", [state,req.user.sub,hashOpaqueToken(readCookie(req, sessionCookieName))]);
    const url = new URL("https://www.facebook.com/" + facebookGraphVersion + "/dialog/oauth");
    url.searchParams.set("client_id", facebookAppId);
    url.searchParams.set("redirect_uri", facebookRedirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "pages_show_list,pages_read_engagement,pages_manage_metadata,pages_messaging");
    res.json({ url: url.toString() });
  } catch (error) {
    console.error("Facebook OAuth start failed:", error.message);
    fail(res, 500, "Could not start Facebook connection");
  }
});

app.get("/api/public/facebook/callback", async (req, res) => {
  const frontendUrl = (process.env.FRONTEND_URL || "https://chefoxai.com").replace(/\/$/, "");
  const finish = (result) => res.redirect(frontendUrl + "/account?facebook=" + encodeURIComponent(result));
  const state = String(req.query.state || "");
  const code = String(req.query.code || "");
  if (req.query.error || !state || !code || !facebookAppId || !facebookAppSecret || !facebookRedirectUri) return finish("connection_failed");
  try {
    // Bind OAuth state to the authenticated browser session that initiated it.
    const sessionToken = readCookie(req, sessionCookieName);
    const session = verifyToken(sessionToken);
    if (!session) return finish("invalid_state");
    const { rows } = await pool.query(
      "DELETE FROM chefox.facebook_oauth_states WHERE state=$1 AND user_id=$2 AND session_token_hash=$3 AND expires_at>now() AND EXISTS (SELECT 1 FROM chefox.users u WHERE u.id=$2 AND u.session_version=$4) RETURNING user_id",
      [state,session.sub,hashOpaqueToken(sessionToken),Number(session.sv || 0)],
    );
    if (!rows[0]) return finish("invalid_state");
    const userId = rows[0].user_id;
    const shortToken = await facebookGraphGet("oauth/access_token", { client_id: facebookAppId, client_secret: facebookAppSecret, redirect_uri: facebookRedirectUri, code });
    const longToken = await facebookGraphGet("oauth/access_token", { grant_type: "fb_exchange_token", client_id: facebookAppId, client_secret: facebookAppSecret, fb_exchange_token: shortToken.access_token });
    const facebookIdentity = await facebookGraphGet("me", { fields: "id", access_token: longToken.access_token });
    if (!facebookIdentity.id) return finish("connection_failed");
    const { rows: identityInsert } = await pool.query("INSERT INTO chefox.facebook_identities(user_id,facebook_user_id) VALUES($1,$2) ON CONFLICT(facebook_user_id) DO NOTHING RETURNING user_id", [userId,String(facebookIdentity.id)]);
    const { rows: identityOwner } = identityInsert[0]
      ? { rows: identityInsert }
      : await pool.query("SELECT user_id FROM chefox.facebook_identities WHERE facebook_user_id=$1", [String(facebookIdentity.id)]);
    if (!identityOwner[0] || identityOwner[0].user_id !== userId) return finish("identity_already_linked");
    const pageResponse = await facebookGraphGet("me/accounts", { fields: "id,name,access_token,link", limit: 100, access_token: longToken.access_token });
    const pages = Array.isArray(pageResponse.data) ? pageResponse.data : [];
    if (!pages.length) return finish("no_pages");
    const { rows: planRows } = await pool.query(
      "SELECT p.max_pages FROM chefox.subscriptions s JOIN chefox.plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>now() ORDER BY s.created_at DESC LIMIT 1",
      [userId],
    );
    if (!planRows[0]) return finish("subscription_expired");
    let savedCount = 0;
    let skippedForLimit = false;
    let skippedForOwnership = false;
    for (const page of pages) {
      if (!page.id || !page.name || !page.access_token) continue;
      const facebookPageId = String(page.id);
      const encrypted = encryptFacebookToken(page.access_token);
      const client = await pool.connect();
      let pageRowId = null;
      try {
        await client.query("BEGIN");
        // Serialize Page additions per customer so simultaneous OAuth callbacks
        // cannot exceed the package's max_pages allowance.
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [userId]);
        const { rows: currentPlans } = await client.query(
          "SELECT p.max_pages FROM chefox.subscriptions s JOIN chefox.plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>now() ORDER BY s.created_at DESC LIMIT 1",
          [userId],
        );
        if (!currentPlans[0]) {
          await client.query("ROLLBACK");
          return finish("subscription_expired");
        }
        const { rows: ownerRows } = await client.query(
          "SELECT user_id FROM chefox.facebook_pages WHERE page_id=$1 FOR UPDATE",
          [facebookPageId],
        );
        if (ownerRows[0] && ownerRows[0].user_id !== userId) {
          await client.query("ROLLBACK");
          skippedForOwnership = true;
          continue;
        }
        const { rows: existingRows } = await client.query(
          "SELECT id FROM chefox.facebook_pages WHERE user_id=$1 AND page_id=$2 FOR UPDATE",
          [userId,facebookPageId],
        );
        if (!existingRows[0]) {
          const { rows: counts } = await client.query(
            "SELECT count(*)::int AS total FROM chefox.facebook_pages WHERE user_id=$1",
            [userId],
          );
          if (counts[0].total >= currentPlans[0].max_pages) {
            await client.query("ROLLBACK");
            skippedForLimit = true;
            continue;
          }
        }
        const { rows: savedPages } = await client.query(
          "INSERT INTO chefox.facebook_pages(user_id,page_id,page_name,page_url,status) VALUES($1,$2,$3,$4,'connected') ON CONFLICT(user_id,page_id) DO UPDATE SET page_name=EXCLUDED.page_name,page_url=EXCLUDED.page_url,status='connected' RETURNING id",
          [userId,facebookPageId,String(page.name),page.link || ("https://www.facebook.com/" + facebookPageId)],
        );
        pageRowId = savedPages[0].id;
        await client.query(
          "INSERT INTO chefox.facebook_page_secrets(page_id,access_token_ciphertext,access_token_iv,access_token_auth_tag,key_version) VALUES($1,$2,$3,$4,1) ON CONFLICT(page_id) DO UPDATE SET access_token_ciphertext=EXCLUDED.access_token_ciphertext,access_token_iv=EXCLUDED.access_token_iv,access_token_auth_tag=EXCLUDED.access_token_auth_tag,key_version=1,updated_at=now()",
          [pageRowId,encrypted.ciphertext,encrypted.iv,encrypted.authTag],
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        // The global unique index also protects two different customers
        // connecting the same Facebook Page at the same time.
        if (error.code === "23505") {
          skippedForOwnership = true;
          continue;
        }
        throw error;
      } finally {
        client.release();
      }
      let webhookSubscribed = false;
      try { webhookSubscribed = await subscribeFacebookPage(facebookPageId,page.access_token); }
      catch (error) { console.error("Facebook Page webhook subscription failed:", error.message); }
      await pool.query("UPDATE chefox.facebook_pages SET webhook_subscribed=$1 WHERE id=$2", [webhookSubscribed,pageRowId]);
      savedCount += 1;
    }
    const outcome = savedCount
      ? (skippedForLimit ? "page_limit_reached" : skippedForOwnership ? "connected_with_skipped_pages" : "connected")
      : (skippedForLimit ? "page_limit_reached" : skippedForOwnership ? "page_already_connected" : "no_pages");
    finish(outcome);
  } catch (error) {
    console.error("Facebook OAuth callback failed:", error.message);
    finish("connection_failed");
  }
});


// Meta Data Deletion Callback. Meta sends signed_request as an application/x-www-form-urlencoded field.
app.post("/api/public/facebook/data-deletion", express.urlencoded({ extended: false, limit: "8kb" }), async (req, res) => {
  if (!facebookAppSecret || !facebookRedirectUri) return fail(res, 503, "Data deletion verification is not configured");
  const signedRequest = String(req.body?.signed_request || "");
  const parts = signedRequest.split(".");
  if (parts.length !== 2 || parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) return fail(res, 400, "Invalid signed request");
  let suppliedSignature, payload;
  try {
    suppliedSignature = Buffer.from(parts[0], "base64url");
    payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch { return fail(res, 400, "Invalid signed request"); }
  const expectedSignature = createHmac("sha256", facebookAppSecret).update(parts[1]).digest();
  if (payload?.algorithm !== "HMAC-SHA256" || suppliedSignature.length !== expectedSignature.length || !timingSafeEqual(suppliedSignature, expectedSignature) || !payload?.user_id || !/^\d{1,40}$/.test(String(payload.user_id))) {
    return fail(res, 401, "Invalid signed request");
  }
  try {
    const facebookUserId = String(payload.user_id);
    const { rows } = await pool.query("SELECT user_id FROM chefox.facebook_identities WHERE facebook_user_id=$1", [facebookUserId]);
    const userId = rows[0]?.user_id || null;
    const requestId = randomUUID();
    const confirmationCode = randomBytes(18).toString("hex");
    await pool.query(
      "INSERT INTO chefox.facebook_data_deletion_requests(id,user_id,facebook_user_id,confirmation_code_hash,status) VALUES($1,$2,$3,$4,'pending')",
      [requestId,userId,facebookUserId,hashOpaqueToken(confirmationCode)],
    );
    if (userId) {
      // A valid Meta signed request authorizes erasure of the linked Chefox account.
      // Revoke Page webhooks best-effort, then erase local credentials and tenant data.
      const { rows: pages } = await pool.query(
        "SELECT p.page_id,s.access_token_ciphertext,s.access_token_iv,s.access_token_auth_tag FROM chefox.facebook_pages p LEFT JOIN chefox.facebook_page_secrets s ON s.page_id=p.id WHERE p.user_id=$1",
        [userId],
      );
      for (const page of pages) {
        if (!page.access_token_ciphertext) continue;
        try {
          const accessToken = decryptFacebookToken(page);
          const url = new URL("https://graph.facebook.com/" + facebookGraphVersion + "/" + page.page_id + "/subscribed_apps");
          url.searchParams.set("access_token",accessToken);
          const proof = facebookAppSecretProof(accessToken);
          if (proof) url.searchParams.set("appsecret_proof",proof);
          await fetch(url,{method:"DELETE",signal:AbortSignal.timeout(5000)});
        } catch (error) {
          console.error("Meta Page unsubscribe during data deletion failed:",error.message);
        }
      }
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("UPDATE chefox.support_requests SET user_id=NULL,name='Deleted account',email='deleted-'||id||'@privacy.invalid',message='[Account deleted at Meta data-deletion request]',admin_note=COALESCE(admin_note,'') WHERE user_id=$1",[userId]);
        await client.query("UPDATE chefox.subscriptions SET user_id=NULL,sender_number='[deleted]',transaction_id='deleted-'||id::text WHERE user_id=$1",[userId]);
        await client.query("UPDATE chefox.facebook_data_deletion_requests SET facebook_user_id=encode(digest(facebook_user_id,'sha256'),'hex') WHERE id=$1",[requestId]);
        await client.query("DELETE FROM chefox.users WHERE id=$1",[userId]);
        await client.query("UPDATE chefox.facebook_data_deletion_requests SET status='completed',completed_at=now() WHERE id=$1",[requestId]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
    if (!userId) {
      await pool.query("UPDATE chefox.facebook_data_deletion_requests SET facebook_user_id=encode(digest(facebook_user_id,'sha256'),'hex'),status='completed',completed_at=now() WHERE id=$1",[requestId]);
    }
    const apiOrigin = new URL(facebookRedirectUri).origin;
    res.status(200).json({
      url: apiOrigin + "/api/public/facebook/data-deletion-status/" + requestId + "?code=" + encodeURIComponent(confirmationCode),
      confirmation_code: confirmationCode,
    });
  } catch (error) {
    console.error("Meta data deletion request could not be recorded:", error.message);
    fail(res, 500, "Could not record data deletion request");
  }
});

app.get("/api/public/facebook/data-deletion-status/:id", async (req, res) => {
  const code = String(req.query.code || "");
  if (!/^[0-9a-f-]{36}$/i.test(String(req.params.id)) || !/^[0-9a-f]{36}$/.test(code)) return fail(res, 404, "Deletion request not found");
  try {
    const { rows } = await pool.query(
      "SELECT status,requested_at,completed_at FROM chefox.facebook_data_deletion_requests WHERE id=$1 AND confirmation_code_hash=$2",
      [req.params.id,hashOpaqueToken(code)],
    );
    if (!rows[0]) return fail(res, 404, "Deletion request not found");
    res.setHeader("Cache-Control", "no-store");
    res.json({ status: rows[0].status, requested_at: rows[0].requested_at, completed_at: rows[0].completed_at });
  } catch (error) {
    console.error("Data deletion status lookup failed:", error.message);
    fail(res, 500, "Could not check deletion status");
  }
});

app.get("/api/public/facebook/webhook", (req, res) => {
  const mode = String(req.query["hub.mode"] || "");
  const token = String(req.query["hub.verify_token"] || "");
  const challenge = String(req.query["hub.challenge"] || "");
  if (mode === "subscribe" && facebookVerifyToken && token === facebookVerifyToken) return res.status(200).type("text/plain").send(challenge);
  fail(res, 403, "Webhook verification failed");
});

app.post("/api/public/facebook/webhook", async (req, res) => {
  if (!facebookAppSecret || !req.rawBody) return fail(res, 503, "Webhook signature verification is not configured");
  const signature = String(req.headers["x-hub-signature-256"] || "");
  const suppliedHex = signature.startsWith("sha256=") ? signature.slice(7) : "";
  if (!/^[a-f0-9]{64}$/i.test(suppliedHex)) return fail(res, 401, "Invalid webhook signature");
  const expected = createHmac("sha256", facebookAppSecret).update(req.rawBody).digest();
  const supplied = Buffer.from(suppliedHex, "hex");
  if (supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) return fail(res, 401, "Invalid webhook signature");
  await pool.query("DELETE FROM chefox.ai_usage_events WHERE counted_at < date_trunc('month',now())");
  const entries = Array.isArray(req.body?.entry) ? req.body.entry : [];
  for (const entry of entries) {
    const pageId = String(entry.id || "");
    if (!pageId) continue;
    const { rows } = await pool.query("SELECT p.id,p.user_id,p.page_name,p.status FROM chefox.facebook_pages p WHERE p.page_id=$1 AND p.webhook_subscribed=true AND p.status IN ('connected','automation_active') AND EXISTS (SELECT 1 FROM chefox.subscriptions s WHERE s.user_id=p.user_id AND s.status='active' AND s.current_period_end>now())", [pageId]);
    const page = rows[0];
    if (!page || page.status === "paused") continue;
    for (const event of (Array.isArray(entry.messaging) ? entry.messaging : [])) {
      const messageText = String(event.message?.text || "");
      const messageId = String(event.message?.mid || "");
      const senderId = String(event.sender?.id || "");
      if (!messageText || !messageId || !senderId || event.message?.is_echo) continue;
      const { rows: inserted } = await pool.query(
        "INSERT INTO chefox.facebook_message_events(message_id,page_record_id,sender_id,message_text) VALUES($1,$2,$3,$4) ON CONFLICT(message_id) DO NOTHING RETURNING message_id",
        [messageId,page.id,senderId,messageText],
      );
      if (!inserted[0]) continue;
      if (!n8nTenantWebhookUrl || !n8nTenantWebhookSecret) {
        await pool.query("UPDATE chefox.facebook_message_events SET status='pending' WHERE message_id=$1", [messageId]);
        continue;
      }
      let reserved = false;
      try {
        reserved = await reserveAiUsage(page.user_id,messageId);
      } catch (error) {
        await pool.query("UPDATE chefox.facebook_message_events SET status='failed',processed_at=now() WHERE message_id=$1", [messageId]);
        console.error("Messenger quota reservation failed:", error.message);
        continue;
      }
      if (!reserved) {
        await pool.query("UPDATE chefox.facebook_message_events SET status='pending' WHERE message_id=$1", [messageId]);
        continue;
      }
      try {
        const response = await fetch(n8nTenantWebhookUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: page.user_id, pageRecordId: page.id, pageId, pageName: page.page_name, senderId, messageId, text: messageText, timestamp: event.timestamp || null }), signal: AbortSignal.timeout(8000) });
        await pool.query("UPDATE chefox.facebook_message_events SET status=$1,processed_at=now() WHERE message_id=$2", [response.ok ? "forwarded" : "failed",messageId]);
        if (!response.ok) {
          await pool.query("DELETE FROM chefox.ai_usage_events WHERE message_id=$1 AND user_id=$2", [messageId,page.user_id]);
          console.error("Tenant Messenger workflow returned HTTP " + response.status);
        }
      } catch (error) {
        await pool.query("UPDATE chefox.facebook_message_events SET status='failed',processed_at=now() WHERE message_id=$1", [messageId]).catch(() => {});
        await pool.query("DELETE FROM chefox.ai_usage_events WHERE message_id=$1 AND user_id=$2", [messageId,page.user_id]).catch(() => {});
        console.error("Tenant Messenger workflow handoff failed:", error.message);
      }
    }
  }
  res.sendStatus(200);
});

app.post("/api/facebook/pages/:id/resubscribe", auth, authRateLimit(() => "facebook-resubscribe", 10), async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT p.page_id,s.access_token_ciphertext,s.access_token_iv,s.access_token_auth_tag FROM chefox.facebook_pages p JOIN chefox.facebook_page_secrets s ON s.page_id=p.id WHERE p.id=$1 AND p.user_id=$2 AND EXISTS (SELECT 1 FROM chefox.subscriptions sub WHERE sub.user_id=p.user_id AND sub.status='active' AND sub.current_period_end>now())",
      [req.params.id,req.user.sub],
    );
    if (!rows[0]) return fail(res, 404, "Facebook Page not found or package is inactive");
    const accessToken = decryptFacebookToken(rows[0]);
    const subscribed = await subscribeFacebookPage(String(rows[0].page_id),accessToken);
    await pool.query("UPDATE chefox.facebook_pages SET webhook_subscribed=$1 WHERE id=$2 AND user_id=$3", [subscribed,req.params.id,req.user.sub]);
    if (!subscribed) return fail(res, 502, "Meta did not confirm the Page webhook subscription. Reconnect the Page or review Meta permissions.");
    res.json({ success: true });
  } catch (error) {
    console.error("Facebook Page webhook retry failed:", error.message);
    fail(res, 500, "Could not subscribe the Facebook Page webhook");
  }
});

app.delete("/api/facebook/pages/:id", auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT p.page_id,s.access_token_ciphertext,s.access_token_iv,s.access_token_auth_tag FROM chefox.facebook_pages p LEFT JOIN chefox.facebook_page_secrets s ON s.page_id=p.id WHERE p.id=$1 AND p.user_id=$2",
      [req.params.id,req.user.sub],
    );
    if (!rows[0]) return fail(res, 404, "Facebook Page not found");
    if (rows[0].access_token_ciphertext) {
      try {
        const accessToken = decryptFacebookToken(rows[0]);
        const url = new URL("https://graph.facebook.com/" + facebookGraphVersion + "/" + rows[0].page_id + "/subscribed_apps");
        url.searchParams.set("access_token", accessToken);
        const proof = facebookAppSecretProof(accessToken);
        if (proof) url.searchParams.set("appsecret_proof",proof);
        await fetch(url, { method: "DELETE", signal: AbortSignal.timeout(8000) });
      } catch (error) {
        console.error("Facebook Page unsubscribe failed:", error.message);
      }
    }
    await pool.query("DELETE FROM chefox.facebook_pages WHERE id=$1 AND user_id=$2", [req.params.id,req.user.sub]);
    res.json({ success: true });
  } catch (error) {
    console.error("Facebook Page disconnect failed:", error.message);
    fail(res, 500, "Could not disconnect Facebook Page");
  }
});

// Customer-owned product catalog.
app.get("/api/products", auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT id,name,sku,category,description,price,cost_price,stock,active,created_at,updated_at FROM chefox.products WHERE user_id=$1 AND active=true ORDER BY created_at DESC",
      [req.user.sub],
    );
    res.json({ products: rows });
  } catch (error) {
    console.error("Product list failed:", error.message);
    fail(res, 500, "Could not load products");
  }
});

app.post("/api/products", auth, async (req, res) => {
  const name = String(req.body?.name || "").trim();
  const sku = String(req.body?.sku || "").trim() || null;
  const category = String(req.body?.category || "General").trim().slice(0, 80) || "General";
  const description = String(req.body?.description || "").trim().slice(0, 1000) || null;
  const price = Number(req.body?.price);
  const costPrice = Number(req.body?.costPrice ?? 0);
  const stock = Number(req.body?.stock ?? 0);
  if (name.length < 1 || name.length > 120) return fail(res, 400, "Enter a product name");
  if (!Number.isFinite(price) || price <= 0 || price > 999999999) return fail(res, 400, "Enter a valid product price");
  if (!Number.isFinite(costPrice) || costPrice < 0 || costPrice > 999999999) return fail(res, 400, "Enter a valid product cost");
  if (!Number.isInteger(stock) || stock < 0 || stock > 10000000) return fail(res, 400, "Enter a valid stock quantity");
  if (sku && sku.length > 80) return fail(res, 400, "SKU is too long");

  // Serialize catalog creation per tenant so parallel requests cannot race
  // past the active subscription's product quota.
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [req.user.sub]);
    const { rows: plans } = await client.query(
      "SELECT p.max_products FROM chefox.subscriptions s JOIN chefox.plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>now() ORDER BY s.created_at DESC LIMIT 1",
      [req.user.sub],
    );
    if (!plans[0]) {
      await client.query("ROLLBACK");
      return fail(res, 403, "An active subscription is required to add products");
    }
    const { rows: counts } = await client.query(
      "SELECT count(*)::int AS total FROM chefox.products WHERE user_id=$1 AND active=true",
      [req.user.sub],
    );
    if (counts[0].total >= plans[0].max_products) {
      await client.query("ROLLBACK");
      return fail(res, 403, "Your package product limit has been reached");
    }
    const { rows } = await client.query(
      "INSERT INTO chefox.products(user_id,name,sku,category,description,price,cost_price,stock) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,name,sku,category,description,price,cost_price,stock,active,created_at,updated_at",
      [req.user.sub,name,sku,category,description,price,costPrice,stock],
    );
    await client.query("COMMIT");
    res.status(201).json({ product: rows[0] });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (error.code === "23505") return fail(res, 409, "This SKU is already used in your catalog");
    console.error("Product create failed:", error.message);
    fail(res, 500, "Could not create product");
  } finally {
    client.release();
  }
});

app.patch("/api/products/:id", auth, async (req, res) => {
  const name = req.body?.name === undefined ? null : String(req.body.name).trim();
  const category = req.body?.category === undefined ? null : String(req.body.category).trim();
  const description = req.body?.description === undefined ? null : String(req.body.description).trim();
  const sku = req.body?.sku === undefined ? null : (String(req.body.sku).trim() || null);
  const price = req.body?.price === undefined ? null : Number(req.body.price);
  const costPrice = req.body?.costPrice === undefined ? null : Number(req.body.costPrice);
  const stock = req.body?.stock === undefined ? null : Number(req.body.stock);
  if (name !== null && (name.length < 1 || name.length > 120)) return fail(res, 400, "Enter a valid product name");
  if (price !== null && (!Number.isFinite(price) || price <= 0 || price > 999999999)) return fail(res, 400, "Enter a valid product price");
  if (costPrice !== null && (!Number.isFinite(costPrice) || costPrice < 0 || costPrice > 999999999)) return fail(res, 400, "Enter a valid product cost");
  if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 10000000)) return fail(res, 400, "Enter a valid stock quantity");
  if (sku !== null && sku.length > 80) return fail(res, 400, "SKU is too long");
  try {
    const { rows } = await pool.query(
      "UPDATE chefox.products SET name=COALESCE($1,name),sku=CASE WHEN $2 THEN $3 ELSE sku END,category=COALESCE($4,category),description=CASE WHEN $5 THEN $6 ELSE description END,price=COALESCE($7,price),cost_price=COALESCE($8,cost_price),stock=COALESCE($9,stock),updated_at=now() WHERE id=$10 AND user_id=$11 AND active=true RETURNING id,name,sku,category,description,price,cost_price,stock,active,created_at,updated_at",
      [name,req.body?.sku !== undefined,sku,category,req.body?.description !== undefined,description,price,costPrice,stock,req.params.id,req.user.sub],
    );
    if (!rows[0]) return fail(res, 404, "Product not found");
    res.json({ product: rows[0] });
  } catch (error) {
    if (error.code === "23505") return fail(res, 409, "This SKU is already used in your catalog");
    console.error("Product update failed:", error.message);
    fail(res, 500, "Could not update product");
  }
});

app.delete("/api/products/:id", auth, async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      "UPDATE chefox.products SET active=false,updated_at=now() WHERE id=$1 AND user_id=$2 AND active=true",
      [req.params.id,req.user.sub],
    );
    if (!rowCount) return fail(res, 404, "Product not found");
    res.json({ success: true });
  } catch (error) {
    console.error("Product archive failed:", error.message);
    fail(res, 500, "Could not archive product");
  }
});

// Orders and order items are always scoped to the authenticated customer.
app.get("/api/orders", auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.id,o.order_number,o.customer_name,o.customer_phone,o.delivery_address,o.channel,o.status,
        o.subtotal,o.delivery_fee,o.total,o.notes,o.created_at,o.updated_at,
        COALESCE(json_agg(json_build_object('id',i.id,'productId',i.product_id,'productName',i.product_name,'sku',i.sku,'unitPrice',i.unit_price,'unitCost',i.unit_cost,'quantity',i.quantity,'lineTotal',i.line_total)) FILTER (WHERE i.id IS NOT NULL),'[]'::json) AS items
       FROM chefox.orders o LEFT JOIN chefox.order_items i ON i.order_id=o.id
       WHERE o.user_id=$1 GROUP BY o.id ORDER BY o.created_at DESC LIMIT 500`,
      [req.user.sub],
    );
    res.json({ orders: rows });
  } catch (error) {
    console.error("Order list failed:", error.message);
    fail(res, 500, "Could not load orders");
  }
});

app.post("/api/orders", auth, async (req, res) => {
  const customerName = String(req.body?.customerName || "").trim();
  const customerPhone = normalizePhone(req.body?.customerPhone);
  const deliveryAddress = String(req.body?.deliveryAddress || "").trim();
  const channel = String(req.body?.channel || "manual");
  const notes = String(req.body?.notes || "").trim().slice(0, 1000) || null;
  // Delivery fees are calculated server-side from merchant settings, never from client or AI input.
  let deliveryFee = 0;
  const rawItems = req.body?.items;
  if (customerName.length < 1 || customerName.length > 120) return fail(res, 400, "Enter the customer name");
  if (!/^01[3-9][0-9]{8}$/.test(customerPhone)) return fail(res, 400, "Enter a valid Bangladesh mobile number");
  if (deliveryAddress.length < 5 || deliveryAddress.length > 500) return fail(res, 400, "Enter a delivery address");
  if (!["manual","messenger","website"].includes(channel)) return fail(res, 400, "Invalid order channel");
  if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 30) return fail(res, 400, "Add at least one product to the order");
  const quantities = new Map();
  for (const item of rawItems) {
    const productId = String(item?.productId || "");
    const quantity = Number(item?.quantity);
    if (!/^[0-9a-f-]{36}$/i.test(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
      return fail(res, 400, "Order contains an invalid product or quantity");
    }
    quantities.set(productId,(quantities.get(productId)||0)+quantity);
  }
  const { rows: activePlans } = await pool.query("SELECT id FROM chefox.subscriptions WHERE user_id=$1 AND status='active' AND current_period_end>now() LIMIT 1", [req.user.sub]);
  if (!activePlans[0]) return fail(res, 403, "An active subscription is required to create orders");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const productIds = [...quantities.keys()];
    const { rows: catalog } = await client.query(
      "SELECT id,name,sku,price,cost_price,stock FROM chefox.products WHERE user_id=$1 AND active=true AND id=ANY($2::uuid[]) FOR UPDATE",
      [req.user.sub,productIds],
    );
    if (catalog.length !== productIds.length) {
      await client.query("ROLLBACK");
      return fail(res, 400, "One or more products are unavailable");
    }
    const productMap = new Map(catalog.map((p) => [p.id,p]));
    const lines = [];
    let subtotal = 0;
    for (const [productId,quantity] of quantities) {
      const product = productMap.get(productId);
      if (product.stock < quantity) {
        await client.query("ROLLBACK");
        return fail(res, 409, "Insufficient stock for " + product.name);
      }
      const unitPrice = Number(product.price);
      const lineTotal = Number((unitPrice * quantity).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));
      lines.push({ product,quantity,unitPrice,unitCost:Number(product.cost_price || 0),lineTotal });
    }
    const { rows: storeSettings } = await client.query("SELECT delivery_fee_bdt,free_delivery_threshold_bdt FROM chefox.store_settings WHERE user_id=$1", [req.user.sub]);
    const configuredFee = Number(storeSettings[0]?.delivery_fee_bdt || 0);
    const freeThreshold = storeSettings[0]?.free_delivery_threshold_bdt === null || storeSettings[0]?.free_delivery_threshold_bdt === undefined ? null : Number(storeSettings[0].free_delivery_threshold_bdt);
    deliveryFee = freeThreshold !== null && subtotal >= freeThreshold ? 0 : configuredFee;
    const total = Number((subtotal + deliveryFee).toFixed(2));
    const orderNumber = "CF-" + randomUUID().slice(0,8).toUpperCase();
    const { rows: orderRows } = await client.query(
      "INSERT INTO chefox.orders(user_id,order_number,customer_name,customer_phone,delivery_address,channel,subtotal,delivery_fee,total,notes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id,order_number,status,subtotal,delivery_fee,total,created_at",
      [req.user.sub,orderNumber,customerName,customerPhone,deliveryAddress,channel,subtotal,deliveryFee,total,notes],
    );
    const order = orderRows[0];
    for (const line of lines) {
      await client.query(
        "INSERT INTO chefox.order_items(order_id,product_id,product_name,sku,unit_price,unit_cost,quantity,line_total) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
        [order.id,line.product.id,line.product.name,line.product.sku,line.unitPrice,line.unitCost,line.quantity,line.lineTotal],
      );
      await client.query(
        "UPDATE chefox.products SET stock=stock-$1,updated_at=now() WHERE id=$2 AND user_id=$3",
        [line.quantity,line.product.id,req.user.sub],
      );
    }
    await client.query("COMMIT");
    res.status(201).json({ order: { ...order,customer_name:customerName,customer_phone:customerPhone,delivery_address:deliveryAddress,channel,items:lines.map((line)=>({productId:line.product.id,productName:line.product.name,quantity:line.quantity,unitPrice:line.unitPrice,lineTotal:line.lineTotal})) } });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Order create failed:", error.message);
    fail(res, 500, "Could not create order");
  } finally {
    client.release();
  }
});

app.patch("/api/orders/:id", auth, async (req, res) => {
  const status = String(req.body?.status || "");
  if (!["Pending","Processing","Delivered","Cancelled","Returned"].includes(status)) return fail(res, 400, "Invalid order status");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: currentRows } = await client.query(
      "SELECT id,status,stock_reserved FROM chefox.orders WHERE id=$1 AND user_id=$2 FOR UPDATE",
      [req.params.id,req.user.sub],
    );
    const current = currentRows[0];
    if (!current) {
      await client.query("ROLLBACK");
      return fail(res, 404, "Order not found");
    }
    const transitions = {
      Pending: ["Pending","Processing","Cancelled"],
      Processing: ["Pending","Processing","Delivered","Cancelled"],
      Delivered: ["Delivered","Returned"],
      Cancelled: ["Cancelled","Pending","Processing"],
      Returned: ["Returned"],
    };
    if (!transitions[current.status]?.includes(status)) {
      await client.query("ROLLBACK");
      return fail(res, 409, "This order status transition is not allowed. Returned orders are final; delivered orders must be marked Returned, not Cancelled.");
    }

    if (status === "Cancelled" && current.status !== "Cancelled" && current.stock_reserved) {
      const { rows: items } = await client.query(
        "SELECT product_id,quantity FROM chefox.order_items WHERE order_id=$1 AND product_id IS NOT NULL",
        [current.id],
      );
      for (const item of items) {
        await client.query(
          "UPDATE chefox.products SET stock=stock+$1,updated_at=now() WHERE id=$2 AND user_id=$3",
          [item.quantity,item.product_id,req.user.sub],
        );
      }
      current.stock_reserved = false;
    }

    if (current.status === "Cancelled" && status !== "Cancelled" && !current.stock_reserved) {
      const { rows: items } = await client.query(
        "SELECT product_id,quantity FROM chefox.order_items WHERE order_id=$1 AND product_id IS NOT NULL",
        [current.id],
      );
      for (const item of items) {
        const { rows: products } = await client.query(
          "SELECT stock FROM chefox.products WHERE id=$1 AND user_id=$2 AND active=true FOR UPDATE",
          [item.product_id,req.user.sub],
        );
        if (!products[0] || products[0].stock < item.quantity) {
          await client.query("ROLLBACK");
          return fail(res, 409, "Insufficient stock to reopen this order");
        }
        await client.query(
          "UPDATE chefox.products SET stock=stock-$1,updated_at=now() WHERE id=$2 AND user_id=$3",
          [item.quantity,item.product_id,req.user.sub],
        );
      }
      current.stock_reserved = true;
    }

    const { rows } = await client.query(
      "UPDATE chefox.orders SET status=$1,stock_reserved=$2,updated_at=now() WHERE id=$3 AND user_id=$4 RETURNING id,order_number,status,stock_reserved,updated_at",
      [status,current.stock_reserved,req.params.id,req.user.sub],
    );
    await client.query("COMMIT");
    res.json({ order: rows[0] });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Order status update failed:", error.message);
    fail(res, 500, "Could not update order");
  } finally {
    client.release();
  }
});

app.post("/api/support", authRateLimit(() => "support-request", 5), async (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const category = String(req.body?.category || "general");
  const subject = String(req.body?.subject || "").trim();
  const message = String(req.body?.message || "").trim();
  if (name.length < 2 || name.length > 120) return fail(res, 400, "Enter your name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return fail(res, 400, "Enter a valid email address");
  if (!["general","billing","technical","account_deletion"].includes(category)) return fail(res, 400, "Choose a valid support category");
  if (subject.length < 3 || subject.length > 160) return fail(res, 400, "Enter a subject");
  if (message.length < 10 || message.length > 5000) return fail(res, 400, "Message must be between 10 and 5000 characters");
  try {
    const { rows } = await pool.query(
      "INSERT INTO chefox.support_requests(name,email,category,subject,message) VALUES($1,$2,$3,$4,$5) RETURNING id,created_at",
      [name,email,category,subject,message],
    );
    res.status(201).json({ success: true, request: rows[0] });
  } catch (error) {
    console.error("Support request create failed:", error.message);
    fail(res, 500, "Could not save your support request");
  }
});

app.get("/api/admin/support", auth, admin, async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT id,name,email,category,subject,message,status,admin_note,created_at,updated_at FROM chefox.support_requests ORDER BY created_at DESC LIMIT 200");
    res.json({ requests: rows });
  } catch (error) {
    console.error("Admin support lookup failed:", error.message);
    fail(res, 500, "Could not load support requests");
  }
});

app.patch("/api/admin/support/:id", auth, admin, async (req, res) => {
  const status = String(req.body?.status || "");
  const adminNote = String(req.body?.adminNote || "").trim().slice(0,2000) || null;
  if (!["open","in_progress","resolved"].includes(status)) return fail(res, 400, "Invalid support request status");
  try {
    const { rows } = await pool.query(
      "UPDATE chefox.support_requests SET status=$1,admin_note=$2,updated_at=now(),resolved_at=CASE WHEN $1='resolved' THEN now() ELSE NULL END WHERE id=$3 RETURNING id,status,admin_note,updated_at,resolved_at",
      [status,adminNote,req.params.id],
    );
    if (!rows[0]) return fail(res, 404, "Support request not found");
    res.json({ request: rows[0] });
  } catch (error) {
    console.error("Admin support update failed:", error.message);
    fail(res, 500, "Could not update support request");
  }
});

app.get("/api/admin/overview", auth, admin, async (_req, res) => {
  try {
    const [profiles, subscriptions, pages, supportRequests] = await Promise.all([
      pool.query("SELECT id,full_name,username,email,created_at FROM chefox.users ORDER BY created_at DESC LIMIT 100"),
      pool.query("SELECT s.id,s.user_id,s.billing_cycle,s.amount_bdt,s.payment_method,s.sender_number,s.transaction_id,CASE WHEN s.status='active' AND s.current_period_end<=now() THEN 'expired' ELSE s.status END AS status,s.admin_note,s.created_at,s.current_period_start,s.current_period_end,json_build_object('name',p.name,'slug',p.slug) AS plans FROM chefox.subscriptions s JOIN chefox.plans p ON p.id=s.plan_id ORDER BY s.created_at DESC LIMIT 100"),
      pool.query("SELECT id,user_id,page_id,page_name,page_url,status,webhook_subscribed,connected_at FROM chefox.facebook_pages ORDER BY connected_at DESC LIMIT 100"),
      pool.query("SELECT id,name,email,category,subject,message,status,admin_note,created_at FROM chefox.support_requests ORDER BY created_at DESC LIMIT 100"),
    ]);
    res.json({ forbidden: false, profiles: profiles.rows, subscriptions: subscriptions.rows, pages: pages.rows, supportRequests: supportRequests.rows });
  } catch (error) { console.error(error); fail(res, 500, "Could not load admin overview"); }
});

app.patch("/api/admin/subscriptions/:id", auth, admin, async (req, res) => {
  const { status, adminNote = "" } = req.body || {};
  if (!["active","rejected"].includes(status)) return fail(res, 400, "Invalid subscription status");
  if (String(adminNote).length > 300) return fail(res, 400, "Admin note is too long");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: targetRows } = await client.query(
      "SELECT s.user_id,p.max_pages,p.max_products FROM chefox.subscriptions s JOIN chefox.plans p ON p.id=s.plan_id WHERE s.id=$1 FOR UPDATE OF s",
      [req.params.id],
    );
    if (!targetRows[0]) {
      await client.query("ROLLBACK");
      return fail(res, 404, "Subscription not found");
    }
    const targetUserId = targetRows[0].user_id;
    // Product creation, Page OAuth and subscription approval share this
    // per-tenant lock so plan limits cannot race resource creation.
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [targetUserId]);
    if (status === "active") {
      const { rows: resourceCounts } = await client.query(
        "SELECT (SELECT count(*)::int FROM chefox.facebook_pages WHERE user_id=$1) AS pages,(SELECT count(*)::int FROM chefox.products WHERE user_id=$1 AND active=true) AS products",
        [targetUserId],
      );
      if (resourceCounts[0].pages > targetRows[0].max_pages || resourceCounts[0].products > targetRows[0].max_products) {
        await client.query("ROLLBACK");
        return fail(res, 409, "Customer resources exceed this package's limits. Disconnect extra Pages or archive products before approving the downgrade.");
      }
      await client.query(
        "UPDATE chefox.subscriptions SET status='expired' WHERE user_id=$1 AND status='active' AND id<>$2",
        [targetUserId,req.params.id],
      );
    }
    const { rowCount } = await client.query(
      "UPDATE chefox.subscriptions SET status=$1,admin_note=$2,reviewed_at=now(),current_period_start=CASE WHEN $1='active' THEN now() ELSE current_period_start END,current_period_end=CASE WHEN $1='active' THEN now()+CASE WHEN billing_cycle='yearly' THEN interval '1 year' ELSE interval '1 month' END ELSE current_period_end END,approved_by=CASE WHEN $1='active' THEN $4 ELSE approved_by END WHERE id=$3",
      [status,String(adminNote).trim() || null,req.params.id,req.user.sub],
    );
    if (!rowCount) {
      await client.query("ROLLBACK");
      return fail(res, 404, "Subscription not found");
    }
    await client.query("COMMIT");
    res.json({ success: true });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Subscription review failed:", error.message);
    fail(res, 500, "Could not review payment");
  } finally {
    client.release();
  }
});

app.patch("/api/admin/pages/:id", auth, admin, async (req, res) => {
  const { status } = req.body || {};
  if (!["connected","automation_active","paused"].includes(status)) return fail(res, 400, "Invalid automation status");
  try {
    const { rowCount } = await pool.query("UPDATE chefox.facebook_pages SET status=$1 WHERE id=$2", [status, req.params.id]);
    if (!rowCount) return fail(res, 404, "Facebook Page not found");
    res.json({ success: true });
  } catch (error) { console.error(error); fail(res, 500, "Could not update automation"); }
});

function hasValidInternalKey(req) {
  const expected = Buffer.from(n8nTenantWebhookSecret);
  const supplied = Buffer.from(String(req.headers["x-chefox-internal-key"] || ""));
  return expected.length >= 32 && supplied.length === expected.length && timingSafeEqual(expected,supplied);
}

app.post("/internal/tenant/products", async (req, res) => {
  if (!hasValidInternalKey(req)) return fail(res, 401, "Unauthorized");
  const userId = String(req.body?.userId || "");
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return fail(res, 400, "Invalid customer");
  try {
    const { rows } = await pool.query("SELECT id,name,sku,category,description,price,stock FROM chefox.products WHERE user_id=$1 AND active=true AND EXISTS (SELECT 1 FROM chefox.subscriptions s WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>now()) ORDER BY name LIMIT 200", [userId]);
    const { rows: planRows } = await pool.query("SELECT p.slug FROM chefox.subscriptions s JOIN chefox.plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>now() ORDER BY s.created_at DESC LIMIT 1", [userId]);
    const { rows: settingsRows } = await pool.query("SELECT delivery_fee_bdt,free_delivery_threshold_bdt FROM chefox.store_settings WHERE user_id=$1 LIMIT 1", [userId]);
    res.json({
      products: rows,
      planSlug: planRows[0]?.slug || null,
      storeSettings: settingsRows[0] || { delivery_fee_bdt: 0, free_delivery_threshold_bdt: null },
    });
  } catch (error) {
    console.error("Internal product lookup failed:", error.message);
    fail(res, 500, "Could not load customer products");
  }
});

app.post("/internal/tenant/send-message", async (req, res) => {
  if (!hasValidInternalKey(req)) return fail(res, 401, "Unauthorized");
  const pageRecordId = String(req.body?.pageRecordId || "");
  const senderId = String(req.body?.senderId || "");
  const messageText = String(req.body?.text || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(pageRecordId) || !/^\d{5,30}$/.test(senderId) || !messageText || messageText.length > 2000) {
    return fail(res, 400, "Invalid Messenger reply");
  }
  try {
    const { rows } = await pool.query(
      "SELECT p.page_id,s.access_token_ciphertext,s.access_token_iv,s.access_token_auth_tag FROM chefox.facebook_pages p JOIN chefox.facebook_page_secrets s ON s.page_id=p.id WHERE p.id=$1 AND p.status IN ('connected','automation_active') AND p.webhook_subscribed=true AND EXISTS (SELECT 1 FROM chefox.subscriptions sub WHERE sub.user_id=p.user_id AND sub.status='active' AND sub.current_period_end>now())",
      [pageRecordId],
    );
    if (!rows[0]) return fail(res, 404, "Connected Facebook Page not found");
    const accessToken = decryptFacebookToken(rows[0]);
    const sendUrl = new URL("https://graph.facebook.com/" + facebookGraphVersion + "/" + rows[0].page_id + "/messages");
    const proof = facebookAppSecretProof(accessToken);
    if (proof) sendUrl.searchParams.set("appsecret_proof",proof);
    const response = await fetch(sendUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
      body: JSON.stringify({ recipient: { id: senderId }, messaging_type: "RESPONSE", message: { text: messageText } }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      console.error("Messenger send failed:", data.error?.code || response.status);
      return fail(res, 502, "Facebook could not send the reply");
    }
    res.json({ success: true });
  } catch (error) {
    console.error("Internal Messenger send failed:", error.message);
    fail(res, 500, "Could not send Messenger reply");
  }
});
app.post("/internal/tenant/conversation/get", async (req, res) => {
  if (!hasValidInternalKey(req)) return fail(res, 401, "Unauthorized");
  const userId = String(req.body?.userId || "");
  const pageRecordId = String(req.body?.pageRecordId || "");
  const senderId = String(req.body?.senderId || "");
  if (!/^[0-9a-f-]{36}$/i.test(userId) || !/^[0-9a-f-]{36}$/i.test(pageRecordId) || !/^\d{5,30}$/.test(senderId)) return fail(res, 400, "Invalid conversation key");
  try {
    const { rows } = await pool.query("SELECT context FROM chefox.messenger_conversations WHERE user_id=$1 AND page_record_id=$2 AND sender_id=$3", [userId,pageRecordId,senderId]);
    res.json({ context: rows[0]?.context || {} });
  } catch (error) {
    console.error("Conversation lookup failed:", error.message);
    fail(res, 500, "Could not load conversation");
  }
});

app.post("/internal/tenant/conversation/save", async (req, res) => {
  if (!hasValidInternalKey(req)) return fail(res, 401, "Unauthorized");
  const userId = String(req.body?.userId || "");
  const pageRecordId = String(req.body?.pageRecordId || "");
  const senderId = String(req.body?.senderId || "");
  const context = req.body?.context;
  if (!/^[0-9a-f-]{36}$/i.test(userId) || !/^[0-9a-f-]{36}$/i.test(pageRecordId) || !/^\d{5,30}$/.test(senderId) || !context || typeof context !== "object" || Array.isArray(context)) return fail(res, 400, "Invalid conversation context");
  if (Buffer.byteLength(JSON.stringify(context), "utf8") > 12000) return fail(res, 413, "Conversation context is too large");
  try {
    const { rows } = await pool.query("INSERT INTO chefox.messenger_conversations(user_id,page_record_id,sender_id,context) SELECT $1,$2,$3,$4::jsonb WHERE EXISTS (SELECT 1 FROM chefox.facebook_pages WHERE id=$2 AND user_id=$1) ON CONFLICT(page_record_id,sender_id) DO UPDATE SET context=EXCLUDED.context,updated_at=now() WHERE chefox.messenger_conversations.user_id=EXCLUDED.user_id RETURNING id", [userId,pageRecordId,senderId,JSON.stringify(context)]);
    if (!rows[0]) return fail(res, 404, "Connected Page not found");
    res.json({ success: true });
  } catch (error) {
    console.error("Conversation save failed:", error.message);
    fail(res, 500, "Could not save conversation");
  }
});

app.post("/internal/tenant/orders", async (req, res) => {
  if (!hasValidInternalKey(req)) return fail(res, 401, "Unauthorized");
  const userId = String(req.body?.userId || "");
  const pageRecordId = String(req.body?.pageRecordId || "");
  const senderId = String(req.body?.senderId || "");
  const sourceMessageId = String(req.body?.sourceMessageId || "");
  const customerName = String(req.body?.customerName || "").trim();
  const customerPhone = normalizePhone(req.body?.customerPhone);
  const deliveryAddress = String(req.body?.deliveryAddress || "").trim();
  const confirmationMessage = String(req.body?.confirmationMessage || "").trim().toLowerCase();
  const explicitlyConfirmed = /^(?:yes|yeah|yep|ok(?:ay)?|confirm(?:ed)?|go ahead|place (?:the )?order|হ্যাঁ|জি|জ্বি|ঠিক আছে|নিশ্চিত|কনফার্ম)(?:[\s,!.?।]|$)/iu.test(confirmationMessage);
  if (!explicitlyConfirmed) return fail(res, 409, "Customer confirmation is required before creating a Messenger order");
  // Delivery fees are calculated server-side from merchant settings, never from AI input.
  let deliveryFee = 0;
  const rawItems = req.body?.items;
  if (!/^[0-9a-f-]{36}$/i.test(userId) || !/^[0-9a-f-]{36}$/i.test(pageRecordId) || !/^\d{5,30}$/.test(senderId) || !sourceMessageId || sourceMessageId.length > 200) return fail(res, 400, "Invalid customer, Page or message ID");
  if (!customerName || customerName.length > 120 || !/^01[3-9][0-9]{8}$/.test(customerPhone) || deliveryAddress.length < 5 || deliveryAddress.length > 500) return fail(res, 400, "Customer name, Bangladesh mobile and delivery address are required");
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0 || !Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 30) return fail(res, 400, "Invalid order details");
  const quantities = new Map();
  for (const item of rawItems) {
    const productId = String(item?.productId || "");
    const quantity = Number(item?.quantity);
    if (!/^[0-9a-f-]{36}$/i.test(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000) return fail(res, 400, "Invalid order item");
    quantities.set(productId,(quantities.get(productId)||0)+quantity);
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: pageRows } = await client.query("SELECT id FROM chefox.facebook_pages WHERE id=$1 AND user_id=$2 AND status IN ('connected','automation_active') AND webhook_subscribed=true FOR UPDATE", [pageRecordId,userId]);
    if (!pageRows[0]) { await client.query("ROLLBACK"); return fail(res, 404, "Connected Facebook Page not found"); }
    // A duplicate delivery may have passed the first idempotency lookup while
    // another transaction was still creating the order. The Page row lock
    // serializes same-Page order creation; recheck after acquiring it so the
    // retry returns the existing order instead of falling through to a
    // conflict with an empty INSERT ... RETURNING result.
    const { rows: concurrentExistingOrders } = await client.query("SELECT id,order_number,status,channel,subtotal,delivery_fee,total,created_at FROM chefox.orders WHERE user_id=$1 AND source_message_id=$2 LIMIT 1", [userId,sourceMessageId]);
    if (concurrentExistingOrders[0]) {
      await client.query("COMMIT");
      return res.status(200).json({ order: concurrentExistingOrders[0], duplicate: true });
    }
    const { rows: activeSubscriptions } = await client.query("SELECT p.slug FROM chefox.subscriptions s JOIN chefox.plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>now() ORDER BY s.created_at DESC LIMIT 1", [userId]);
    if (!activeSubscriptions[0]) { await client.query("ROLLBACK"); return fail(res, 403, "Customer subscription is not active"); }
    if (activeSubscriptions[0].slug === "starter") { await client.query("ROLLBACK"); return fail(res, 403, "Messenger order automation requires the Business or Premium package"); }
    const { rows: conversationRows } = await client.query(
      "SELECT context FROM chefox.messenger_conversations WHERE user_id=$1 AND page_record_id=$2 AND sender_id=$3 FOR UPDATE",
      [userId,pageRecordId,senderId],
    );
    const pendingOrder = conversationRows[0]?.context?.pendingOrder;
    const pendingItems = Array.isArray(pendingOrder?.items) ? pendingOrder.items : [];
    const pendingQuantities = new Map();
    const pendingPrices = new Map();
    for (const item of pendingItems) {
      const productId = String(item?.productId || "");
      const quantity = Number(item?.quantity);
      const unitPrice = Number(item?.unitPrice);
      if (!productId || !Number.isInteger(quantity) || quantity < 1 || !Number.isFinite(unitPrice) || unitPrice < 0) continue;
      pendingQuantities.set(productId,(pendingQuantities.get(productId)||0)+quantity);
      pendingPrices.set(productId,unitPrice);
    }
    const requestedEntries = [...quantities.entries()].sort(([a],[b]) => a.localeCompare(b));
    const pendingEntries = [...pendingQuantities.entries()].sort(([a],[b]) => a.localeCompare(b));
    const sameItems = requestedEntries.length === pendingEntries.length && requestedEntries.every(([id,qty],index) => pendingEntries[index]?.[0] === id && pendingEntries[index]?.[1] === qty);
    const sameCustomer = pendingOrder
      && String(pendingOrder.customerName || "").trim().toLowerCase() === customerName.toLowerCase()
      && normalizePhone(pendingOrder.customerPhone) === normalizePhone(customerPhone)
      && String(pendingOrder.deliveryAddress || "").trim().toLowerCase() === deliveryAddress.toLowerCase();
    if (!sameCustomer || !sameItems) {
      await client.query("ROLLBACK");
      return fail(res, 409, "A matching customer-confirmed pending order was not found. Ask the customer to review and confirm the latest order details.");
    }
    const productIds = [...quantities.keys()];
    const { rows: catalog } = await client.query("SELECT id,name,sku,price,cost_price,stock FROM chefox.products WHERE user_id=$1 AND active=true AND id=ANY($2::uuid[]) FOR UPDATE", [userId,productIds]);
    if (catalog.length !== productIds.length) { await client.query("ROLLBACK"); return fail(res, 400, "One or more products are unavailable"); }
    const productMap = new Map(catalog.map((product) => [product.id,product]));
    const lines = [];
    let subtotal = 0;
    for (const [productId,quantity] of quantities) {
      const product = productMap.get(productId);
      if (product.stock < quantity) { await client.query("ROLLBACK"); return fail(res, 409, "Insufficient stock for " + product.name); }
      const unitPrice = Number(product.price);
      const lineTotal = Number((unitPrice * quantity).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));
      lines.push({ product,quantity,unitPrice,unitCost:Number(product.cost_price || 0),lineTotal });
    }
    const { rows: storeSettings } = await client.query("SELECT delivery_fee_bdt,free_delivery_threshold_bdt FROM chefox.store_settings WHERE user_id=$1", [userId]);
    const configuredFee = Number(storeSettings[0]?.delivery_fee_bdt || 0);
    const freeThreshold = storeSettings[0]?.free_delivery_threshold_bdt === null || storeSettings[0]?.free_delivery_threshold_bdt === undefined ? null : Number(storeSettings[0].free_delivery_threshold_bdt);
    deliveryFee = freeThreshold !== null && subtotal >= freeThreshold ? 0 : configuredFee;
    const total = Number((subtotal + deliveryFee).toFixed(2));
    const quoteMatches = lines.every((line) => pendingPrices.get(line.product.id) === line.unitPrice)
      && Number(pendingOrder?.subtotal) === subtotal
      && Number(pendingOrder?.deliveryFee) === deliveryFee
      && Number(pendingOrder?.total) === total;
    if (!quoteMatches) {
      await client.query("ROLLBACK");
      return fail(res, 409, "Product prices or delivery fees changed. Ask the customer to review the updated order total and confirm again.");
    }
    const orderNumber = "CF-" + randomUUID().slice(0,8).toUpperCase();
    const { rows: orderRows } = await client.query("INSERT INTO chefox.orders(user_id,order_number,customer_name,customer_phone,delivery_address,channel,subtotal,delivery_fee,total,notes,source_message_id) VALUES($1,$2,$3,$4,$5,'messenger',$6,$7,$8,'Created from Messenger automation',$9) ON CONFLICT (source_message_id) WHERE source_message_id IS NOT NULL DO NOTHING RETURNING id,order_number,status,channel,subtotal,delivery_fee,total,created_at", [userId,orderNumber,customerName,customerPhone,deliveryAddress,subtotal,deliveryFee,total,sourceMessageId]);
    const order = orderRows[0];
    for (const line of lines) {
      await client.query("INSERT INTO chefox.order_items(order_id,product_id,product_name,sku,unit_price,unit_cost,quantity,line_total) VALUES($1,$2,$3,$4,$5,$6,$7,$8)", [order.id,line.product.id,line.product.name,line.product.sku,line.unitPrice,line.unitCost,line.quantity,line.lineTotal]);
      await client.query("UPDATE chefox.products SET stock=stock-$1,updated_at=now() WHERE id=$2 AND user_id=$3", [line.quantity,line.product.id,userId]);
    }
    await client.query("UPDATE chefox.messenger_conversations SET context=context-'pendingOrder',updated_at=now() WHERE user_id=$1 AND page_record_id=$2 AND sender_id=$3", [userId,pageRecordId,senderId]);
    await client.query("COMMIT");
    res.status(201).json({ order });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Messenger order creation failed:", error.message);
    fail(res, 500, "Could not create Messenger order");
  } finally {
    client.release();
  }
});

app.use((_req, res) => fail(res, 404, "Not found"));
const currentDir = dirname(fileURLToPath(import.meta.url));
async function runMigrations() {
  const migrationDir = resolve(currentDir, "../migrations");
  const migrationFiles = (await readdir(migrationDir))
    .filter((name) => /^\d+_[a-z0-9_-]+\.sql$/.test(name))
    .sort();
  const client = await pool.connect();
  let lockAcquired = false;
  try {
    // Serialize migration execution across API replicas.
    await client.query("SELECT pg_advisory_lock(hashtext('chefox-api-migrations'))");
    lockAcquired = true;
    await client.query("BEGIN");
    await client.query("CREATE SCHEMA IF NOT EXISTS chefox");
    await client.query(`CREATE TABLE IF NOT EXISTS chefox.schema_migrations (
      version text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    await client.query("COMMIT");

    for (const fileName of migrationFiles) {
      const version = fileName.replace(/\.sql$/, "");
      const migrationSql = await readFile(resolve(migrationDir, fileName), "utf8");
      await client.query("BEGIN");
      try {
        const { rows } = await client.query(
          "SELECT version FROM chefox.schema_migrations WHERE version=$1",
          [version],
        );
        if (rows.length === 0) {
          await client.query(migrationSql);
          await client.query(
            "INSERT INTO chefox.schema_migrations(version) VALUES($1)",
            [version],
          );
          console.log("Applied database migration " + version);
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      }
    }
  } finally {
    if (lockAcquired) {
      await client.query("SELECT pg_advisory_unlock(hashtext('chefox-api-migrations'))").catch(() => {});
    }
    client.release();
  }
}

async function start() {
  try {
    if (!jwtSecret || jwtSecret.length < 32) {
      throw new Error("JWT_SECRET must be configured with at least 32 characters before the API can start");
    }
    await runMigrations();
    console.log("Chefox PostgreSQL schema is ready");
    app.listen(port, "0.0.0.0", () => console.log("Chefox API listening on port " + port));
  } catch (error) {
    console.error("Chefox API startup failed:", error);
    await pool.end();
    process.exit(1);
  }
}
void start();
process.on("SIGTERM", async () => { await pool.end(); process.exit(0); });
