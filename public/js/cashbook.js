/**
 * Bygrace Electronics Shop - Cash Book & Branch Expense Tracking Module
 * Manages daily cash & bank inflows, outflows, branch expenses comparison,
 * cash-to-bank transfers, real-time drawer balance calculations, and daily reconciliation history.
 */

class CashBookManager {
    constructor() {
        this.currentFilter = 'today'; // 'today' | 'week' | 'month' | 'all'
        this.locationFilter = 'all';
        this.specificDate = '';
        this._eventsBound = false;
    }

    init() {
        this.renderBalances();
        if (!this.checkAccess()) return;
        this.populateLocationFilter();
        this.renderCashBook();
        this.renderBranchExpensesSummary();
        if (window.reconciliationManager) window.reconciliationManager.init();
        this.bindEvents();
    }

    initExpensePage() {
        this.renderExpensePage();
        this.bindEvents();
    }

    renderExpensePage() {
        const tbody = document.getElementById('expense-page-table-body');
        if (!tbody) return;
        const curr = window.db.getSettings().currency || 'KES';
        const entries = window.db.getCashBook().filter(e => e.type === 'outflow' && !['Internal Transfer', 'Customer Refund', 'Voided Sale Reversal'].includes(e.category))
            .sort((a, b) => `${b.date} ${b.time || ''}`.localeCompare(`${a.date} ${a.time || ''}`));
        tbody.innerHTML = entries.length ? entries.map(e => `<tr><td>${e.date} ${e.time || ''}</td><td>${window.db.getLocationName(e.locationId || 'loc-2')}</td><td><strong>${e.category}</strong><div><small>${e.description || ''}</small></div></td><td>${(e.account || 'cash').toUpperCase()}</td><td>${curr} ${((Number(e.cashAmount) || 0) + (Number(e.bankAmount) || 0)).toLocaleString()}</td><td>${e.recordedBy || ''}</td></tr>`).join('') : '<tr><td colspan="6" style="text-align:center;padding:1.5rem;color:#94a3b8;">No expenses recorded yet.</td></tr>';
    }

    checkAccess() {
        const hasAccess = window.auth.can('cashbook');
        const content = document.getElementById('cashbook-content');
        const deniedBox = document.getElementById('cashbook-access-denied');

        if (!hasAccess) {
            if (content) content.style.display = 'none';
            if (deniedBox) deniedBox.style.display = 'flex';
            return false;
        } else {
            if (content) content.style.display = 'block';
            if (deniedBox) deniedBox.style.display = 'none';
            return true;
        }
    }

    populateLocationFilter() {
        const sel = document.getElementById('cb-location-filter');
        if (!sel) return;
        const locs = window.db.getLocations();
        sel.innerHTML = '<option value="all">🏢 All Branches (Consolidated)</option>' + locs.map(l =>
            `<option value="${l.id}" ${this.locationFilter === l.id ? 'selected' : ''}>📍 ${l.name}</option>`
        ).join('');
    }

    renderBalances() {
        const balances = window.db.calculateBalances();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const cashEl = document.getElementById('cb-cash-balance');
        const bankEl = document.getElementById('cb-bank-balance');
        const totalEl = document.getElementById('cb-total-balance');

        const topCash = document.getElementById('top-bar-cash');
        const topBank = document.getElementById('top-bar-bank');

        if (cashEl) cashEl.textContent = `${curr} ${balances.cash.toLocaleString()}`;
        if (bankEl) bankEl.textContent = `${curr} ${balances.bank.toLocaleString()}`;
        if (totalEl) totalEl.textContent = `${curr} ${balances.total.toLocaleString()}`;

        if (topCash) topCash.textContent = `💵 Cash: ${curr} ${balances.cash.toLocaleString()}`;
        if (topBank) topBank.textContent = `🏦 Bank: ${curr} ${balances.bank.toLocaleString()}`;
    }

    renderBranchExpensesSummary() {
        const container = document.getElementById('cb-branch-expenses-summary');
        if (!container) return;

        const entries = window.db.getCashBook().filter(e =>
            e.type === 'outflow' &&
            e.category !== 'Internal Transfer' &&
            e.category !== 'Customer Refund' &&
            e.category !== 'Voided Sale Reversal'
        );
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const byLoc = {};
        window.db.getLocations().forEach(l => { byLoc[l.id] = { name: l.name, total: 0 }; });
        entries.forEach(e => {
            const lid = e.locationId || 'loc-2';
            if (!byLoc[lid]) byLoc[lid] = { name: window.db.getLocationName(lid), total: 0 };
            byLoc[lid].total += (Number(e.cashAmount) || 0) + (Number(e.bankAmount) || 0);
        });

        container.innerHTML = Object.values(byLoc).map(b => `
            <div style="display:flex;justify-content:space-between;padding:0.4rem 0;border-bottom:1px solid #f1f5f9;font-size:0.84rem;">
                <span>📍 ${b.name}</span>
                <strong style="color:#dc2626;">${curr} ${b.total.toLocaleString()}</strong>
            </div>
        `).join('');
    }

