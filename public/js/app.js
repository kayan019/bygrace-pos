/**
 * Bygrace Electronics Shop - Main Application Coordinator
 * Tab routing, notification toasts, modal controllers, data backups.
 */

// Global Toast System
window.showToast = function(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };

    toast.innerHTML = `
        <span style="font-size: 1.1rem;">${icons[type] || 'ℹ️'}</span>
        <div style="flex: 1;">${message}</div>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        toast.style.transition = 'all 0.25s ease';
        setTimeout(() => toast.remove(), 250);
    }, 4000);
};

class DailyOperations {
    constructor() { this.storageKey = 'bygrace_daily_operations'; this.bound = false; }
    today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
    state() { try { return JSON.parse(localStorage.getItem(this.storageKey) || 'null'); } catch (_) { return null; } }
    isOpen() { const s = this.state(); return !!(s && s.date === this.today() && s.status === 'open'); }
    init() {
        if (!this.bound) {
            this.bound = true;
            const form = document.getElementById('daily-start-form');
            if (form) form.addEventListener('submit', e => { e.preventDefault(); this.start(); });
        }
        this.refresh();
        if (window.auth.getCurrentUser() && !this.isOpen()) this.showStartModal();
        if (!this.timer) this.timer = setInterval(() => {
            if (window.auth.getCurrentUser() && !this.isOpen()) this.showStartModal();
            this.refresh();
        }, 60000);
    }
    refresh() {
        const label = document.getElementById('daily-status-label');
        if (label) label.textContent = this.isOpen() ? `Daily operations started for ${this.today()}.` : 'Daily operations are not started.';
    }
    showStartModal() {
        if (!window.auth.getCurrentUser()) return;
        if (this.isOpen()) { window.showToast('Today’s operations have already started.', 'info'); return; }
        const modal = document.getElementById('daily-start-modal');
        const date = document.getElementById('daily-start-date');
        const input = document.getElementById('daily-opening-cash');
        const form = document.getElementById('daily-start-form');
        if (!modal) return;
        const state = this.state();
        const closedToday = state && state.date === this.today() && state.status === 'closed';
        if (date) date.textContent = this.today();
        if (input) input.value = window.db.getSettings().cashBalance || 0;
        if (form) {
            const submit = form.querySelector('button[type="submit"]');
            const help = form.querySelector('.modal-body p');
            if (submit) submit.disabled = !!closedToday;
            if (help) help.textContent = closedToday
                ? 'Today’s books are closed. Start the next day after the calendar date changes.'
                : `Enter the opening cash for ${this.today()}. Sales and other work stay locked until the day is started.`;
        }
        modal.classList.add('active');
    }
    start() {
        if (!window.auth.getCurrentUser()) return;
        const today = this.today();
        const previous = this.state();
        if (previous && previous.date === today) {
            window.showToast(previous.status === 'open' ? 'Today’s operations have already started.' : 'Today’s books are closed. Start again tomorrow.', 'warning');
            return;
        }
        const openingCash = Math.max(0, Number(document.getElementById('daily-opening-cash').value) || 0);
        const user = window.auth.getCurrentUser();
        localStorage.setItem(this.storageKey, JSON.stringify({ date: today, status: 'open', openingCash, openedAt: new Date().toISOString(), openedBy: user.name }));
        const settings = window.db.getSettings();
        settings.cashBalance = openingCash;
        window.db.saveSettings(settings);
        if (window.db.getCashBook().length === 0) {
            window.db.addCashBookEntry({ date: today, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), type: 'inflow', category: 'Opening Balance', account: 'cash', cashAmount: openingCash, bankAmount: 0, description: 'Initial opening cash', recordedBy: user.name, locationId: window.db.getActiveLocationId() });
        }
        document.getElementById('daily-start-modal').classList.remove('active');
        this.refresh();
        window.showToast(`New day started with opening cash of KES ${openingCash.toLocaleString()}.`, 'success');
        if (window.app) window.app.switchTab(window.app.tabFromHash() || 'pos');
    }
    closeDay() {
        const state = this.state();
        if (!state || state.date !== this.today() || state.status !== 'open') return;
        state.status = 'closed'; state.closedAt = new Date().toISOString();
        localStorage.setItem(this.storageKey, JSON.stringify(state));
        this.refresh();
        this.showStartModal();
    }
}
window.dailyOperations = new DailyOperations();

class App {
    constructor() {
        this.activeTab = 'pos';
    }

    init() {
        this.bindNavigation();
        this.bindModals();
        this.bindShortcuts();
        this.bindSettings();
        this.bindUserSwitching();
        this.bindLogin();
        this.bindHashRouting();

        // Initialize modules
        window.auth.updateUI();
        window.dailyOperations.init();
        window.posTerminal.init();
        window.transferManager.init();
        window.creditManager.init();
        window.returnsManager.init();
        window.stockManager.init();
        window.cashBookManager.init();
        window.requestsManager.init();
        window.reportsManager.init();
        window.employeeManager.init();

        if (window.auth.getCurrentUser()) {
            window.auth.startInactivityMonitor();
            this.switchTab(this.tabFromHash() || 'pos');
        } else {
            this.switchTab('pos');
        }
    }

    bindNavigation() {
        const navLinks = document.querySelectorAll('.nav-item[data-tab]');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const targetTab = link.getAttribute('data-tab');
                this.switchTab(targetTab);
            });
        });
    }

    switchTab(tabId) {
        // Enforce role-based permission
        const ADMIN_ONLY = ['employees', 'settings', 'locations'];
        let allowed = window.auth.can(tabId);
        if (ADMIN_ONLY.includes(tabId)) allowed = allowed && window.auth.isAdmin();
        const currentUser = window.auth.getCurrentUser();

        if (!currentUser) {
            window.auth.showLoginModal();
            return;
        }
        if (!window.dailyOperations.isOpen()) {
            window.dailyOperations.showStartModal();
            return;
        }
        if (!allowed) {
            window.showToast('Access denied: you do not have permission to open this section.', 'error');
            if (tabId !== 'pos' && window.auth.can('pos')) {
                return this.switchTab('pos');
            }
            const fallback = ['transfers', 'stockTaking'].find(t => window.auth.can(t));
            if (fallback && fallback !== tabId) return this.switchTab(fallback);
            return;
        }

        // Update active class on nav
        document.querySelectorAll('.nav-item[data-tab]').forEach(nav => {
            nav.classList.toggle('active', nav.getAttribute('data-tab') === tabId);
        });

        // Hide all tab panels
        document.querySelectorAll('.tab-content').forEach(panel => {
            panel.classList.remove('active');
        });

        // Show target panel
        const targetPanel = document.getElementById(`tab-${tabId}`);
        if (targetPanel) {
            targetPanel.classList.add('active');
        }

        // Update top bar title
        const titles = {
            pos: { title: 'Point of Sale (POS)', desc: 'Fast electronic sales, carton/packet/piece selling & receipts' },
            transfers: { title: 'Stock Transfers & Dispatch', desc: 'Transfer stock between stores & shops with compulsory receiving check and thermal receipts' },
            returns: { title: 'Customer Returns & Refunds', desc: 'Process returned electronics, restock inventory & refund cash/bank' },
            credit: { title: 'Credit Customers & Debtors', desc: 'Saved credit clients, wanted items list, invoices & debt settlement' },
            stockTaking: { title: 'Stock Taking & Inventory', desc: 'Packaging carton specs, physical counts, variance audits & restock' },
            requests: { title: 'Requests & Approvals', desc: 'Review stock-count and customer-return requests' },
            cashbook: { title: 'Store Cash Book', desc: 'Cash in drawer vs Bank balance, expense logging & money flow' },
            expenses: { title: 'Shop Expenses', desc: 'Record expenses paid from cash or bank for your working location' },
            reports: { title: 'Sales Analytics & Reports', desc: 'Daily sales of today or any suggested date with cash/bank breakdown' },
            employees: { title: 'Employee Management & Permissions', desc: 'Add staff with restricted moves (Salespersons, Supervisors, Managers)' },
            settings: { title: 'Store Settings & Backups', desc: 'Configure shop details, backup database to JSON & system restore' },
            locations: { title: 'Shops & Stores', desc: 'Register and manage business locations' }
        };

        const headerInfo = titles[tabId] || { title: 'Bygrace POS', desc: '' };
        const pageTitleEl = document.getElementById('page-header-title');
        const pageDescEl = document.getElementById('page-header-desc');

        if (pageTitleEl) pageTitleEl.textContent = headerInfo.title;
        if (pageDescEl) pageDescEl.textContent = headerInfo.desc;

        this.activeTab = tabId;
        if (location.hash !== '#' + tabId) history.replaceState(null, '', '#' + tabId);

        // Trigger module specific refresh
        if (tabId === 'transfers') window.transferManager.init();
        if (tabId === 'locations') window.transferManager.init();
        if (tabId === 'stockTaking') window.stockManager.init();
        if (tabId === 'cashbook') window.cashBookManager.init();
        if (tabId === 'expenses') window.cashBookManager.initExpensePage();
        if (tabId === 'requests') window.requestsManager.render();
        if (tabId === 'reports') window.reportsManager.init();
        if (tabId === 'credit') window.creditManager.renderCustomerList();
        if (tabId === 'returns') window.returnsManager.renderReturnsTable();
        if (tabId === 'employees') window.employeeManager.renderEmployeeTable();
        if (tabId === 'pos') window.posTerminal.renderCatalog();
    }

    bindModals() {
        // Universal modal close buttons
        document.querySelectorAll('.modal-close, .btn-modal-cancel').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal-overlay');
                if (modal && !modal.classList.contains('login-fullscreen')) modal.classList.remove('active');
            });
        });

        // Click outside modal card to close
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay && !overlay.classList.contains('login-fullscreen') && overlay.id !== 'daily-start-modal') {
                    overlay.classList.remove('active');
                }
            });
        });
    }

    bindShortcuts() {
        window.addEventListener('keydown', (e) => {
            // ESC closes any open modal
            if (e.key === 'Escape') {
                document.querySelectorAll('.modal-overlay.active:not(.login-fullscreen):not(#daily-start-modal)').forEach(m => m.classList.remove('active'));
            }

            // F7 logs out and returns to the login page
            if (e.key === 'F7') {
                e.preventDefault();
                if (window.auth.getCurrentUser()) {
                    window.auth.logout();
                }
            }

            // F2 focuses barcode search input
            if (e.key === 'F2') {
                e.preventDefault();
                const search = document.getElementById('pos-search-input');
                if (search) {
                    this.switchTab('pos');
                    search.focus();
                    search.select();
                }
            }

            // F4 triggers checkout modal if on POS tab
            if (e.key === 'F4') {
                e.preventDefault();
                if (this.activeTab === 'pos') {
                    window.posTerminal.openPaymentModal();
                }
            }
        });
    }

    tabFromHash() {
        const t = (location.hash || '').replace('#', '');
        return document.getElementById('tab-' + t) ? t : null;
    }

    bindHashRouting() {
        // Typing a URL such as index.html#employees goes through the same permission check
        window.addEventListener('hashchange', () => {
            const t = this.tabFromHash();
            if (t && t !== this.activeTab) this.switchTab(t);
        });
    }

    bindLogin() {
        const form = document.getElementById('login-form');
        if (!form) return;
        const hideErr = () => { const el = document.getElementById('login-error'); if (el) el.style.display = 'none'; };
        document.getElementById('login-user-pin').addEventListener('input', hideErr);
        document.getElementById('login-user-select').addEventListener('change', hideErr);
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('login-user-select').value;
            const pin = document.getElementById('login-user-pin').value;
            const btn = form.querySelector('button[type=submit]');
            if (btn) btn.disabled = true;
            try {
                const serverMode = window.sync ? await window.sync.ready : false;
                const result = serverMode ? await window.auth.loginServer(id, pin) : window.auth.login(id, pin);
                if (result.success) {
                    window.showToast(`Welcome, ${result.user.name}`, 'success');
                    this.refreshViews();
                    this.switchTab(this.tabFromHash() || 'pos');
                } else {
                    const err = document.getElementById('login-error');
                    if (err) { err.textContent = result.message && serverMode ? result.message : 'Wrong password'; err.style.display = 'block'; }
                    const pinEl = document.getElementById('login-user-pin');
                    pinEl.value = '';
                    pinEl.focus();
                }
            } finally {
                if (btn) btn.disabled = false;
            }
        });
    }

    // Re-draw the screens after data arrives from the server
    refreshViews() {
        if (window.posTerminal) {
            window.posTerminal.renderCustomerDropdown && window.posTerminal.renderCustomerDropdown();
            window.posTerminal.renderCatalog && window.posTerminal.renderCatalog();
            window.posTerminal.renderCart && window.posTerminal.renderCart();
        }
        if (window.auth.getCurrentUser() && this.activeTab) this.switchTab(this.activeTab);
    }

    bindUserSwitching() {
        const switchBtn = document.getElementById('btn-switch-user');
        if (switchBtn) {
            switchBtn.addEventListener('click', () => {
                // Switching user = return to the full-screen login
                window.auth.logout('Please select your account and enter your PIN.');
            });
        }

        const switchForm = document.getElementById('switch-user-form');
        if (switchForm) {
            switchForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const userId = document.getElementById('switch-user-select').value;
                const pin = document.getElementById('switch-user-pin').value;

                const result = window.auth.switchUser(userId, pin);
                if (result.success) {
                    window.showToast(`Logged in as ${result.user.name} (${result.user.role.toUpperCase()})`, 'success');
                    document.getElementById('switch-user-modal').classList.remove('active');
                    this.switchTab('pos');
                } else {
                    window.showToast(result.message, 'error');
                }
            });
        }
    }

    showSwitchUserModal() {
        const modal = document.getElementById('switch-user-modal');
        const select = document.getElementById('switch-user-select');
        const pinInput = document.getElementById('switch-user-pin');
        if (!modal || !select) return;

        const users = window.db.getUsers().filter(u => u.active !== false);
        select.innerHTML = users.map(u => `
            <option value="${u.id}">${u.name} — ${u.role.toUpperCase()}</option>
        `).join('');

        if (pinInput) pinInput.value = '';
        modal.classList.add('active');
    }

    bindSettings() {
        const settingsForm = document.getElementById('settings-form');
        if (settingsForm) {
            // Load current settings
            const s = window.db.getSettings();
            document.getElementById('set-shop-name').value = s.shopName || '';
            document.getElementById('set-tagline').value = s.tagline || '';
            document.getElementById('set-phone').value = s.phone || '';
            document.getElementById('set-address').value = s.address || '';
            document.getElementById('set-currency').value = s.currency || 'KES';
            document.getElementById('set-footer').value = s.receiptFooter || '';

            settingsForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const updated = {
                    shopName: document.getElementById('set-shop-name').value.trim(),
                    tagline: document.getElementById('set-tagline').value.trim(),
                    phone: document.getElementById('set-phone').value.trim(),
                    address: document.getElementById('set-address').value.trim(),
                    currency: document.getElementById('set-currency').value.trim(),
                    receiptFooter: document.getElementById('set-footer').value.trim()
                };

                try {
                    window.db.saveSettings(updated);
                    window.showToast('Shop details updated successfully!', 'success');
                } catch (err) { window.showToast(err.message, 'error'); }
            });
        }

        // Export Database
        const exportBtn = document.getElementById('btn-export-backup');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                let json;
                try { json = window.db.exportBackup(); } catch (err) { window.showToast(err.message, 'error'); return; }
                const blob = new Blob([json], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `Bygrace_POS_Backup_${new Date().toISOString().split('T')[0]}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.showToast('Database exported safely as JSON!', 'success');
            });
        }

        // Import Database
        const importInput = document.getElementById('input-import-backup');
        if (importInput) {
            importInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (!file) return;

                const reader = new FileReader();
                reader.onload = (event) => {
                    let res;
                    try { res = window.db.importBackup(event.target.result); } catch (err) { res = { success: false, error: err.message }; }
                    if (res.success) {
                        window.showToast('Database restored successfully! Reloading...', 'success');
                        setTimeout(() => window.location.reload(), 1200);
                    } else {
                        window.showToast('Failed to import backup: ' + res.error, 'error');
                    }
                };
                reader.readAsText(file);
            });
        }

        // Reset to Default
        const resetBtn = document.getElementById('btn-reset-demo');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (confirm('Are you sure you want to reset the database to factory demo data? All custom entries will be restored to defaults.')) {
                    try {
                        window.db.resetToDefault();
                        window.showToast('System reset to demo data. Reloading...', 'info');
                        setTimeout(() => window.location.reload(), 1000);
                    } catch (err) { window.showToast(err.message, 'error'); }
                }
            });
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
    window.app.init();
});
