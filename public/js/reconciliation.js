/**
 * Bygrace Electronics Shop - Daily Cash & M-Pesa Reconciliation Module
 * Opening cash input, expected closing cash (opening + cash inflows - cash outflows),
 * actual counted cash input, variance display, M-Pesa expected vs actual.
 * Aligned cleanly with db.js CashBook & Reconciliation schemas.
 */

class ReconciliationManager {
    init() {
        this.renderReconciliationHistory();
        this.bindEvents();
    }

    // ================= Calculate Expected Figures for Today =================
    calculateExpected() {
        const today = new Date().toISOString().split('T')[0];
        const sales = window.db.getSales().filter(s => s.date === today && s.status !== 'voided');
        const cashbook = window.db.getCashBook().filter(e =>
            e.date === today && e.category !== 'Opening Balance' && e.category !== 'Internal Transfer'
        );
        const returns = window.db.getReturns().filter(r => r.date === today);

        let cashSales = 0, bankSales = 0, pendingMpesa = 0;
        sales.forEach(s => {
            cashSales += Number(s.amountPaidCash) || 0;
            if (s.mpesaVerificationStatus === 'pending_verification') {
                pendingMpesa += Number(s.amountPaidBank) || 0;
            } else {
                bankSales += Number(s.amountPaidBank) || 0;
            }
        });

        let cashDebtCollected = 0, bankDebtCollected = 0;
        let cashExpenses = 0, bankExpenses = 0;
        cashbook.forEach(e => {
            if (e.type === 'inflow' && e.category === 'Debt Payment') {
                cashDebtCollected += Number(e.cashAmount) || 0;
                bankDebtCollected += Number(e.bankAmount) || 0;
            } else if (e.type === 'outflow' && e.category !== 'Customer Refund' && e.category !== 'Voided Sale Reversal') {
                cashExpenses += Number(e.cashAmount) || 0;
                bankExpenses += Number(e.bankAmount) || 0;
            }
        });

        let cashRefunds = 0, bankRefunds = 0;
        returns.forEach(r => {
            if (r.refundMethod === 'cash') cashRefunds += Number(r.refundAmount) || 0;
            else if (r.refundMethod === 'bank') bankRefunds += Number(r.refundAmount) || 0;
        });

        return {
            cashSales: cashSales + cashDebtCollected,
            bankSales: bankSales + bankDebtCollected,
            pendingMpesa,
            cashExpenses,
            bankExpenses,
            cashRefunds,
            bankRefunds,
            expectedCashDelta: (cashSales + cashDebtCollected) - cashExpenses - cashRefunds,
            expectedBank: (bankSales + bankDebtCollected) - bankExpenses - bankRefunds
        };
    }

    // ================= Show Reconciliation Modal =================
    showReconciliationModal() {
        const modal = document.getElementById('cash-reconciliation-modal');
        if (!modal) return;

        const expected = this.calculateExpected();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        document.getElementById('recon-expected-cash-sales').textContent = `${curr} ${expected.cashSales.toLocaleString()}`;
        document.getElementById('recon-expected-cash-expenses').textContent = `${curr} ${expected.cashExpenses.toLocaleString()}`;
        document.getElementById('recon-expected-cash-refunds').textContent = `${curr} ${expected.cashRefunds.toLocaleString()}`;
        document.getElementById('recon-expected-cash-net').textContent = `${curr} ${expected.expectedCashDelta.toLocaleString()}`;
        document.getElementById('recon-expected-bank-sales').textContent = `${curr} ${expected.bankSales.toLocaleString()}`;
        document.getElementById('recon-expected-bank-expenses').textContent = `${curr} ${expected.bankExpenses.toLocaleString()}`;
        document.getElementById('recon-expected-bank-net').textContent = `${curr} ${expected.expectedBank.toLocaleString()}`;

        document.getElementById('recon-opening-cash').value = settings.cashBalance || 0;
        document.getElementById('recon-actual-cash').value = '';
        document.getElementById('recon-actual-bank').value = '';
        document.getElementById('recon-shift-notes').value = '';
        this.calculateVariance();

        modal.classList.add('active');
    }

    // ================= Calculate Variance Live =================
    calculateVariance() {
        const expected = this.calculateExpected();
        const openingCash = Number(document.getElementById('recon-opening-cash').value) || 0;
        const actualCash = document.getElementById('recon-actual-cash').value === '' ? null : Number(document.getElementById('recon-actual-cash').value);
        const actualBank = document.getElementById('recon-actual-bank').value === '' ? null : Number(document.getElementById('recon-actual-bank').value);

        const expectedClosingCash = openingCash + expected.expectedCashDelta;
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const expCloseEl = document.getElementById('recon-expected-closing-cash');
        if (expCloseEl) expCloseEl.textContent = `${curr} ${expectedClosingCash.toLocaleString()}`;

        const cashVarEl = document.getElementById('recon-cash-variance');
        const bankVarEl = document.getElementById('recon-bank-variance');

        if (cashVarEl) {
            if (actualCash === null) {
                cashVarEl.textContent = '-';
                cashVarEl.style.color = '#64748b';
            } else {
                const cashVariance = actualCash - expectedClosingCash;
                cashVarEl.textContent = `${cashVariance >= 0 ? '+' : ''}${curr} ${cashVariance.toLocaleString()} (${cashVariance === 0 ? 'Balanced' : (cashVariance > 0 ? 'Excess' : 'Shortage')})`;
                cashVarEl.style.color = cashVariance === 0 ? '#059669' : '#dc2626';
            }
        }

        if (bankVarEl) {
            if (actualBank === null) {
                bankVarEl.textContent = '-';
                bankVarEl.style.color = '#64748b';
            } else {
                const bankVariance = actualBank - expected.expectedBank;
                bankVarEl.textContent = `${bankVariance >= 0 ? '+' : ''}${curr} ${bankVariance.toLocaleString()} (${bankVariance === 0 ? 'Balanced' : (bankVariance > 0 ? 'Excess' : 'Shortage')})`;
                bankVarEl.style.color = bankVariance === 0 ? '#059669' : '#dc2626';
            }
        }
    }