    renderCashBook() {
        const tbody = document.getElementById('cashbook-table-body');
        if (!tbody) return;

        let entries = window.db.getCashBook();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const today = new Date().toISOString().split('T')[0];

        if (this.specificDate) {
            entries = entries.filter(e => e.date === this.specificDate);
        } else if (this.currentFilter === 'today') {
            entries = entries.filter(e => e.date === today);
        } else if (this.currentFilter === 'week') {
            const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
            entries = entries.filter(e => e.date >= weekAgo);
        } else if (this.currentFilter === 'month') {
            const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
            entries = entries.filter(e => e.date >= monthAgo);
        }

        if (this.locationFilter !== 'all') {
            entries = entries.filter(e => e.locationId === this.locationFilter);
        }

        if (entries.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 2.5rem; color: #94a3b8;">
                        No cash book transactions found for the selected filter (${this.currentFilter.toUpperCase()}).
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = entries.map(e => {
            const isInflow = e.type === 'inflow';
            const cash = Number(e.cashAmount) || 0;
            const bank = Number(e.bankAmount) || 0;
            const locName = e.locationId ? window.db.getLocationName(e.locationId) : 'Main Shop';

            return `
                <tr>
                    <td>
                        <span style="font-family: monospace; font-weight: 700; color: #475569;">#${e.id}</span>
                        <div style="font-size: 0.72rem; color: #64748b;">${e.date} ${e.time || ''}</div>
                    </td>
                    <td>
                        <span class="badge ${isInflow ? 'badge-success' : 'badge-danger'}">
                            ${isInflow ? '⬇️ INFLOW' : '⬆️ OUTFLOW'}
                        </span>
                    </td>
                    <td>
                        <strong>${e.category}</strong>
                        <div style="font-size: 0.75rem; color: #64748b;">${e.description}</div>
                        <div style="font-size: 0.7rem; color: #0284c7;">📍 ${locName}</div>
                    </td>
                    <td>
                        <span class="badge ${e.account === 'cash' ? 'badge-success' : (e.account === 'bank' ? 'badge-info' : 'badge-neutral')}">
                            ${(e.account || 'cash').toUpperCase()}
                        </span>
                    </td>
                    <td style="color: ${cash > 0 ? (isInflow ? '#059669' : '#dc2626') : '#94a3b8'}; font-weight: 700;">
                        ${cash > 0 ? (isInflow ? '+' : '-') + curr + ' ' + cash.toLocaleString() : '-'}
                    </td>
                    <td style="color: ${bank > 0 ? (isInflow ? '#0284c7' : '#dc2626') : '#94a3b8'}; font-weight: 700;">
                        ${bank > 0 ? (isInflow ? '+' : '-') + curr + ' ' + bank.toLocaleString() : '-'}
                    </td>
                    <td>
                        <small style="color: #475569;">${e.recordedBy || 'Admin'}</small>
                    </td>
                </tr>
            `;
        }).join('');

        this.renderBalances();
        this.renderBranchExpensesSummary();
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        document.querySelectorAll('.cb-filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.cb-filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentFilter = btn.getAttribute('data-filter');
                this.specificDate = '';
                const dateInput = document.getElementById('cb-specific-date');
                if (dateInput) dateInput.value = '';
                this.renderCashBook();
            });
        });

        const specificDate = document.getElementById('cb-specific-date');
        if (specificDate) specificDate.addEventListener('change', e => {
            this.specificDate = e.target.value;
            if (this.specificDate) {
                this.currentFilter = 'specific day';
                document.querySelectorAll('.cb-filter-btn').forEach(b => b.classList.remove('active'));
            } else {
                this.currentFilter = 'today';
                const todayBtn = document.querySelector('.cb-filter-btn[data-filter="today"]');
                if (todayBtn) todayBtn.classList.add('active');
            }
            this.renderCashBook();
        });

        const locSel = document.getElementById('cb-location-filter');
        if (locSel) {
            locSel.addEventListener('change', (e) => {
                this.locationFilter = e.target.value;
                this.renderCashBook();
            });
        }

        const addExpBtn = document.getElementById('btn-add-expense');
        if (addExpBtn) {
            addExpBtn.addEventListener('click', () => this.showExpenseModal());
        }
        const expensePageAddBtn = document.getElementById('btn-expense-page-add');
        if (expensePageAddBtn) expensePageAddBtn.addEventListener('click', () => this.showExpenseModal());

        const expForm = document.getElementById('expense-form');
        if (expForm) {
            expForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveExpenseFromForm();
            });
        }

        const transferBtn = document.getElementById('btn-cash-transfer');
        if (transferBtn) {
            transferBtn.addEventListener('click', () => this.showTransferModal());
        }

        const transferForm = document.getElementById('transfer-form');
        if (transferForm) {
            transferForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveTransferFromForm();
            });
        }
    }

    showExpenseModal() {
        const modal = document.getElementById('expense-modal');
        const form = document.getElementById('expense-form');
        if (!modal || !form) return;

        form.reset();
        const expLocSelect = document.getElementById('exp-location');
        if (expLocSelect) {
            const locs = window.db.getLocations();
            const activeLocId = window.db.getActiveLocationId();
            expLocSelect.innerHTML = locs.map(l =>
                `<option value="${l.id}" ${l.id === activeLocId ? 'selected' : ''}>${l.name}</option>`
            ).join('');
        }
        modal.classList.add('active');
    }

    saveExpenseFromForm() {
        const category = document.getElementById('exp-category').value;
        const amount = Number(document.getElementById('exp-amount').value) || 0;
        const account = document.getElementById('exp-account').value;
        const description = document.getElementById('exp-desc').value.trim();
        const expLocEl = document.getElementById('exp-location');
        const locationId = expLocEl ? expLocEl.value : window.db.getActiveLocationId();

        if (amount <= 0 || !description) {
            window.showToast('Please provide an expense amount and description.', 'warning');
            return;
        }
        if (category === 'Other Expense' && description.trim().length < 3) {
            window.showToast('Explain the other expense in the description.', 'warning');
            return;
        }

        const currentUser = window.auth.getCurrentUser();
        const now = new Date();

        window.db.addCashBookEntry({
            locationId: locationId,
            date: now.toISOString().split('T')[0],
            time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            type: 'outflow',
            category: category,
            account: account,
            cashAmount: account === 'cash' ? amount : 0,
            bankAmount: account === 'bank' ? amount : 0,
            description: description,
            recordedBy: currentUser ? currentUser.name : 'Manager'
        });

        window.showToast(`Expense of ${amount.toLocaleString()} logged under ${window.db.getLocationName(locationId)}!`, 'success');

        this.closeExpenseModal();
        this.renderCashBook();
        this.renderExpensePage();
    }

    closeExpenseModal() {
        const modal = document.getElementById('expense-modal');
        if (modal) modal.classList.remove('active');
    }

    showTransferModal() {
        const modal = document.getElementById('transfer-modal');
        const form = document.getElementById('transfer-form');
        if (!modal || !form) return;

        form.reset();
        modal.classList.add('active');
    }

    saveTransferFromForm() {
        const fromAccount = document.getElementById('trans-from').value;
        const toAccount = fromAccount === 'cash' ? 'bank' : 'cash';
        const amount = Number(document.getElementById('trans-amount').value) || 0;
        const ref = document.getElementById('trans-ref').value.trim();
        const notes = document.getElementById('trans-notes').value.trim();

        if (amount <= 0) {
            window.showToast('Please enter transfer amount.', 'warning');
            return;
        }

        const currentUser = window.auth.getCurrentUser();
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        window.db.addCashBookEntry({
            date: dateStr,
            time: timeStr,
            type: 'outflow',
            category: 'Internal Transfer',
            account: fromAccount,
            cashAmount: fromAccount === 'cash' ? amount : 0,
            bankAmount: fromAccount === 'bank' ? amount : 0,
            description: `Transfer to ${toAccount.toUpperCase()}${ref ? ' (Ref: ' + ref + ')' : ''}${notes ? ' - ' + notes : ''}`,
            recordedBy: currentUser ? currentUser.name : 'Manager'
        });

        window.db.addCashBookEntry({
            date: dateStr,
            time: timeStr,
            type: 'inflow',
            category: 'Internal Transfer',
            account: toAccount,
            cashAmount: toAccount === 'cash' ? amount : 0,
            bankAmount: toAccount === 'bank' ? amount : 0,
            description: `Transfer received from ${fromAccount.toUpperCase()}${ref ? ' (Ref: ' + ref + ')' : ''}`,
            recordedBy: currentUser ? currentUser.name : 'Manager'
        });

        window.showToast(`Transfer of ${amount.toLocaleString()} from ${fromAccount.toUpperCase()} to ${toAccount.toUpperCase()} completed!`, 'success');

        this.closeTransferModal();
        this.renderCashBook();
    }

    closeTransferModal() {
        const modal = document.getElementById('transfer-modal');
        if (modal) modal.classList.remove('active');
    }
}

window.cashBookManager = new CashBookManager();
