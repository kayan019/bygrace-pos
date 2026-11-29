/**
 * Storage layer. Postgres (Neon) in production; in-memory for local tests
 * (set BYGRACE_MEMORY_DB=1).
 */
const memory = process.env.BYGRACE_MEMORY_DB === '1';

// ---------------- In-memory store (tests only) ----------------
const mem = { users: new Map(), kv: new Map() };
const memoryStore = {
  async ensure() {},
  async countUsers() { return mem.users.size; },
  async listUsers() { return [...mem.users.values()].map(u => ({ ...u })); },
  async getUser(id) { const u = mem.users.get(id); return u ? { ...u } : null; },
  async upsertUser(u) {
    for (const o of mem.users.values()) if (o.username === u.username && o.id !== u.id) throw new Error('USERNAME_TAKEN');
    const old = mem.users.get(u.id) || {};
    mem.users.set(u.id, { failed_count: 0, locked_until: null, created_at: new Date().toISOString(), ...old, ...u });
  },
  async deleteUser(id) { mem.users.delete(id); },
  async setFailures(id, count, lockedUntil) { const u = mem.users.get(id); if (u) { u.failed_count = count; u.locked_until = lockedUntil; } },
  async kvAll() { return [...mem.kv.entries()].map(([key, v]) => ({ key, value: v.value, version: v.version })); },
  async kvPut(key, value, baseVersion, by) {
    const cur = mem.kv.get(key);
    if (baseVersion === 'force') {
      const version = cur ? cur.version + 1 : 1;
      mem.kv.set(key, { value, version }); return { ok: true, version };
    }
    if (!cur) {
      if (Number(baseVersion) === 0) { mem.kv.set(key, { value, version: 1 }); return { ok: true, version: 1 }; }
      return { ok: false, current: null };
    }
    if (cur.version !== Number(baseVersion)) return { ok: false, current: { value: cur.value, version: cur.version } };
    cur.value = value; cur.version += 1; return { ok: true, version: cur.version };
  }
};

// ---------------- Postgres (Neon) store ----------------
let sql = null;
let schemaReady = null;
function getSql() {
  if (!sql) {
    const url = process.env.NETLIFY_DATABASE_URL || process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_NOT_CONFIGURED');
    const { neon } = require('@neondatabase/serverless');
    sql = neon(url);
  }
  return sql;
}

const pgStore = {
  async ensure() {
    if (!schemaReady) {
      const q = getSql();
      schemaReady = (async () => {
        await q`CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE,
          phone TEXT DEFAULT '', role TEXT NOT NULL, pin_hash TEXT NOT NULL,
          active BOOLEAN NOT NULL DEFAULT TRUE, failed_count INTEGER NOT NULL DEFAULT 0,
          locked_until TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
        await q`CREATE TABLE IF NOT EXISTS kv (
          key TEXT PRIMARY KEY, value JSONB NOT NULL, version INTEGER NOT NULL DEFAULT 1,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_by TEXT)`;
      })().catch(e => { schemaReady = null; throw e; });
    }
    return schemaReady;
  },
  async countUsers() { const r = await getSql()`SELECT count(*)::int AS n FROM users`; return r[0].n; },
  async listUsers() { return getSql()`SELECT * FROM users ORDER BY created_at, id`; },
  async getUser(id) { const r = await getSql()`SELECT * FROM users WHERE id = ${id}`; return r[0] || null; },
  async upsertUser(u) {
    const q = getSql();
    try {
      await q`INSERT INTO users (id, name, username, phone, role, pin_hash, active)
              VALUES (${u.id}, ${u.name}, ${u.username}, ${u.phone || ''}, ${u.role}, ${u.pin_hash}, ${u.active !== false})
              ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, username = EXCLUDED.username,
                phone = EXCLUDED.phone, role = EXCLUDED.role, pin_hash = EXCLUDED.pin_hash,
                active = EXCLUDED.active, updated_at = now()`;
    } catch (e) {
      if (String(e.message).includes('users_username_key') || e.code === '23505') throw new Error('USERNAME_TAKEN');
      throw e;
    }
  },
  async deleteUser(id) { await getSql()`DELETE FROM users WHERE id = ${id}`; },
  async setFailures(id, count, lockedUntil) {
    await getSql()`UPDATE users SET failed_count = ${count}, locked_until = ${lockedUntil} WHERE id = ${id}`;
  },
  async kvAll() { return getSql()`SELECT key, value, version FROM kv`; },
  async kvPut(key, value, baseVersion, by) {
    const q = getSql();
    const json = JSON.stringify(value);
    if (baseVersion === 'force') {
      const r = await q`INSERT INTO kv (key, value, version, updated_by) VALUES (${key}, ${json}::jsonb, 1, ${by})
                        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, version = kv.version + 1,
                        updated_at = now(), updated_by = ${by} RETURNING version`;
      return { ok: true, version: r[0].version };
    }
    if (Number(baseVersion) === 0) {
      const r = await q`INSERT INTO kv (key, value, version, updated_by) VALUES (${key}, ${json}::jsonb, 1, ${by})
                        ON CONFLICT (key) DO NOTHING RETURNING version`;
      if (r.length) return { ok: true, version: r[0].version };
    } else {
      const r = await q`UPDATE kv SET value = ${json}::jsonb, version = version + 1, updated_at = now(), updated_by = ${by}
                        WHERE key = ${key} AND version = ${Number(baseVersion)} RETURNING version`;
      if (r.length) return { ok: true, version: r[0].version };
    }
    const cur = await q`SELECT value, version FROM kv WHERE key = ${key}`;
    return { ok: false, current: cur[0] || null };
  }
};

module.exports = memory ? memoryStore : pgStore;
