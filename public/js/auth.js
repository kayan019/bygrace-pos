/**
 * Bygrace Electronics Shop - Authentication & Role-Based Access Control (RBAC)
 * Supports Administrator (admin), Manager, Supervisor, Salesperson, Storekeeper, Cashier.
 * Enforces Admin-only access to Employees & Moves and Store Settings & Backup.
 * Includes manual session locking and manager PIN override authorization.
 */

const ROLES = {
    ADMIN: 'admin',
    MANAGER: 'manager',
    SUPERVISOR: 'supervisor',
    SALESPERSON: 'salesperson',
    STOREKEEPER: 'storekeeper',
    CASHIER: 'cashier'
};

const PERMISSIONS = {
    [ROLES.ADMIN]: {
        dashboard: true,
        pos: true,
        transfers: true,
        returns: true,
        credit: true,
        proforma: true,
        stockTaking: true,
        damaged: true,
        purchasing: true,
        cashbook: true,
        expenses: true,
        reconciliation: true,
        reports: true,
        requests: true,
        locations: true,
        employees: true,
        settings: true,
        canEditPrices: true,
        canEditCompletedSales: true,
        canOverrideCreditLimit: true
    },
    [ROLES.MANAGER]: {
        dashboard: true,
        pos: true,
        transfers: true,
        returns: true,
        credit: true,
        proforma: true,
        stockTaking: true,
        damaged: true,
        purchasing: true,
        cashbook: true,
        expenses: true,
        reconciliation: true,
        reports: true,
        requests: true,
        locations: false,
        employees: false, // STRICTLY Administrator only
        settings: false,  // STRICTLY Administrator only
        canEditPrices: true,
        canEditCompletedSales: true,
        canOverrideCreditLimit: true
    },
    [ROLES.SUPERVISOR]: {
        dashboard: true,
        pos: true,
        transfers: true,
        returns: true,
        credit: true,
        proforma: true,
        stockTaking: true,
        damaged: true,
        purchasing: true,
        cashbook: false,
        expenses: true,
        reconciliation: true,
        reports: true,
        requests: false,
        locations: false,
        employees: false,
        settings: false,
        canEditPrices: true,
        canEditCompletedSales: false,
        canOverrideCreditLimit: false
    },
    [ROLES.SALESPERSON]: {
        dashboard: false,
        pos: true,
        transfers: true,
        returns: true,
        credit: true,
        proforma: true,
        stockTaking: false,
        damaged: false,
        purchasing: false,
        cashbook: false,
        expenses: true,
        reconciliation: false,
        reports: false,
        requests: false,
        locations: false,
        employees: false,
        settings: false,
        canEditPrices: false,
        canEditCompletedSales: false,
        canOverrideCreditLimit: false
    },
    [ROLES.STOREKEEPER]: {
        dashboard: false,
        pos: false,
        transfers: true,
        returns: false,
        credit: false,
        proforma: false,
        stockTaking: true,
        damaged: true,
        purchasing: true,
        cashbook: false,
        expenses: true,
        reconciliation: false,
        reports: false,
        requests: false,
        locations: false,
        employees: false,
        settings: false,
        canEditPrices: false,
        canEditCompletedSales: false,
        canOverrideCreditLimit: false
    },
    [ROLES.CASHIER]: {
        dashboard: false,
        pos: true,
        transfers: true,
        returns: true,
        credit: true,
        proforma: true,
        stockTaking: false,
        damaged: false,
        purchasing: false,
        cashbook: false,
        expenses: true,
        reconciliation: true,
        reports: false,
        requests: false,
        locations: false,
        employees: false,
        settings: false,
        canEditPrices: false,
        canEditCompletedSales: false,
        canOverrideCreditLimit: false
    }
};

class AuthManager {
    constructor() {
        this.currentUser = window.db.getCurrentUser();
        this.inactivityTimer = null;
        this.lastActivityAt = Date.now();
    }

    getCurrentUser() {
        return window.db.getCurrentUser();
    }

    isAdmin() {
        const user = this.getCurrentUser();
        return !!(user && user.role === ROLES.ADMIN);
    }

    getDefaultTabForRole(role) {
        if (role === ROLES.ADMIN || role === ROLES.MANAGER || role === ROLES.SUPERVISOR) return 'dashboard';
        if (role === ROLES.STOREKEEPER) return 'transfers';
        return 'pos';
    }

