// Netlify Functions v2 Cache-Buster Build: 1796152343
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

// Load local .env if present (never committed to git)
try {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
      }
    }
  }
} catch {}

// Dynamic runtime env reader (supports Netlify Functions v2 Netlify.env.get(), Vercel, and Node process.env)
function readEnv(key, fallback = '') {
  const clean = (val) => String(val).trim().replace(/^["']|["']$/g, '').trim();
  try {
    if (typeof globalThis.Netlify !== 'undefined' && globalThis.Netlify?.env?.get) {
      const v = globalThis.Netlify.env.get(key);
      if (v !== undefined && v !== null && clean(v) !== '') return clean(v);
    }
  } catch {}
  try {
    if (typeof process !== 'undefined' && process.env && process.env[key]) {
      const v = clean(process.env[key]);
      if (v !== '') return v;
    }
  } catch {}
  return fallback;
}

const getAdminUsername = () => readEnv('ADMIN_USERNAME');
const getAdminPassword = () => readEnv('ADMIN_PASSWORD');
const getJwtSecret = () => readEnv('JWT_SECRET');
const getOwnerName = () => readEnv('OWNER_NAME', 'Sajid');
const getOwnerWhatsapp = () => readEnv('OWNER_WHATSAPP');
const getSupabaseUrl = () => readEnv('SUPABASE_URL');
const getSupabaseKey = () => readEnv('SUPABASE_SERVICE_ROLE_KEY');
const isProdRuntime = () =>
  readEnv('NODE_ENV') === 'production' || Boolean(readEnv('VERCEL')) || Boolean(readEnv('NETLIFY'));

// Server-side per-IP rate limiting (un-tamperable by client)
const rateStore = new Map();
function checkRateLimit(ip, bucket, maxReq, windowMs) {
  const key = `${bucket}:${String(ip || 'unknown').split(',')[0].trim()}`;
  const now = Date.now();
  const hits = (rateStore.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= maxReq) return false;
  hits.push(now);
  rateStore.set(key, hits);
  return true;
}

// Constant-time string compare (prevents timing attacks on admin credentials)
function safeCompare(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

// Secure password hashing (Node built-in scrypt + 16-byte random salt)
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

// Signed HMAC-SHA256 tokens (ALWAYS verified — never decoded without signature check)
function getSigningKey() {
  const secret = getJwtSecret();
  if (!secret || secret.length < 32) {
    throw new Error('Server misconfigured: JWT_SECRET (min 32 chars) must be set in environment variables.');
  }
  return secret;
}

function signToken(payload, ttlSec = 86400 * 7) {
  const secret = getSigningKey();
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec };
  const b64 = Buffer.from(JSON.stringify(body)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(b64).digest('base64url');
  return `${b64}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  let secret;
  try {
    secret = getSigningKey();
  } catch {
    return null;
  }
  const [b64, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', secret).update(b64).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const map = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      map[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  });
  return map;
}

function buildCookie(name, value, maxAgeSec) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isProdRuntime()) parts.push('Secure');
  return parts.join('; ');
}

function makeLicenseKey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'MS-KEY-';
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i++) out += chars[bytes[i] % chars.length];
  return out;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function isValidMachineCode(code) {
  return /^MS-USER-[A-F0-9]{8}$/.test(String(code || '').trim());
}

// ============================================================================
// STORAGE ADAPTER (Supabase PostgreSQL in Production OR Local JSON DB on PC)
// ============================================================================
// Use writable os.tmpdir() (/tmp) on Netlify/Vercel read-only serverless filesystems; local server/data on PC!
let memoryDb = null;
function getLocalDbPath() {
  if (isProdRuntime() || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY || process.env.VERCEL) {
    return path.join(os.tmpdir(), 'motion-sajid-db.json');
  }
  return path.resolve(process.cwd(), 'server', 'data', 'db.json');
}

function readLocalDb() {
  try {
    const dbPath = getLocalDbPath();
    if (fs.existsSync(dbPath)) {
      memoryDb = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
      return memoryDb;
    }
  } catch {}
  if (memoryDb) return memoryDb;
  memoryDb = {
    users: [],
    devices: [],
    ownerConfig: { ownerName: getOwnerName(), ownerWhatsapp: getOwnerWhatsapp() },
  };
  return memoryDb;
}

function writeLocalDb(db) {
  memoryDb = db;
  try {
    const dbPath = getLocalDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const tmp = dbPath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmp, dbPath);
  } catch {
    // Keep in-memory state if filesystem is read-only (configure Supabase for permanent cloud storage)
  }
}

async function sbFetch(table, query = '', method = 'GET', body = undefined) {
  const res = await fetch(`${getSupabaseUrl()}/rest/v1/${table}${query}`, {
    method,
    headers: {
      apikey: getSupabaseKey(),
      Authorization: `Bearer ${getSupabaseKey()}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Database operation failed (${res.status})`);
  return res.status === 204 ? [] : await res.json();
}

const useSupabase = () => Boolean(getSupabaseUrl() && getSupabaseKey());

const store = {
  async getOwnerConfig() {
    if (useSupabase()) {
      const rows = await sbFetch('ms_settings', '?id=eq.owner&select=owner_name,owner_whatsapp');
      if (rows[0]) return { ownerName: rows[0].owner_name, ownerWhatsapp: rows[0].owner_whatsapp };
      return { ownerName: getOwnerName(), ownerWhatsapp: getOwnerWhatsapp() };
    }
    return readLocalDb().ownerConfig || { ownerName: getOwnerName(), ownerWhatsapp: getOwnerWhatsapp() };
  },
  async saveOwnerConfig(cfg) {
    if (useSupabase()) {
      await sbFetch('ms_settings?on_conflict=id', '', 'POST', {
        id: 'owner',
        owner_name: cfg.ownerName,
        owner_whatsapp: cfg.ownerWhatsapp,
      });
      return;
    }
    const db = readLocalDb();
    db.ownerConfig = cfg;
    writeLocalDb(db);
  },
  async listUsers() {
    if (useSupabase()) {
      const rows = await sbFetch('ms_users', '?select=id,name,email,whatsapp,license_key,status,machine_code,created_at&order=created_at.desc');
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        whatsapp: r.whatsapp,
        licenseKey: r.license_key,
        status: r.status,
        machineCode: r.machine_code,
        createdAt: r.created_at,
      }));
    }
    return readLocalDb().users.map(({ passwordHash, ...safe }) => safe);
  },
  async findUserByIdentifier(identifier) {
    const idLower = identifier.toLowerCase();
    if (useSupabase()) {
      const rows = await sbFetch('ms_users', '?select=id,name,email,whatsapp,password_hash,license_key,status,machine_code');
      const r = rows.find(
        (u) => u.email.toLowerCase() === idLower || u.license_key.toLowerCase() === idLower
      );
      if (!r) return null;
      return {
        id: r.id,
        name: r.name,
        email: r.email,
        whatsapp: r.whatsapp,
        passwordHash: r.password_hash,
        licenseKey: r.license_key,
        status: r.status,
        machineCode: r.machine_code,
      };
    }
    return (
      readLocalDb().users.find(
        (u) => u.email.toLowerCase() === idLower || u.licenseKey.toLowerCase() === idLower
      ) || null
    );
  },
  async createUser(u) {
    if (useSupabase()) {
      await sbFetch('ms_users', '', 'POST', {
        id: u.id,
        name: u.name,
        email: u.email,
        whatsapp: u.whatsapp,
        password_hash: u.passwordHash,
        license_key: u.licenseKey,
        status: u.status,
        machine_code: u.machineCode || null,
      });
      return;
    }
    const db = readLocalDb();
    db.users.unshift(u);
    writeLocalDb(db);
  },
  async updateUserStatus(id, status) {
    if (useSupabase()) {
      await sbFetch(`ms_users?id=eq.${encodeURIComponent(id)}`, '', 'PATCH', { status });
      return;
    }
    const db = readLocalDb();
    db.users = db.users.map((u) => (u.id === id ? { ...u, status } : u));
    writeLocalDb(db);
  },
  async deleteUser(id) {
    if (useSupabase()) {
      await sbFetch(`ms_users?id=eq.${encodeURIComponent(id)}`, '', 'DELETE');
      return;
    }
    const db = readLocalDb();
    db.users = db.users.filter((u) => u.id !== id);
    writeLocalDb(db);
  },
  async listDevices() {
    if (useSupabase()) {
      const rows = await sbFetch('ms_devices', '?select=id,name,email,whatsapp,machine_code,status,created_at&order=created_at.desc');
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        whatsapp: r.whatsapp,
        machineCode: r.machine_code,
        status: r.status,
        createdAt: r.created_at,
      }));
    }
    return readLocalDb().devices;
  },
  async getDeviceByMachineCode(code) {
    if (useSupabase()) {
      const rows = await sbFetch('ms_devices', `?machine_code=eq.${encodeURIComponent(code)}&select=id,name,email,whatsapp,machine_code,status`);
      if (!rows[0]) return null;
      const r = rows[0];
      return { id: r.id, name: r.name, email: r.email, whatsapp: r.whatsapp, machineCode: r.machine_code, status: r.status };
    }
    return readLocalDb().devices.find((d) => d.machineCode === code) || null;
  },
  async upsertDevice(dev) {
    if (useSupabase()) {
      const existing = await this.getDeviceByMachineCode(dev.machineCode);
      if (existing) {
        await sbFetch(`ms_devices?id=eq.${encodeURIComponent(existing.id)}`, '', 'PATCH', {
          name: dev.name,
          email: dev.email,
          whatsapp: dev.whatsapp,
        });
      } else {
        await sbFetch('ms_devices', '', 'POST', {
          id: dev.id,
          name: dev.name,
          email: dev.email,
          whatsapp: dev.whatsapp,
          machine_code: dev.machineCode,
          status: dev.status,
        });
      }
      return;
    }
    const db = readLocalDb();
    const idx = db.devices.findIndex((d) => d.machineCode === dev.machineCode);
    if (idx >= 0) db.devices[idx] = { ...db.devices[idx], name: dev.name, email: dev.email, whatsapp: dev.whatsapp };
    else db.devices.unshift(dev);
    writeLocalDb(db);
  },
  async updateDeviceStatus(id, status) {
    if (useSupabase()) {
      await sbFetch(`ms_devices?id=eq.${encodeURIComponent(id)}`, '', 'PATCH', { status });
      return;
    }
    const db = readLocalDb();
    db.devices = db.devices.map((d) => (d.id === id ? { ...d, status } : d));
    writeLocalDb(db);
  },
  async deleteDevice(id) {
    if (useSupabase()) {
      await sbFetch(`ms_devices?id=eq.${encodeURIComponent(id)}`, '', 'DELETE');
      return;
    }
    const db = readLocalDb();
    db.devices = db.devices.filter((d) => d.id !== id);
    writeLocalDb(db);
  },
};

function requireAdmin(req) {
  const cookies = parseCookies(req);
  const payload = verifyToken(cookies.ms_admin_session);
  return payload && payload.role === 'owner' ? payload : null;
}

function getAuthenticatedUser(req) {
  const cookies = parseCookies(req);
  const payload = verifyToken(cookies.ms_user_session);
  return payload && payload.role === 'user' ? payload : null;
}

export async function handleApiRequest(req, res, parsedBody = {}) {
  const url = new URL(req.url || '/', 'http://localhost');
  const rewrittenPath = url.searchParams.get('__path');
  const pathname = rewrittenPath
    ? (rewrittenPath.startsWith('/api/') ? rewrittenPath : `/api/${rewrittenPath.replace(/^\/+/, '')}`)
    : url.pathname.replace(/^\/.netlify\/functions\/api/, '/api');
  const method = (req.method || 'GET').toUpperCase();
  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local';

  const send = (status, data, extraCookies = []) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    if (extraCookies.length > 0) {
      res.setHeader('Set-Cookie', extraCookies);
    }
    res.end(JSON.stringify(data));
  };

  try {
    // Session Check Endpoints
    if (pathname === '/api/auth/me' && method === 'GET') {
      const u = getAuthenticatedUser(req);
      if (!u) return send(200, { authenticated: false });
      return send(200, { authenticated: true, user: { name: u.name, email: u.email } });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      return send(200, { ok: true }, [buildCookie('ms_user_session', '', 0)]);
    }

    if (pathname === '/api/admin/me' && method === 'GET') {
      return send(200, { authenticated: Boolean(requireAdmin(req)) });
    }

    if (pathname === '/api/admin/logout' && method === 'POST') {
      return send(200, { ok: true }, [buildCookie('ms_admin_session', '', 0)]);
    }

    // 1. Check Device Activation Status
    if (pathname === '/api/device/status' && method === 'GET') {
      const code = String(url.searchParams.get('machineCode') || '').trim();
      const ownerConfig = await store.getOwnerConfig();
      if (!isValidMachineCode(code)) return send(200, { status: 'unregistered', ownerConfig });
      const dev = await store.getDeviceByMachineCode(code);
      if (dev) return send(200, { status: dev.status, name: dev.name, ownerConfig });
      return send(200, { status: 'unregistered', ownerConfig });
    }

    // 2. Submit Device Activation Request (Rate-limited, mass-assignment-safe -> ALWAYS status: 'pending')
    if (pathname === '/api/device/request' && method === 'POST') {
      if (!checkRateLimit(ip, 'device-req', 6, 3600_000)) {
        return send(429, { error: 'Too many activation requests. Please try again later.' });
      }
      const { name, email, whatsapp, machineCode } = parsedBody;
      if (!name || !isValidEmail(email) || !whatsapp || !isValidMachineCode(machineCode)) {
        return send(400, { error: 'Valid name, email, WhatsApp number, and Machine Code are required.' });
      }
      await store.upsertDevice({
        id: `dev-${Date.now()}`,
        name: String(name).trim().slice(0, 120),
        email: String(email).trim().slice(0, 160),
        whatsapp: String(whatsapp).trim().slice(0, 40),
        machineCode: String(machineCode).trim(),
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      const ownerConfig = await store.getOwnerConfig();
      return send(200, { ok: true, ownerConfig });
    }

    // 3. Register User (Rate-limited, mass-assignment-safe -> ALWAYS status: 'pending')
    if (pathname === '/api/auth/register' && method === 'POST') {
      if (!checkRateLimit(ip, 'register', 5, 3600_000)) {
        return send(429, { error: 'Too many registration attempts. Please wait before retrying.' });
      }
      const { name, email, password, whatsapp, machineCode } = parsedBody;
      if (!name || !isValidEmail(email) || !whatsapp || !password || String(password).length < 6) {
        return send(400, { error: 'Valid name, email, WhatsApp, and password (min 6 chars) are required.' });
      }
      const existing = await store.findUserByIdentifier(String(email).trim());
      if (existing) return send(409, { error: 'This email is already registered.' });

      await store.createUser({
        id: `usr-${Date.now()}`,
        name: String(name).trim().slice(0, 120),
        email: String(email).trim().slice(0, 160),
        whatsapp: String(whatsapp).trim().slice(0, 40),
        passwordHash: hashPassword(password),
        licenseKey: makeLicenseKey(),
        status: 'pending',
        machineCode: isValidMachineCode(machineCode) ? String(machineCode).trim() : undefined,
        createdAt: new Date().toISOString(),
      });
      return send(201, { ok: true, message: 'Registration held pending owner approval.' });
    }

    // 4. User Login (5 attempts/min per IP + HttpOnly cookie)
    if (pathname === '/api/auth/login' && method === 'POST') {
      if (!checkRateLimit(ip, 'user-login', 5, 60_000)) {
        return send(429, { error: 'Too many login attempts. Please wait 1 minute.' });
      }
      const { identifier, password } = parsedBody;
      if (!identifier) return send(400, { error: 'Email or License Key is required.' });
      const user = await store.findUserByIdentifier(String(identifier).trim());
      if (!user) return send(401, { error: 'Invalid credentials or unregistered account.' });
      if (user.status === 'pending') {
        return send(403, { error: 'Your registration is still pending owner approval.' });
      }
      if (user.status === 'disapproved') {
        return send(403, { error: 'Your access has been revoked by the administrator.' });
      }
      const isKeyLogin = safeCompare(user.licenseKey.toLowerCase(), String(identifier).trim().toLowerCase());
      if (!isKeyLogin && !verifyPassword(password || '', user.passwordHash)) {
        return send(401, { error: 'Invalid credentials.' });
      }
      const token = signToken({ role: 'user', sub: user.id, name: user.name, email: user.email });
      return send(
        200,
        { ok: true, user: { name: user.name, email: user.email } },
        [buildCookie('ms_user_session', token, 86400 * 7)]
      );
    }

    // 5. Private Owner Admin Login (5 attempts/min per IP, env vars ONLY, HttpOnly cookie)
    if (pathname === '/api/admin/login' && method === 'POST') {
      if (!checkRateLimit(ip, 'admin-login', 5, 60_000)) {
        return send(429, { error: 'Too many admin login attempts. Please wait 1 minute.' });
      }
      const adminUser = getAdminUsername();
      const adminPass = getAdminPassword();
      const jwtSec = getJwtSecret();
      if (!adminUser || !adminPass || !jwtSec) {
        const missing = [];
        if (!adminUser) missing.push('ADMIN_USERNAME');
        if (!adminPass) missing.push('ADMIN_PASSWORD');
        if (!jwtSec) missing.push('JWT_SECRET');
        return send(503, {
          error: `Missing server environment variable(s) in Production context: ${missing.join(', ')}. Add them in Netlify -> Environment variables (for Production) and re-drop the ZIP.`,
        });
      }
      const { username, password } = parsedBody;
      if (!safeCompare(username, adminUser) || !safeCompare(password, adminPass)) {
        return send(401, { error: 'Invalid owner credentials.' });
      }
      const token = signToken({ role: 'owner', sub: adminUser }, 86400);
      return send(200, { ok: true }, [buildCookie('ms_admin_session', token, 86400)]);
    }

    // ---- Protected Owner Admin Routes (Strict HttpOnly Verified Cookie Check) ----
    if (pathname.startsWith('/api/admin/')) {
      if (!requireAdmin(req)) return send(401, { error: 'Owner authorization required.' });

      if (pathname === '/api/admin/overview' && method === 'GET') {
        const [users, devices, ownerConfig] = await Promise.all([
          store.listUsers(),
          store.listDevices(),
          store.getOwnerConfig(),
        ]);
        return send(200, { users, devices, ownerConfig });
      }

      if (pathname === '/api/admin/assign' && method === 'POST') {
        const { name, email, password, whatsapp, machineCode } = parsedBody;
        if (!name || !isValidEmail(email) || !password || String(password).length < 6) {
          return send(400, { error: 'Valid name, email, and password (min 6 chars) required.' });
        }
        await store.createUser({
          id: `usr-${Date.now()}`,
          name: String(name).trim().slice(0, 120),
          email: String(email).trim().slice(0, 160),
          whatsapp: String(whatsapp || '').trim().slice(0, 40),
          passwordHash: hashPassword(password),
          licenseKey: makeLicenseKey(),
          status: 'approved',
          machineCode: isValidMachineCode(machineCode) ? String(machineCode).trim() : undefined,
          createdAt: new Date().toISOString(),
        });
        if (isValidMachineCode(machineCode)) {
          await store.upsertDevice({
            id: `dev-${Date.now()}`,
            name: String(name).trim().slice(0, 120),
            email: String(email).trim().slice(0, 160),
            whatsapp: String(whatsapp || '').trim().slice(0, 40),
            machineCode: String(machineCode).trim(),
            status: 'approved',
            createdAt: new Date().toISOString(),
          });
        }
        return send(201, { ok: true });
      }

      if (pathname === '/api/admin/config' && method === 'POST') {
        await store.saveOwnerConfig({
          ownerName: String(parsedBody.ownerName || getOwnerName()).trim().slice(0, 80),
          ownerWhatsapp: String(parsedBody.ownerWhatsapp || getOwnerWhatsapp()).trim().slice(0, 40),
        });
        return send(200, { ok: true });
      }

      const userMatch = pathname.match(/^\/api\/admin\/users\/([a-zA-Z0-9_-]+)$/);
      if (userMatch) {
        const id = userMatch[1];
        if (method === 'DELETE') {
          await store.deleteUser(id);
          return send(200, { ok: true });
        }
        if (method === 'PATCH' && ['approved', 'disapproved', 'pending'].includes(parsedBody.status)) {
          await store.updateUserStatus(id, parsedBody.status);
          return send(200, { ok: true });
        }
      }

      const devMatch = pathname.match(/^\/api\/admin\/devices\/([a-zA-Z0-9_-]+)$/);
      if (devMatch) {
        const id = devMatch[1];
        if (method === 'DELETE') {
          await store.deleteDevice(id);
          return send(200, { ok: true });
        }
        if (method === 'PATCH' && ['approved', 'disapproved', 'pending'].includes(parsedBody.status)) {
          await store.updateDeviceStatus(id, parsedBody.status);
          return send(200, { ok: true });
        }
      }
    }

    return send(404, { error: 'Not found' });
  } catch {
    return send(500, { error: 'Internal server error' });
  }
}


export const config = {
  path: '/api/*',
};

export default async (request) => {
  let body = {};
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    try {
      body = await request.json();
    } catch {}
  }
  const headersObj = {};
  request.headers.forEach((v, k) => {
    headersObj[k.toLowerCase()] = v;
  });

  return await new Promise((resolve) => {
    const resHeaders = new Headers();
    const res = {
      statusCode: 200,
      setHeader(k, v) {
        if (Array.isArray(v)) v.forEach((item) => resHeaders.append(k, item));
        else resHeaders.set(k, String(v));
      },
      end(payload) {
        resolve(new Response(payload || '', { status: this.statusCode, headers: resHeaders }));
      },
    };
    const req = {
      url: request.url,
      method: request.method,
      headers: headersObj,
      socket: { remoteAddress: headersObj['x-nf-client-connection-ip'] || 'netlify' },
    };
    handleApiRequest(req, res, body);
  });
};