    // ================= Save Reconciliation =================
    saveReconciliation() {
        const openingCash = Number(document.getElementById('recon-opening-cash').value) || 0;
        const actualCashInput = document.getElementById('recon-actual-cash').value;
        const actualBankInput = document.getElementById('recon-actual-bank').value;
        const shiftEl = document.getElementById('recon-shift-name');
        const shift = shiftEl ? shiftEl.value : 'Closing Shift';
        const notes = document.getElementById('recon-shift-notes').value.trim();

        if (actualCashInput === '' && actualBankInput === '') {
            window.showToast('Enter actual counted cash or M-Pesa/bank amount.', 'warning');
            return;
        }

        const actualCountedCash = Number(actualCashInput) || 0;
        const mpesaActual = Number(actualBankInput) || 0;

        const expected = this.calculateExpected();
        const expectedClosingCash = openingCash + expected.expectedCashDelta;
        const mpesaExpected = expected.expectedBank;

        const cashVariance = actualCountedCash - expectedClosingCash;
        const mpesaVariance = mpesaActual - mpesaExpected;

        const currentUser = window.auth.getCurrentUser();
        const locationId = window.db.getActiveLocationId();
        const locationName = window.db.getLocationName(locationId);

        const rec = {
            date: new Date().toISOString().split('T')[0],
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            locationId,
            locationName,
            shift,
            cashierId: currentUser ? currentUser.id : 'usr-1',
            cashierName: currentUser ? currentUser.name : 'Manager',
            openingCash,
            expectedClosingCash,
            actualCountedCash,
            variance: cashVariance,
            mpesaExpected,
            mpesaActual,
            mpesaVariance,
            explanation: notes || (cashVariance === 0 && mpesaVariance === 0 ? 'Balanced drawer & M-Pesa' : 'Reconciled with variance'),
            status: (cashVariance === 0 && mpesaVariance === 0) ? 'verified' : 'variance'
        };

        window.db.addReconciliation(rec);
        window.showToast('Daily cash & M-Pesa reconciliation saved!', 'success');

        document.getElementById('cash-reconciliation-modal').classList.remove('active');
        this.renderReconciliationHistory();
        if (window.dailyOperations) window.dailyOperations.closeDay();
    }

    // ================= Render History =================
    renderReconciliationHistory() {
        const tbody = document.getElementById('reconciliation-history-body');
        if (!tbody) return;

        const recs = window.db.getReconciliations();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        if (recs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#94a3b8;padding:2rem;">No daily reconciliations recorded yet. Click "Daily Cash & M-Pesa Reconciliation" to start.</td></tr>`;
            return;
        }

        tbody.innerHTML = recs.map(r => {
            const cashVar = Number(r.variance) || 0;
            const mpesaVar = Number(r.mpesaVariance) || 0;
            const balanced = cashVar === 0 && mpesaVar === 0;
            const statusBadge = balanced
                ? '<span class="badge badge-success">✅ Balanced</span>'
                : '<span class="badge badge-danger">⚠️ Variance</span>';
            return `
                <tr>
                    <td>
                        <div style="font-weight:700;">${r.date} <small style="color:#64748b;">(${r.shift || 'Shift'})</small></div>
                        <div style="font-size:0.72rem;color:#64748b;">${r.time} | 📍 ${r.locationName || '-'}</div>
                    </td>
                    <td>${curr} ${(Number(r.openingCash) || 0).toLocaleString()}</td>
                    <td>${curr} ${(Number(r.expectedClosingCash) || 0).toLocaleString()}</td>
                    <td>${curr} ${(Number(r.actualCountedCash) || 0).toLocaleString()}</td>
                    <td style="font-weight:700;color:${cashVar === 0 ? '#059669' : '#dc2626'};">
                        ${cashVar >= 0 ? '+' : ''}${curr} ${cashVar.toLocaleString()}
                    </td>
                    <td style="font-weight:700;color:${mpesaVar === 0 ? '#059669' : '#dc2626'};">
                        ${mpesaVar >= 0 ? '+' : ''}${curr} ${mpesaVar.toLocaleString()}
                    </td>
                    <td>
                        ${statusBadge}
                        <div style="font-size:0.7rem;color:#64748b;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${r.explanation || ''}">${r.explanation || ''}</div>
                    </td>
                    <td><small>${r.cashierName || '-'}</small></td>
                </tr>
            `;
        }).join('');
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        const openBtn = document.getElementById('btn-daily-reconciliation');
        if (openBtn) {
            openBtn.addEventListener('click', () => this.showReconciliationModal());
        }

        const saveBtn = document.getElementById('btn-save-reconciliation');
        if (saveBtn) {
            saveBtn.addEventListener('click', () => this.saveReconciliation());
        }

        ['recon-opening-cash', 'recon-actual-cash', 'recon-actual-bank'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('input', () => this.calculateVariance());
            }
        });
    }
}

window.reconciliationManager = new ReconciliationManager();
