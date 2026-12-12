import express from "express";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import pg from "pg";
import {
  randomBytes, scrypt as scryptCallback, timingSafeEqual,
  createHmac,
} from "node:crypto";
import { promisify } from "node:util";

const app = express();
const port = Number(process.env.PORT || 3001);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const scrypt = promisify(scryptCallback);
const jwtSecret = process.env.JWT_SECRET;
const allowedOrigins = (process.env.CORS_ORIGINS || "").split(",").map((v) => v.trim()).filter(Boolean);
const sessionCookieName = "chefox_session";
const cookieSecure = process.env.COOKIE_SECURE !== "false";

app.disable("x-powered-by");
// Nginx is the single trusted reverse proxy in front of this API.
app.set("trust proxy", 1);
app.use(express.json({ limit: "32kb" }));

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
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

function fail(res, status, message) { return res.status(status).json({ error: message }); }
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
  const payload = Buffer.from(JSON.stringify({ sub: user.id, email: user.email, role: user.role, iat: now, exp: now + 60 * 60 * 24 * 7 })).toString("base64url");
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
        !Number.isInteger(payload.iat) || payload.iat > now + 60) return null;
    return payload;
  } catch { return null; }
}
function auth(req, res, next) {
  const token = readCookie(req, sessionCookieName);
  const payload = verifyToken(token);
  if (!payload) return fail(res, 401, "Please log in to continue");
  // Cookie-authenticated writes must originate from one of the explicitly
  // allowed frontend origins to prevent cross-site request forgery.
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      (!req.headers.origin || !allowedOrigins.includes(req.headers.origin))) {
    return fail(res, 403, "Request origin could not be verified");
  }
  req.user = payload;
  next();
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
  if (fullName.length < 2 || fullName.length > 80) return fail(res, 400, "Enter your full name");
  if (!/^[a-z0-9_]{3,24}$/.test(username)) return fail(res, 400, "Username must be 3–24 lowercase letters, numbers or underscores");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return fail(res, 400, "Enter a valid email address");
  if (password.length < 8 || password.length > 200) return fail(res, 400, "Password must be at least 8 characters");
  try {
    const hash = await passwordHash(password);
    // Public signup must never grant administrator privileges based on an email address.
    const role = "user";
    const { rows } = await pool.query(
      "INSERT INTO chefox.users(full_name,username,email,password_hash,role) VALUES($1,$2,$3,$4,$5) RETURNING id,full_name,username,email,role,created_at",
      [fullName, username, email, hash, role],
    );
    const user = rows[0];
    setSessionCookie(res, signToken(user));
    res.status(201).json({ user });
  } catch (error) {
    if (error.code === "23505") return fail(res, 409, "That username or email is already registered");
    console.error(error); fail(res, 500, "Could not create your account");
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
      "SELECT id,full_name,username,email,role,password_hash,created_at FROM chefox.users WHERE email=$1 OR username=$1 LIMIT 1",
      [identifier],
    );
    const user = rows[0];
    if (!user || !(await passwordMatches(password, user.password_hash))) return fail(res, 401, "Invalid username/email or password");
    delete user.password_hash;
    setSessionCookie(res, signToken(user));
    res.json({ user });
  } catch (error) { console.error(error); fail(res, 500, "Could not log in"); }
});

app.post("/api/auth/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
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
    const [profile, subscriptions, pages, plans] = await Promise.all([
      pool.query("SELECT id,full_name,username,email,created_at FROM chefox.users WHERE id=$1", [userId]),
      pool.query("SELECT s.id,s.billing_cycle,s.amount_bdt,s.payment_method,s.sender_number,s.transaction_id,s.status,s.admin_note,s.created_at,json_build_object('name',p.name,'slug',p.slug) AS plans FROM chefox.subscriptions s JOIN chefox.plans p ON p.id=s.plan_id WHERE s.user_id=$1 ORDER BY s.created_at DESC LIMIT 30", [userId]),
      pool.query("SELECT id,page_id,page_name,page_url,status,connected_at FROM chefox.facebook_pages WHERE user_id=$1 ORDER BY connected_at DESC LIMIT 30", [userId]),
      pool.query("SELECT id,slug,name,monthly_price_bdt,yearly_price_bdt FROM chefox.plans WHERE active=true ORDER BY monthly_price_bdt"),
    ]);
    res.json({ profile: profile.rows[0], subscriptions: subscriptions.rows, pages: pages.rows, plans: plans.rows, isAdmin: req.user.role === "admin" });
  } catch (error) { console.error(error); fail(res, 500, "Could not load account overview"); }
});