    login(usernameOrPhone, pin) {
        const users = window.db.getUsers();
        const user = users.find(u =>
            (u.username.toLowerCase() === usernameOrPhone.trim().toLowerCase() ||
             u.id === usernameOrPhone ||
             u.phone === usernameOrPhone.trim()) &&
            u.pin === pin.trim() &&
            u.active !== false
        );

        if (user) {
            window.db.setCurrentUser(user);
            window.db.setActiveLocationId('loc-2');
            this.currentUser = user;
            this.hideLoginModal();
            this.updateUI();
            this.resetInactivityTimer();
            return { success: true, user };
        }
        return { success: false, message: 'Invalid username/employee or PIN.' };
    }

    // Server login (Netlify + database). Falls back to local login() when no server is present.
    async loginServer(userId, pin) {
        const r = await window.sync.login(userId, String(pin || '').trim());
        if (!r.success) return r;
        // The staff list was just pulled from the server; use it as the session user
        const user = window.db.getUserById(r.user.id) || r.user;
        window.db.setCurrentUser(user);
        window.db.setActiveLocationId('loc-2');
        this.currentUser = user;
        this.hideLoginModal();
        this.updateUI();
        this.resetInactivityTimer();
        return { success: true, user };
    }

    switchUser(userId, pin) {
        const user = window.db.getUserById(userId);
        if (!user) return { success: false, message: 'User not found.' };
        if (user.active === false) return { success: false, message: 'Account is disabled.' };
        if (user.pin !== pin.trim()) return { success: false, message: 'Incorrect PIN.' };

        window.db.setCurrentUser(user);
        window.db.setActiveLocationId('loc-2');
        this.currentUser = user;
        this.hideLoginModal();
        this.updateUI();
        this.resetInactivityTimer();
        return { success: true, user };
    }

    verifyAdminOrManagerPin(pin) {
        if (window.sync && window.sync.enabled) return window.sync.verifyPinSync(pin);
        const users = window.db.getUsers();
        return users.find(u =>
            u.active !== false &&
            (u.role === ROLES.ADMIN || u.role === ROLES.MANAGER) &&
            u.pin === String(pin || '').trim()
        ) || null;
    }

    verifyAdminPin(pin) {
        if (window.sync && window.sync.enabled) {
            const u = window.sync.verifyPinSync(pin);
            return u && u.role === 'admin' ? u : null;
        }
        const users = window.db.getUsers();
        return users.find(u =>
            u.active !== false &&
            u.role === ROLES.ADMIN &&
            u.pin === String(pin || '').trim()
        ) || null;
    }

    logout(reason = '') {
        if (window.sync && window.sync.enabled) window.sync.onLogout();
        window.db.logout();
        this.currentUser = null;
        if (this.inactivityTimer) {
            clearTimeout(this.inactivityTimer);
            this.inactivityTimer = null;
        }
        this.showLoginModal(reason);
    }

    can(moduleName) {
        const user = this.getCurrentUser();
        if (!user) return false;
        const role = user.role || ROLES.SALESPERSON;
        const userPerms = PERMISSIONS[role] || {};
        return !!userPerms[moduleName];
    }

    startInactivityMonitor() {
        const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
        activityEvents.forEach(evt => {
            window.addEventListener(evt, () => {
                if (this.getCurrentUser()) {
                    this.resetInactivityTimer();
                }
            }, { passive: true });
        });
        this.resetInactivityTimer();
    }

    resetInactivityTimer() {
        if (this.inactivityTimer) clearTimeout(this.inactivityTimer);
        this.inactivityTimer = null;
        this.lastActivityAt = Date.now();
    }

    updateUI() {
        const user = this.getCurrentUser();
        if (!user) {
            this.showLoginModal();
            return;
        }

        const nameEl = document.getElementById('sidebar-user-name');
        const roleEl = document.getElementById('sidebar-user-role');
        const avatarEl = document.getElementById('sidebar-user-avatar');

        if (nameEl) nameEl.textContent = user.name;
        if (roleEl) {
            roleEl.textContent = user.role === 'admin' ? 'Administrator' : user.role;
            roleEl.className = 'user-role role-badge-' + user.role;
        }
        if (avatarEl) {
            const initials = user.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
            avatarEl.textContent = initials;
        }

        const adminOnly = this.isAdmin();
        const adminSectionTitle = document.getElementById('nav-admin-section-title');
        if (adminSectionTitle) {
            adminSectionTitle.style.display = adminOnly ? 'block' : 'none';
        }

        const navItems = document.querySelectorAll('.nav-item[data-tab]');
        navItems.forEach(nav => {
            const tabName = nav.getAttribute('data-tab');
            const lockBadge = nav.querySelector('.badge-lock');
            const isAllowed = this.can(tabName);

            if (tabName === 'employees' || tabName === 'settings' || tabName === 'locations') {
                nav.style.display = adminOnly ? 'flex' : 'none';
            } else if (tabName === 'requests') {
                nav.style.display = this.can('requests') ? 'flex' : 'none';
            } else {
                nav.style.display = 'flex';
            }

            if (!isAllowed) {
                if (!lockBadge) {
                    const span = document.createElement('span');
                    span.className = 'badge-lock';
                    span.innerHTML = '🔒 Restricted';
                    nav.appendChild(span);
                }
                nav.classList.add('nav-restricted');
            } else {
                if (lockBadge) lockBadge.remove();
                nav.classList.remove('nav-restricted');
            }
        });
    }

