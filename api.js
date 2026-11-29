/**
 * ByGrace POS API (Netlify Function).
 * Routes (all under /api):
 *   GET  /health            GET /login-list         POST /login
 *   POST /verify-pin        GET /data               PUT  /data/:key
 *   POST /users (admin)     DELETE /users/:id (admin)
 */
const crypto = require('crypto');
const store = require('./_store');

const SESSION_HOURS = 12;
const MAX_FAILS = 5;
const LOCK_MINUTES = 5;
const ROLES = ['admin', 'manager', 'supervisor', 'salesperson', 'storekeeper', 'cashier'];

// Data keys the browser may NOT sync through /data (handled separately or device-local)
const BLOCKED_KEYS = new Set([
  'bygrace_users', 'bygrace_current_user', 'bygrace_active_location', 'bygrace_offline_mode',
  'bygrace_device_id', 'bygrace_sync_queue', 'bygrace_versions', 'bygrace_pending_keys'
]);
const ADMIN_ONLY_KEYS = new Set(['bygrace_settings']);

// First-run staff list (same accounts/PINs the app already used). Set ADMIN_INITIAL_PIN to
// choose a different starting PIN for the administrator.
const SEED_USERS = [
  { id: 'usr-1', name: 'Grace Wambui (Administrator)', username: 'admin', pin: process.env.ADMIN_INITIAL_PIN || '1234', role: 'admin', phone: '0712345678' },
  { id: 'usr-6', name: 'Sarah Njeri (Manager)', username: 'sarah', pin: '6789', role: 'manager', phone: '0711223344' },
  { id: 'usr-2', name: 'David Mwangi', username: 'david', pin: '2345', role: 'supervisor', phone: '0722114455' },
  { id: 'usr-3', name: 'John Otieno', username: 'john', pin: '3456', role: 'salesperson', phone: '0733998877' },
  { id: 'usr-4', name: 'Mary Achieng', username: 'mary', pin: '4567', role: 'cashier', phone: '0755443322' },
  { id: 'usr-5', name: 'Peter Kamau', username: 'peter', pin: '5678', role: 'storekeeper', phone: '0766554433' }
];

// ---------- helpers ----------
const json = (status, body) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body)
});

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error('SESSION_SECRET_NOT_SET');
  return s;
}
const b64 = (buf) => Buffer.from(buf).toString('base64url');

function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return `${salt}:${h}`;
}
function checkPin(pin, stored) {
  const [salt, h] = String(stored).split(':');
  if (!salt || !h) return false;
  const test = crypto.scryptSync(String(pin), salt, 32);
  const real = Buffer.from(h, 'hex');
  return real.length === test.length && crypto.timingSafeEqual(real, test);
}

function signToken(user) {
  const payload = b64(JSON.stringify({ uid: user.id, exp: Date.now() + SESSION_HOURS * 3600 * 1000 }));
  const sig = crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}
function readToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expect = crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(expect);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() ? data : null;
  } catch (e) { return null; }
}

const publicUser = (u) => ({
  id: u.id, name: u.name, username: u.username, phone: u.phone || '', role: u.role,
  active: u.active !== false, createdAt: u.created_at, updatedAt: u.updated_at
});

async function authenticate(event) {
  const h = event.headers || {};
  const auth = h.authorization || h.Authorization || '';
  const data = readToken(auth.replace(/^Bearer\s+/i, ''));
  if (!data) return null;
  const user = await store.getUser(data.uid);
  if (!user || user.active === false) return null;   // deleted/deactivated staff are cut off at once
  return user;
}

async function seedIfEmpty() {
  if ((await store.countUsers()) > 0) return;
  for (const s of SEED_USERS) {
    try {
      await store.upsertUser({ id: s.id, name: s.name, username: s.username, phone: s.phone, role: s.role, pin_hash: hashPin(s.pin), active: true });
    } catch (e) { /* another request seeded first */ }
  }
}

function parseBody(event) {
  if (!event.body) return {};
  const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body;
  try { return JSON.parse(raw); } catch (e) { return {}; }
}