app.post("/api/subscriptions", auth, async (req, res) => {
  const { planId, billingCycle, paymentMethod, senderNumber, transactionId } = req.body || {};
  if (!/^[0-9a-f-]{36}$/i.test(String(planId || ""))) return fail(res, 400, "Choose a valid package");
  if (!["monthly","yearly"].includes(billingCycle)) return fail(res, 400, "Choose a billing cycle");
  if (!["bkash","nagad"].includes(paymentMethod)) return fail(res, 400, "Choose bKash or Nagad");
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

app.get("/api/admin/overview", auth, admin, async (_req, res) => {
  try {
    const [profiles, subscriptions, pages] = await Promise.all([
      pool.query("SELECT id,full_name,username,email,created_at FROM chefox.users ORDER BY created_at DESC LIMIT 100"),
      pool.query("SELECT s.id,s.user_id,s.billing_cycle,s.amount_bdt,s.payment_method,s.sender_number,s.transaction_id,s.status,s.admin_note,s.created_at,json_build_object('name',p.name,'slug',p.slug) AS plans FROM chefox.subscriptions s JOIN chefox.plans p ON p.id=s.plan_id ORDER BY s.created_at DESC LIMIT 100"),
      pool.query("SELECT id,user_id,page_id,page_name,page_url,status,connected_at FROM chefox.facebook_pages ORDER BY connected_at DESC LIMIT 100"),
    ]);
    res.json({ forbidden: false, profiles: profiles.rows, subscriptions: subscriptions.rows, pages: pages.rows });
  } catch (error) { console.error(error); fail(res, 500, "Could not load admin overview"); }
});

app.patch("/api/admin/subscriptions/:id", auth, admin, async (req, res) => {
  const { status, adminNote = "" } = req.body || {};
  if (!["active","rejected"].includes(status)) return fail(res, 400, "Invalid subscription status");
  if (String(adminNote).length > 300) return fail(res, 400, "Admin note is too long");
  try {
    const { rowCount } = await pool.query(
      "UPDATE chefox.subscriptions SET status=$1,admin_note=$2,reviewed_at=now() WHERE id=$3",
      [status, String(adminNote).trim() || null, req.params.id],
    );
    if (!rowCount) return fail(res, 404, "Subscription not found");
    res.json({ success: true });
  } catch (error) { console.error(error); fail(res, 500, "Could not review payment"); }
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

app.use((_req, res) => fail(res, 404, "Not found"));
const currentDir = dirname(fileURLToPath(import.meta.url));
async function runMigrations() {
  const migrationPath = resolve(currentDir, "../migrations/001_chefox_core.sql");
  const migrationSql = await readFile(migrationPath, "utf8");
  const client = await pool.connect();
  let lockAcquired = false;
  try {
    // A session-level advisory lock prevents two API replicas from applying
    // the same schema migration concurrently.
    await client.query("SELECT pg_advisory_lock(hashtext('chefox-api-migrations'))");
    lockAcquired = true;
    await client.query("BEGIN");
    await client.query("CREATE SCHEMA IF NOT EXISTS chefox");
    await client.query(`CREATE TABLE IF NOT EXISTS chefox.schema_migrations (
      version text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    const { rows } = await client.query(
      "SELECT version FROM chefox.schema_migrations WHERE version=$1",
      ["001_chefox_core"],
    );
    if (rows.length === 0) {
      await client.query(migrationSql);
      await client.query(
        "INSERT INTO chefox.schema_migrations(version) VALUES($1)",
        ["001_chefox_core"],
      );
      console.log("Applied database migration 001_chefox_core");
    } else {
      console.log("Database migration 001_chefox_core already applied");
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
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