    showLoginModal(reason = '') {
        const modal = document.getElementById('login-modal');
        if (modal) {
            const reasonEl = document.getElementById('login-lock-reason');
            if (reasonEl) {
                if (reason) {
                    reasonEl.textContent = reason;
                    reasonEl.style.display = 'block';
                } else {
                    reasonEl.style.display = 'none';
                }
            }
            const pinInput = document.getElementById('login-user-pin');
            if (pinInput) { pinInput.value = ''; setTimeout(() => { pinInput.value = ''; pinInput.focus(); }, 50); }
            const errEl = document.getElementById('login-error');
            if (errEl) errEl.style.display = 'none';
            this.populateUserSelect();
            modal.classList.add('active');
        } else {
            window.app && window.app.showSwitchUserModal();
        }
    }

    hideLoginModal() {
        const modal = document.getElementById('login-modal');
        if (modal) modal.classList.remove('active');
    }

    async populateUserSelect() {
        const select = document.getElementById('login-user-select');
        if (!select) return;
        const render = (users) => {
            select.innerHTML = users.map(u => `
                <option value="${u.id}">${u.name} — ${u.role === 'admin' ? 'ADMINISTRATOR' : u.role.toUpperCase()}</option>
            `).join('');
        };
        const serverMode = window.sync ? await window.sync.ready : false;
        if (serverMode) {
            const list = await window.sync.fetchLoginList();
            if (list) { render(list); return; }
            select.innerHTML = '';
            const errEl = document.getElementById('login-error');
            if (errEl) { errEl.textContent = 'Cannot reach the server. Check the internet connection.'; errEl.style.display = 'block'; }
            return;
        }
        render(window.db.getUsers().filter(u => u.active !== false));
    }
}

// Global Auth Instance
window.auth = new AuthManager();

// Employee Management Module (Administrator ONLY)
class EmployeeManager {
    init() {
        this.bindEvents();   // always bind; access is checked again on every click
        if (!this.checkAccess()) return;
        this.renderEmployeeTable();
    }

    checkAccess() {
        const hasAccess = window.auth.isAdmin() && window.auth.can('employees');
        const content = document.getElementById('employees-content');
        const deniedBox = document.getElementById('employees-access-denied');
        const tbody = document.getElementById('employee-table-body');

        if (!hasAccess) {
            if (content) content.style.display = 'none';
            if (deniedBox) deniedBox.style.display = 'flex';
            if (tbody) tbody.innerHTML = '';
            return false;
        } else {
            if (content) content.style.display = 'block';
            if (deniedBox) deniedBox.style.display = 'none';
            return true;
        }
    }

