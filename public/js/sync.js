/**
 * Bygrace POS - Server sync (Netlify Functions + Postgres).
 * The browser keeps a fast local copy of the data; every change is pushed to the
 * central database and other computers pull it every few seconds.
 * If the server is not available (e.g. opening index.html from a folder), the app
 * keeps working exactly as before in local-only mode.
 */
(function () {
    const API = '/api';
    const LOCAL_ONLY = new Set([
        'bygrace_active_location', 'bygrace_offline_mode', 'bygrace_device_id', 'bygrace_sync_queue',
        'bygrace_current_user', 'bygrace_users', 'bygrace_versions', 'bygrace_pending_keys'
    ]);

    class Sync {
        constructor() {
            this.enabled = false;
            this.token = null;                    // memory only: a fresh login is needed on every open
            this.versions = this.readJSON('bygrace_versions', {});
            this.pending = new Set(this.readJSON('bygrace_pending_keys', []));
            this.forceKeys = new Set();
            this.timer = null;
            this.pushing = false;
            this.poller = null;
            this.dirtyView = false;
            this.statusEl = null;
            this.ready = this.detect();
        }

        readJSON(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
        persist() {
            localStorage.setItem('bygrace_versions', JSON.stringify(this.versions));
            localStorage.setItem('bygrace_pending_keys', JSON.stringify([...this.pending]));
        }

        async detect() {
            try {
                if (location.protocol === 'file:') return false;
                const r = await fetch(API + '/health', { cache: 'no-store' });
                const j = await r.json();
                this.enabled = !!(r.ok && j && j.ok);
            } catch (e) { this.enabled = false; }
            if (this.enabled) this.scrubLocalPins();
            return this.enabled;
        }

        // Server mode never keeps PINs in the browser
        scrubLocalPins() {
            try {
                const users = JSON.parse(localStorage.getItem('bygrace_users') || '[]');
                users.forEach(u => { delete u.pin; });
                localStorage.setItem('bygrace_users', JSON.stringify(users));
            } catch (e) {}
        }

        isShared(key) { return key.startsWith('bygrace_') && !LOCAL_ONLY.has(key); }

        async call(method, path, body) {
            try {
                const res = await fetch(API + path, {
                    method,
                    headers: Object.assign({ 'Content-Type': 'application/json' }, this.token ? { Authorization: 'Bearer ' + this.token } : {}),
                    body: body === undefined ? undefined : JSON.stringify(body)
                });
                let data = {};
                try { data = await res.json(); } catch (e) {}
                return { status: res.status, body: data };
            } catch (e) {
                return { status: 0, body: {} };
            }
        }

        // Synchronous check used by the Manager/Admin PIN override prompts
        verifyPinSync(pin) {
            try {
                const x = new XMLHttpRequest();
                x.open('POST', API + '/verify-pin', false);
                x.setRequestHeader('Content-Type', 'application/json');
                if (this.token) x.setRequestHeader('Authorization', 'Bearer ' + this.token);
                x.send(JSON.stringify({ pin: String(pin || '') }));
                if (x.status !== 200) return null;
                const r = JSON.parse(x.responseText);
                return r.ok ? r.user : null;
            } catch (e) { return null; }
        }

        // ----- login / logout -----
        async fetchLoginList() {
            const r = await this.call('GET', '/login-list');
            return r.status === 200 ? r.body.users : null;
        }

        async login(id, pin) {
            const r = await this.call('POST', '/login', { id, pin });
            if (r.status === 200) {
                this.token = r.body.token;
                await this.pullAll();
                this.startPolling();
                return { success: true, user: r.body.user };
            }
            if (r.status === 0) return { success: false, message: 'Cannot reach the server. Check the internet connection.' };
            return { success: false, message: r.body.error || 'Wrong password' };
        }

        async onLogout() {
            this.stopPolling();
            if (this.token && this.pending.size) {
                await Promise.race([this.flush(), new Promise(r => setTimeout(r, 3000))]);
            }
            this.token = null;
            this.setStatus();
        }

        sessionExpired() {
            this.token = null;
            this.stopPolling();
            if (window.auth && window.auth.getCurrentUser()) window.auth.logout('Session ended. Please log in again.');
        }

        // ----- push (browser -> server) -----
        queue(key, force) {
            if (!this.enabled || !this.isShared(key)) return;
            this.pending.add(key);
            if (force) this.forceKeys.add(key);
            this.persist();
            this.setStatus();
            clearTimeout(this.timer);
            this.timer = setTimeout(() => this.flush(), 250);
        }

        async flush() {
            if (this.pushing || !this.token || !this.enabled) return;
            this.pushing = true;
            try {
                for (const key of [...this.pending]) {
                    const ok = await this.pushKey(key);
                    if (!ok) break;
                }
            } finally {
                this.pushing = false;
                this.setStatus();
            }
        }

        async pushKey(key) {
            for (let attempt = 0; attempt < 5; attempt++) {
                const raw = localStorage.getItem(key);
                if (raw === null) { this.pending.delete(key); this.persist(); return true; }
                const force = this.forceKeys.has(key);
                const res = await this.call('PUT', '/data/' + encodeURIComponent(key), {
                    value: JSON.parse(raw), baseVersion: this.versions[key] || 0, force
                });
                if (res.status === 200) {
                    this.versions[key] = res.body.version;
                    this.pending.delete(key); this.forceKeys.delete(key); this.persist();
                    return true;
                }
                if (res.status === 409) {
                    // Someone else saved first: combine both copies, then try again
                    const cur = res.body.current;
                    if (!cur) { this.versions[key] = 0; continue; }
                    const merged = this.merge(JSON.parse(raw), cur.value);
                    localStorage.setItem(key, JSON.stringify(merged));
                    this.versions[key] = cur.version;
                    this.dirtyView = true;
                    continue;
                }
                if (res.status === 401) { this.sessionExpired(); return false; }
                if (res.status === 403) {
                    this.pending.delete(key); this.forceKeys.delete(key); this.persist();
                    if (window.showToast) window.showToast('Not allowed to save this change on the server.', 'error');
                    this.pullAll(true);
                    return true;
                }
                return false;   // network / server error: keep it pending and retry later
            }
            return false;
        }

        // Combine two copies of a list by record id (this computer's copy wins for the same record)
        merge(local, remote) {
            if (Array.isArray(local) && Array.isArray(remote)) {
                const isRec = (x) => x && typeof x === 'object' && x.id !== undefined;
                if (local.every(isRec) && remote.every(isRec)) {
                    const have = new Set(local.map(x => x.id));
                    return local.concat(remote.filter(x => !have.has(x.id)));
                }
            }
            return local;
        }

        // ----- pull (server -> browser) -----
        async pullAll(force) {
            if (!this.token) return false;
            const res = await this.call('GET', '/data');
            if (res.status === 401) { this.sessionExpired(); return false; }
            if (res.status !== 200) { this.setStatus(); return false; }
            const { kv, users } = res.body;
            let changed = false;

            for (const [key, rec] of Object.entries(kv)) {
                if (!this.isShared(key)) continue;
                if (this.pending.has(key) && !force) continue;
                if (!force && this.versions[key] === rec.version && localStorage.getItem(key) !== null) continue;
                const s = JSON.stringify(rec.value);
                if (localStorage.getItem(key) !== s) { localStorage.setItem(key, s); changed = true; }
                this.versions[key] = rec.version;
                this.pending.delete(key);
            }

            const cache = JSON.stringify(users);
            if (localStorage.getItem('bygrace_users') !== cache) { localStorage.setItem('bygrace_users', cache); changed = true; }

            // First run: upload this computer's data for anything the server doesn't have yet
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && this.isShared(key) && !(key in kv)) this.pending.add(key);
            }
            this.persist();
            if (this.pending.size) this.flush();
            this.setStatus();
            if (changed) this.dirtyView = true;
            return changed;
        }

        startPolling() {
            this.stopPolling();
            this.poller = setInterval(async () => {
                if (!this.token) return;
                await this.pullAll();
                if (window.auth && this.token && !window.auth.getCurrentUser()) {
                    window.auth.logout('Your account is no longer active.');
                    return;
                }
                this.refreshViewIfIdle();
            }, 15000);
            window.addEventListener('online', () => this.flush());
        }
        stopPolling() { if (this.poller) clearInterval(this.poller); this.poller = null; }

        refreshViewIfIdle() {
            if (!this.dirtyView) return;
            if (document.querySelector('.modal-overlay.active')) return;   // never disturb an open window
            this.dirtyView = false;
            if (window.app && window.app.refreshViews) window.app.refreshViews();
        }

        // ----- employees (admin) -----
        async saveUser(user, pin) {
            const r = await this.call('POST', '/users', { user, pin: pin || undefined });
            if (r.status !== 200) {
                if (window.showToast) window.showToast(r.body.error || 'Could not save the employee on the server.', 'error');
                await this.pullAll(true);
                if (window.employeeManager) window.employeeManager.renderEmployeeTable();
            } else {
                await this.pullAll();
            }
            return r;
        }
        async deleteUser(id) {
            const r = await this.call('DELETE', '/users/' + encodeURIComponent(id));
            if (r.status !== 200 && window.showToast) window.showToast(r.body.error || 'Could not delete on the server.', 'error');
            await this.pullAll(true);
            if (window.employeeManager) window.employeeManager.renderEmployeeTable();
        }

        // ----- small status badge -----
        setStatus() {
            if (!this.enabled) return;
            if (!this.statusEl) {
                this.statusEl = document.createElement('div');
                this.statusEl.id = 'sync-status';
                this.statusEl.style.cssText = 'position:fixed;left:12px;bottom:10px;z-index:90;font-size:12px;padding:4px 10px;border-radius:999px;background:#fff;border:1px solid #cbd5e1;box-shadow:0 1px 3px rgba(0,0,0,.15);';
                document.body.appendChild(this.statusEl);
            }
            if (!this.token) { this.statusEl.style.display = 'none'; return; }
            this.statusEl.style.display = 'block';
            if (this.pending.size) {
                this.statusEl.textContent = '⏳ Saving to server… (' + this.pending.size + ')';
                this.statusEl.style.color = '#b45309';
            } else {
                this.statusEl.textContent = '☁️ Saved to server';
                this.statusEl.style.color = '#15803d';
            }
        }
    }

    window.sync = new Sync();
})();