// ---------- handler ----------
exports.handler = async (event) => {
  try {
    const method = event.httpMethod;
    const m = /\/api(\/.*)?$/.exec(event.path || '');
    const path = (m && m[1]) ? m[1].replace(/\/+$/, '') : '';

    if (method === 'GET' && path === '/health') {
      secret();
      await store.ensure();
      return json(200, { ok: true });
    }

    await store.ensure();

    // ----- public: list of active accounts for the login dropdown -----
    if (method === 'GET' && path === '/login-list') {
      await seedIfEmpty();
      const users = (await store.listUsers()).filter(u => u.active !== false);
      return json(200, { users: users.map(u => ({ id: u.id, name: u.name, role: u.role })) });
    }

    // ----- public: login -----
    if (method === 'POST' && path === '/login') {
      await seedIfEmpty();
      const { id, pin } = parseBody(event);
      const user = id ? await store.getUser(String(id)) : null;
      if (!user || user.active === false) return json(401, { error: 'Wrong password' });
      if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
        return json(429, { error: `Too many wrong attempts. Try again in a few minutes.` });
      }
      if (!checkPin(String(pin || '').trim(), user.pin_hash)) {
        const fails = (user.failed_count || 0) + 1;
        const lock = fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : null;
        await store.setFailures(user.id, lock ? 0 : fails, lock);
        return json(401, { error: 'Wrong password' });
      }
      await store.setFailures(user.id, 0, null);
      return json(200, { token: signToken(user), user: publicUser(user) });
    }

    // ----- everything below needs a valid session -----
    const me = await authenticate(event);
    if (!me) return json(401, { error: 'Please log in again.' });

    // Manager/Admin PIN override (credit limit, voiding sales)
    if (method === 'POST' && path === '/verify-pin') {
      const { pin } = parseBody(event);
      const candidates = (await store.listUsers()).filter(u => u.active !== false && (u.role === 'admin' || u.role === 'manager'));
      const hit = candidates.find(u => checkPin(String(pin || '').trim(), u.pin_hash));
      return json(200, hit ? { ok: true, user: { id: hit.id, name: hit.name, role: hit.role } } : { ok: false });
    }

    // Full data pull
    if (method === 'GET' && path === '/data') {
      const rows = await store.kvAll();
      const kv = {};
      rows.forEach(r => { kv[r.key] = { value: r.value, version: r.version }; });
      const users = (await store.listUsers()).map(publicUser);
      return json(200, { kv, users, me: publicUser(me) });
    }

    // Save one data collection
    if (method === 'PUT' && path.startsWith('/data/')) {
      const key = decodeURIComponent(path.slice('/data/'.length));
      if (!/^bygrace_[a-z0-9_]+$/.test(key) || BLOCKED_KEYS.has(key)) return json(400, { error: 'Key not allowed.' });
      const { value, baseVersion, force } = parseBody(event);
      if (value === undefined) return json(400, { error: 'Missing value.' });
      if (ADMIN_ONLY_KEYS.has(key) && me.role !== 'admin') return json(403, { error: 'Administrator access only.' });
      if (force && me.role !== 'admin') return json(403, { error: 'Administrator access only.' });
      const res = await store.kvPut(key, value, force ? 'force' : (baseVersion || 0), me.id);
      if (res.ok) return json(200, { version: res.version });
      return json(409, { current: res.current });
    }

    // Employees (Administrator only)
    if (method === 'POST' && path === '/users') {
      if (me.role !== 'admin') return json(403, { error: 'Administrator access only.' });
      const { user, pin } = parseBody(event);
      if (!user || !user.name || !user.username || !ROLES.includes(user.role)) return json(400, { error: 'Name, username and a valid role are required.' });
      const id = String(user.id || ('usr-' + Date.now()));
      if (!/^[A-Za-z0-9_-]+$/.test(id)) return json(400, { error: 'Bad id.' });
      const existing = await store.getUser(id);
      if (!existing && !pin) return json(400, { error: 'A PIN is required for new employees.' });
      const username = String(user.username).trim().toLowerCase();
      // protect the main administrator account
      if (existing && existing.username === 'admin' && (user.role !== 'admin' || user.active === false)) {
        return json(400, { error: 'The main Administrator account must stay an active Administrator.' });
      }
      try {
        await store.upsertUser({
          id, name: String(user.name).trim(), username, phone: String(user.phone || '').trim(), role: user.role,
          pin_hash: pin ? hashPin(String(pin).trim()) : existing.pin_hash, active: user.active !== false
        });
      } catch (e) {
        if (e.message === 'USERNAME_TAKEN') return json(409, { error: 'This username is already taken by another employee.' });
        throw e;
      }
      return json(200, { user: publicUser(await store.getUser(id)) });
    }

    if (method === 'DELETE' && path.startsWith('/users/')) {
      if (me.role !== 'admin') return json(403, { error: 'Administrator access only.' });
      const id = decodeURIComponent(path.slice('/users/'.length));
      const target = await store.getUser(id);
      if (!target) return json(404, { error: 'Not found.' });
      if (target.username === 'admin' || target.id === me.id) return json(400, { error: 'This account cannot be deleted.' });
      await store.deleteUser(id);
      return json(200, { ok: true });
    }

    return json(404, { error: 'Not found.' });
  } catch (e) {
    const msg = String(e && e.message);
    if (msg === 'SESSION_SECRET_NOT_SET') return json(500, { error: 'Server setting SESSION_SECRET is missing.' });
    if (msg === 'DATABASE_NOT_CONFIGURED') return json(500, { error: 'Database is not connected yet.' });
    console.error(e);
    return json(500, { error: 'Server error.' });
  }
};