    renderEmployeeTable() {
        if (!this.checkAccess()) return;
        const tbody = document.getElementById('employee-table-body');
        if (!tbody) return;

        const roleLabels = {
            admin: 'Full System + Administration (Employees, Settings, Backup)',
            manager: 'Operations Manager (Dashboard, Reports, Cashbook, Stock, Locations)',
            supervisor: 'Supervisor (Dashboard, POS, Stock Taking, Damaged Stock, Reports)',
            salesperson: 'Salesperson (POS, Credit, Returns, Proforma — NO Stock Taking)',
            storekeeper: 'Storekeeper (Transfers, Stock Taking, Damaged Stock, Purchasing)',
            cashier: 'Cashier (POS Sales, Payments, Returns, Daily Cash Reconciliation)'
        };

        const users = window.db.getUsers();
        tbody.innerHTML = users.map(user => {
            const roleClass = `role-badge-${user.role}`;
            const permissionsLabel = roleLabels[user.role] || 'Restricted Staff';

            return `
                <tr>
                    <td>
                        <div style="font-weight: 700; color: #0f172a;">${user.name}</div>
                        <div style="font-size: 0.75rem; color: #64748b;">Username: <code>${user.username}</code></div>
                    </td>
                    <td>
                        <span class="user-role ${roleClass}">${user.role === 'admin' ? 'ADMINISTRATOR' : user.role.toUpperCase()}</span>
                    </td>
                    <td>${user.phone || '-'}</td>
                    <td>
                        <span style="font-size: 0.78rem; color: #334155;">${permissionsLabel}</span>
                    </td>
                    <td>
                        <span class="badge ${user.active !== false ? 'badge-success' : 'badge-danger'}">
                            ${user.active !== false ? 'Active' : 'Disabled'}
                        </span>
                    </td>
                    <td>
                        <button class="btn btn-outline btn-sm" onclick="employeeManager.editEmployee('${user.id}')">Edit</button>
                        ${user.username !== 'admin' ? `
                            <button class="btn btn-danger btn-sm" onclick="employeeManager.deleteEmployee('${user.id}')">Delete</button>
                        ` : ''}
                    </td>
                </tr>
            `;
        }).join('');
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        const addBtn = document.getElementById('btn-add-employee');
        if (addBtn) {
            addBtn.addEventListener('click', () => {
                if (!window.auth.isAdmin()) {
                    window.showToast('Administrator access required.', 'error');
                    return;
                }
                this.showEmployeeModal();
            });
        }

        const form = document.getElementById('employee-form');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveEmployeeFromForm();
            });
        }
    }

    showEmployeeModal(employee = null) {
        if (!window.auth.isAdmin()) {
            window.showToast('403 Forbidden: Administrator access only.', 'error');
            return;
        }
        const modal = document.getElementById('employee-modal');
        const title = document.getElementById('employee-modal-title');
        const form = document.getElementById('employee-form');
        if (!modal || !form) return;

        form.reset();
        if (employee) {
            title.textContent = 'Edit Employee';
            document.getElementById('emp-id').value = employee.id;
            document.getElementById('emp-name').value = employee.name;
            document.getElementById('emp-username').value = employee.username;
            document.getElementById('emp-phone').value = employee.phone || '';
            const adminOpt = document.getElementById('emp-role-admin');
            const roleSel = document.getElementById('emp-role');
            const isAdminAcct = employee.role === 'admin';
            if (adminOpt) { adminOpt.hidden = !isAdminAcct; adminOpt.disabled = !isAdminAcct; }
            roleSel.value = employee.role;
            roleSel.disabled = isAdminAcct;   // the Administrator's role cannot be changed
            document.getElementById('emp-pin').value = '';
            document.getElementById('emp-pin').placeholder = 'Leave blank to keep the current PIN';
            document.getElementById('emp-pin').required = false;
            document.getElementById('emp-active').checked = employee.active !== false;
        } else {
            const adminOpt2 = document.getElementById('emp-role-admin');
            if (adminOpt2) { adminOpt2.hidden = true; adminOpt2.disabled = true; }
            document.getElementById('emp-role').disabled = false;
            title.textContent = 'Add New Employee with Restricted Moves';
            document.getElementById('emp-id').value = '';
            document.getElementById('emp-pin').placeholder = 'Password / PIN';
            document.getElementById('emp-pin').required = true;
            document.getElementById('emp-active').checked = true;
        }

        this.updateRoleExplanation();
        modal.classList.add('active');
    }

    updateRoleExplanation() {
        const role = document.getElementById('emp-role').value;
        const explEl = document.getElementById('role-explanation-box');
        if (!explEl) return;

        const explanations = {
            admin: `
                <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; padding: 8px 12px; font-size: 0.8rem; color: #065f46;">
                    <strong>🛡️ Administrator (Master Access):</strong>
                    <ul style="margin: 4px 0 0 16px;">
                        <li>Only role allowed to open <strong>Employees & Moves</strong> and <strong>Store Settings & Backup</strong>.</li>
                        <li>Full system access across all shops, stores, financial books, and overrides.</li>
                    </ul>
                </div>`,
            manager: `
                <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; padding: 8px 12px; font-size: 0.8rem; color: #065f46;">
                    <strong>⭐ Manager Access:</strong>
                    <ul style="margin: 4px 0 0 16px;">
                        <li>Full operational control: Dashboard, Profit Reports, Cashbook, Stock Taking, Locations, Purchasing.</li>
                        <li><strong>Restricted</strong> from Administration tabs (Employees & Store Settings/Backup).</li>
                    </ul>
                </div>`,
            supervisor: `
                <div style="background: #fefce8; border: 1px solid #fef08a; border-radius: 6px; padding: 8px 12px; font-size: 0.8rem; color: #854d0e;">
                    <strong>👑 Supervisor Access:</strong>
                    <ul style="margin: 4px 0 0 16px;">
                        <li>Can oversee Dashboard, Sales, Returns, Stock Taking, Damaged Stock, Purchasing & Reports.</li>
                        <li>Restricted from Cash Book balances and Administrator settings.</li>
                    </ul>
                </div>`,
            salesperson: `
                <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 8px 12px; font-size: 0.8rem; color: #1e40af;">
                    <strong>🛒 Salesperson Restrictions:</strong>
                    <ul style="margin: 4px 0 0 16px;">
                        <li><strong>CANNOT</strong> access Stock Taking, Damaged Stock, Cash Book, Reports, or Administration.</li>
                        <li><strong>CAN</strong> process POS sales, Credit items, Customer Returns, Proformas & Stock Transfers.</li>
                    </ul>
                </div>`,
            storekeeper: `
                <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 8px 12px; font-size: 0.8rem; color: #166534;">
                    <strong>📦 Storekeeper Access:</strong>
                    <ul style="margin: 4px 0 0 16px;">
                        <li><strong>CAN</strong> receive Purchasing stock, dispatch/confirm Stock Transfers, manage Stock Taking & Damaged stock.</li>
                        <li>Restricted from Cash Book, Profit Reports, and Administration.</li>
                    </ul>
                </div>`,
            cashier: `
                <div style="background: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 6px; padding: 8px 12px; font-size: 0.8rem; color: #5b21b6;">
                    <strong>💵 Cashier Access:</strong>
                    <ul style="margin: 4px 0 0 16px;">
                        <li><strong>CAN</strong> process POS Sales, Cash/M-Pesa/Split Payments, Returns, Debt Payments & Daily Reconciliation.</li>
                        <li>Restricted from Stock Taking, Cash Book balances, Reports & Administration.</li>
                    </ul>
                </div>`
        };

        explEl.innerHTML = explanations[role] || explanations.salesperson;
    }

    saveEmployeeFromForm() {
        try {
            window.db.assertAdmin('manage employees');
        } catch (err) {
            window.showToast(err.message, 'error');
            return;
        }

        const id = document.getElementById('emp-id').value;
        const name = document.getElementById('emp-name').value.trim();
        const username = document.getElementById('emp-username').value.trim().toLowerCase();
        const phone = document.getElementById('emp-phone').value.trim();
        const role = document.getElementById('emp-role').value;
        const pin = document.getElementById('emp-pin').value.trim();
        const active = document.getElementById('emp-active').checked;

        if (!name || !username || (!id && !pin)) {
            window.showToast('Please fill in Name, Username, and PIN.', 'warning');
            return;
        }

        const existing = window.db.getUsers().find(u => u.username === username && u.id !== id);
        if (existing) {
            window.showToast('This username is already taken by another employee.', 'error');
            return;
        }

        const userObj = {
            id: id || ('usr-' + Date.now()),
            name,
            username,
            phone,
            role,
            active,
            updatedAt: new Date().toISOString()
        };

        if (pin) userObj.pin = pin;   // blank PIN on an existing employee = keep the current one
        try {
            window.db.saveUser(userObj);
            window.showToast(`Employee "${name}" saved successfully!`, 'success');
            this.closeModal();
            this.renderEmployeeTable();
            window.auth.updateUI();
        } catch (err) {
            window.showToast(err.message, 'error');
        }
    }

    editEmployee(id) {
        if (!window.auth.isAdmin()) return;
        const user = window.db.getUserById(id);
        if (user) {
            this.showEmployeeModal(user);
        }
    }

    deleteEmployee(id) {
        if (!window.auth.isAdmin()) {
            window.showToast('403 Forbidden: Administrator access only.', 'error');
            return;
        }
        const user = window.db.getUserById(id);
        if (!user) return;
        if (user.username === 'admin') {
            window.showToast('Cannot delete default Administrator account.', 'error');
            return;
        }
        if (confirm(`Are you sure you want to delete employee "${user.name}"?`)) {
            try {
                window.db.deleteUser(id);
                window.showToast('Employee deleted.', 'info');
                this.renderEmployeeTable();
            } catch (err) {
                window.showToast(err.message, 'error');
            }
        }
    }

    closeModal() {
        const modal = document.getElementById('employee-modal');
        if (modal) modal.classList.remove('active');
    }
}

window.employeeManager = new EmployeeManager();
