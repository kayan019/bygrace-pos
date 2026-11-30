/**
 * Bygrace Electronics Shop - Profit Analytics & Daily/Weekly/Monthly Sales Reports
 * Supports single date / weekly / monthly / custom date range,
 * Total COGS, Gross Profit, Net Profit, Profit by Product / Employee / Shop-Store,
 * Operating Expense breakdown, Completed-sale lock (Manager/Admin PIN to void),
 * Offline M-Pesa verification, CSV (Excel) & PDF Report exports.
 */

class ReportsManager {
    constructor() {
        const today = new Date().toISOString().split('T')[0];
        this.periodMode = 'today'; // 'today' | 'yesterday' | 'week' | 'month' | 'single' | 'custom'
        this.startDate = today;
        this.endDate = today;
        this.filterLocation = 'all';
        this.filterCashier = 'all';
        this.filterPayment = 'all';
        this.filterTier = 'all';
        this._eventsBound = false;
    }

    init() {
        if (!this.checkAccess()) return;
        this.setupDatePickers();
        this.populateLocationFilter();
        this.populateCashierFilter();
        this.renderReports();
        this.bindEvents();
    }

    checkAccess() {
        const hasAccess = window.auth.can('reports');
        const content = document.getElementById('reports-content');
        const deniedBox = document.getElementById('reports-access-denied');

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

    setupDatePickers() {
        const selected = document.getElementById('report-date-picker');
        if (selected) selected.value = this.startDate;
        const startEl = document.getElementById('report-start-date');
        const endEl = document.getElementById('report-end-date');
        if (startEl) startEl.value = this.startDate;
        if (endEl) endEl.value = this.endDate;
    }

    setPeriod(mode) {
        this.periodMode = mode;
        const today = new Date();
        const isoToday = today.toISOString().split('T')[0];

        if (mode === 'today') {
            this.startDate = isoToday;
            this.endDate = isoToday;
        } else if (mode === 'yesterday') {
            const y = new Date(today.getTime() - 86400000).toISOString().split('T')[0];
            this.startDate = y;
            this.endDate = y;
        } else if (mode === 'week') {
            const w = new Date(today.getTime() - 6 * 86400000).toISOString().split('T')[0];
            this.startDate = w;
            this.endDate = isoToday;
        } else if (mode === 'month') {
            this.startDate = isoToday.slice(0, 8) + '01';
            this.endDate = isoToday;
        }

        this.setupDatePickers();
        this.renderReports();
    }

    populateLocationFilter() {
        const select = document.getElementById('report-location-filter');
        if (!select) return;
        const locations = window.db.getLocations();
        select.innerHTML = '<option value="all">🏢 All Locations (Consolidated)</option>' + locations.map(l => `
            <option value="${l.id}" ${this.filterLocation === l.id ? 'selected' : ''}>${l.name}</option>
        `).join('');
    }

    populateCashierFilter() {
        const select = document.getElementById('report-cashier-filter');
        if (!select) return;
        const users = window.db.getUsers();
        select.innerHTML = '<option value="all">All Cashiers / Staff</option>' + users.map(u => `
            <option value="${u.id}" ${this.filterCashier === u.id ? 'selected' : ''}>${u.name} (${u.role})</option>
        `).join('');
    }

    getFilteredSales() {
        let sales = window.db.getSales();

        if (this.startDate) sales = sales.filter(s => s.date >= this.startDate);
        if (this.endDate) sales = sales.filter(s => s.date <= this.endDate);
        if (this.filterLocation !== 'all') sales = sales.filter(s => s.locationId === this.filterLocation);
        if (this.filterCashier !== 'all') sales = sales.filter(s => s.cashierId === this.filterCashier);
        if (this.filterPayment !== 'all') sales = sales.filter(s => s.paymentMethod === this.filterPayment);
        if (this.filterTier !== 'all') sales = sales.filter(s => s.pricingTier === this.filterTier);

        return sales;
    }

    renderReports() {
        const sales = this.getFilteredSales();
        const activeSales = sales.filter(s => s.status !== 'voided');
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const profitData = window.db.calculateProfitReport(
            this.startDate,
            this.endDate,
            this.filterLocation,
            this.filterCashier
        );

        let totalCash = 0;
        let totalBank = 0;
        let totalCredit = 0;
        activeSales.forEach(s => {
            totalCash += Number(s.amountPaidCash) || 0;
            if (s.mpesaVerificationStatus !== 'pending_verification') {
                totalBank += Number(s.amountPaidBank) || 0;
            }
            if (s.paymentMethod === 'credit') totalCredit += Number(s.grandTotal) || 0;
        });

        const setEl = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.textContent = text;
        };

        setEl('rep-gross-sales', `${curr} ${profitData.netSales.toLocaleString()}`);
        setEl('rep-cash-sales', `${curr} ${totalCash.toLocaleString()}`);
        setEl('rep-bank-sales', `${curr} ${totalBank.toLocaleString()}`);
        setEl('rep-credit-sales', `${curr} ${totalCredit.toLocaleString()}`);
        setEl('rep-total-returns', `${curr} ${profitData.totalReturns.toLocaleString()}`);
        setEl('rep-total-cogs', `${curr} ${profitData.totalCOGS.toLocaleString()}`);
        setEl('rep-profit-estimate', `${curr} ${profitData.grossProfit.toLocaleString()} (${profitData.grossMarginPercent}%)`);
        setEl('rep-total-expenses', `${curr} ${profitData.totalExpenses.toLocaleString()}`);
        setEl('rep-net-profit', `${curr} ${profitData.netProfit.toLocaleString()}`);
        setEl('rep-tx-count', activeSales.length);

        const netProfitEl = document.getElementById('rep-net-profit');
        if (netProfitEl) netProfitEl.style.color = profitData.netProfit >= 0 ? '#059669' : '#dc2626';

        this.renderSalesTable(sales);
        this.renderReturnsTable();
        this.renderProfitBreakdownTables(profitData);
    }

    renderReturnsTable() {
        const tbody = document.getElementById('reports-returns-body');
        if (!tbody) return;
        let returns = window.db.getReturns();
        if (this.startDate) returns = returns.filter(r => r.date >= this.startDate);
        if (this.endDate) returns = returns.filter(r => r.date <= this.endDate);
        if (this.filterLocation !== 'all') returns = returns.filter(r => r.locationId === this.filterLocation);
        const curr = window.db.getSettings().currency || 'KES';
        if (!returns.length) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:1.5rem;color:#94a3b8;">No approved returns for the selected date and location.</td></tr>';
            return;
        }
        tbody.innerHTML = returns.map(r => `<tr>
            <td><strong>${r.id}</strong><div><small>${r.date} ${r.time || ''}</small></div></td>
            <td>${r.receiptId || 'Direct return'}</td><td>${r.customerName || 'Customer'}</td>
            <td>${r.itemName} (${r.itemCode})<div><small>${r.qty} ${(r.unit || 'pcs').toUpperCase()}</small></div></td>
            <td>${(r.refundMethod || 'cash').toUpperCase()}</td><td>${curr} ${(Number(r.refundAmount) || 0).toLocaleString()}</td>
        </tr>`).join('');
    }

    renderSalesTable(sales) {
        const tbody = document.getElementById('reports-table-body');
        if (!tbody) return;

        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        if (sales.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 2.5rem; color: #94a3b8;">
                        <div style="font-size: 2rem; margin-bottom: 0.5rem;">📅</div>
                        <p style="font-weight: 600;">No Sales Found (${this.startDate} to ${this.endDate})</p>
                        <small>Try switching the period preset or date range above.</small>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = sales.map(s => {
            const itemsSummary = s.items.map(it => `${it.qty} ${it.unit} ${it.name}`).join(', ');
            const isVoided = s.status === 'voided';
            const needsMpesaVerify = s.mpesaVerificationStatus === 'pending_verification' && !isVoided;

            return `
                <tr style="${isVoided ? 'opacity:0.6;background:#fff1f2;' : ''}">
                    <td>
                        <span style="font-family: monospace; font-weight: 700; color: ${isVoided ? '#dc2626' : '#2563eb'};">#${s.id}</span>
                        <div style="font-size: 0.72rem; color: #64748b;">${s.date} ${s.time}</div>
                        ${isVoided ? `<span class="badge badge-danger">VOIDED</span>` : `<span class="badge badge-neutral" title="Completed sales cannot be edited by staff">🔒 Locked</span>`}
                    </td>
                    <td>
                        <div style="font-weight: 700;">${s.customerName}</div>
                        <div style="font-size: 0.72rem; color: #64748b;">By: ${s.cashierName} | 📍 ${s.locationName || 'Main Shop'}</div>
                        ${s.voidReason ? `<div style="font-size:0.7rem;color:#dc2626;">Void: ${s.voidReason} (${s.voidedBy})</div>` : ''}
                    </td>
                    <td>
                        <div style="font-size: 0.78rem; max-width: 230px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${itemsSummary}">
                            ${itemsSummary}
                        </div>
                        <div style="font-size: 0.72rem; color: #64748b;">${s.items.length} line(s)</div>
                    </td>
                    <td>
                        <span class="badge ${s.pricingTier === 'wholesale' ? 'badge-info' : (s.pricingTier === 'special' ? 'badge-warning' : 'badge-neutral')}">
                            ${(s.pricingTier || 'retail').toUpperCase()}
                        </span>
                    </td>
                    <td>
                        <span class="badge ${s.paymentMethod === 'cash' ? 'badge-success' : (s.paymentMethod === 'bank' ? 'badge-info' : (s.paymentMethod === 'credit' ? 'badge-danger' : 'badge-warning'))}">
                            ${s.paymentMethod.toUpperCase()}
                        </span>
                        ${needsMpesaVerify ? `<div><button class="btn btn-accent btn-sm" style="margin-top:3px;font-size:0.68rem;" onclick="reportsManager.verifyOfflineMpesa('${s.id}')">⚠️ Verify M-Pesa</button></div>` : ''}
                        ${s.bankReference ? `<div style="font-size: 0.7rem; color: #64748b;">Ref: ${s.bankReference}</div>` : ''}
                    </td>
                    <td>
                        <strong style="font-size: 0.95rem; color: #0f172a;${isVoided ? 'text-decoration:line-through;' : ''}">${curr} ${(Number(s.grandTotal) || 0).toLocaleString()}</strong>
                        ${s.discount > 0 ? `<div style="font-size: 0.7rem; color: #059669;">Disc: -${s.discount}</div>` : ''}
                    </td>
                    <td>
                        <div style="display:flex;gap:0.3rem;flex-wrap:wrap;">
                            <button class="btn btn-outline btn-sm" onclick="reportsManager.viewReceipt('${s.id}')" title="Print Receipt">🖨️</button>
                            ${!isVoided ? `<button class="btn btn-outline btn-sm" onclick="reportsManager.createDeliveryNote('${s.id}')" title="Delivery Note">📄</button>` : ''}
                            ${!isVoided ? `<button class="btn btn-outline btn-sm" style="color:#dc2626;" onclick="reportsManager.requestVoidSale('${s.id}')" title="Manager/Admin Authorized Void">🚫</button>` : ''}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    renderProfitBreakdownTables(profitData) {
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        // 1. Gross Profit per Product
        const prodEl = document.getElementById('rep-product-profit-body');
        if (prodEl) {
            if (profitData.productProfits.length === 0) {
                prodEl.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:1rem;">No product sales data in range.</td></tr>`;
            } else {
                prodEl.innerHTML = profitData.productProfits.map(p => {
                    const margin = p.revenue > 0 ? ((p.grossProfit / p.revenue) * 100).toFixed(1) : '0.0';
                    return `
                        <tr>
                            <td><code>${p.code}</code> <strong>${p.name}</strong></td>
                            <td>${p.piecesSold} pcs</td>
                            <td>${curr} ${p.revenue.toLocaleString()}</td>
                            <td>${curr} ${p.cogs.toLocaleString()}</td>
                            <td style="font-weight:800;color:${p.grossProfit >= 0 ? '#059669' : '#dc2626'};">${curr} ${p.grossProfit.toLocaleString()} (${margin}%)</td>
                        </tr>
                    `;
                }).join('');
            }
        }

        // 2. Profit by Employee
        const empEl = document.getElementById('rep-employee-profit-body');
        if (empEl) {
            if (profitData.employeeProfits.length === 0) {
                empEl.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#94a3b8;padding:1rem;">No staff sales in range.</td></tr>`;
            } else {
                empEl.innerHTML = profitData.employeeProfits.map(e => `
                    <tr>
                        <td><strong>${e.name}</strong></td>
                        <td>${e.txCount}</td>
                        <td>${curr} ${e.sales.toLocaleString()}</td>
                        <td style="font-weight:800;color:#059669;">${curr} ${e.grossProfit.toLocaleString()}</td>
                    </tr>
                `).join('');
            }
        }

        // 3. Profit & Expenses by Shop / Store
        const locEl = document.getElementById('rep-location-profit-body');
        if (locEl) {
            if (profitData.locationProfits.length === 0) {
                locEl.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:1rem;">No branch activity in range.</td></tr>`;
            } else {
                locEl.innerHTML = profitData.locationProfits.map(l => {
                    const net = l.grossProfit - (l.expenses || 0);
                    return `
                        <tr>
                            <td><strong>📍 ${l.name}</strong></td>
                            <td>${curr} ${l.sales.toLocaleString()}</td>
                            <td>${curr} ${l.grossProfit.toLocaleString()}</td>
                            <td style="color:#dc2626;">${curr} ${(l.expenses || 0).toLocaleString()}</td>
                            <td style="font-weight:800;color:${net >= 0 ? '#059669' : '#dc2626'};">${curr} ${net.toLocaleString()}</td>
                        </tr>
                    `;
                }).join('');
            }
        }

        // 4. Expenses by Category
        const expEl = document.getElementById('rep-expense-category-list');
        if (expEl) {
            const entries = Object.entries(profitData.expensesByCategory);
            if (entries.length === 0) {
                expEl.innerHTML = `<div style="color:#94a3b8;font-size:0.85rem;padding:0.75rem 0;">No operating expenses recorded in selected period.</div>`;
            } else {
                expEl.innerHTML = entries.map(([cat, amt]) => `
                    <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid #f1f5f9;">
                        <span>${cat}</span>
                        <strong style="color:#dc2626;">${curr} ${amt.toLocaleString()}</strong>
                    </div>
                `).join('');
            }
        }
    }

    verifyOfflineMpesa(saleId) {
        const ref = prompt('Enter verified M-Pesa / Bank Transaction Code to confirm payment:');
        if (ref === null) return;
        const user = window.auth.getCurrentUser();
        const updated = window.db.verifyMpesaPayment(saleId, ref.trim(), user);
        if (updated) {
            window.showToast(`M-Pesa payment for #${saleId} verified & credited to Cash Book!`, 'success');
            this.renderReports();
            if (window.cashBookManager) window.cashBookManager.renderBalances();
        }
    }

    requestVoidSale(saleId) {
        const pin = prompt('Completed sales are locked. Enter Manager or Administrator PIN to authorize voiding this sale:');
        if (pin === null) return;
        const authUser = window.auth.verifyAdminOrManagerPin(pin);
        if (!authUser) {
            window.showToast('Authorization failed: Invalid Manager/Administrator PIN.', 'error');
            return;
        }
        const reason = prompt(`Authorized by ${authUser.name}.\nEnter mandatory reason for voiding Receipt #${saleId}:`);
        if (!reason || !reason.trim()) {
            window.showToast('Void cancelled: A written reason is required.', 'warning');
            return;
        }
        try {
            window.db.authorizeSaleAdjustment(saleId, 'void', reason, authUser);
            window.showToast(`Receipt #${saleId} voided cleanly; stock and balances reversed.`, 'info');
            this.renderReports();
            if (window.cashBookManager) window.cashBookManager.renderBalances();
            if (window.posTerminal) window.posTerminal.renderCatalog();
        } catch (err) {
            window.showToast(err.message, 'error');
        }
    }

    createDeliveryNote(saleId) {
        if (window.proformaManager) {
            window.proformaManager.showDeliveryNoteModal(saleId);
        }
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        document.querySelectorAll('.rep-period-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.rep-period-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.setPeriod(btn.getAttribute('data-period'));
            });
        });

        const startEl = document.getElementById('report-start-date');
        const endEl = document.getElementById('report-end-date');
        if (startEl) {
            startEl.addEventListener('change', (e) => {
                this.periodMode = 'custom';
                this.startDate = e.target.value;
                this.renderReports();
            });
        }
        if (endEl) {
            endEl.addEventListener('change', (e) => {
                this.periodMode = 'custom';
                this.endDate = e.target.value;
                this.renderReports();
            });
        }

        const selectedDate = document.getElementById('report-date-picker');
        if (selectedDate) selectedDate.addEventListener('change', e => {
            if (!e.target.value) return;
            this.periodMode = 'single';
            this.startDate = e.target.value;
            this.endDate = e.target.value;
            this.renderReports();
        });
        const todayBtn = document.getElementById('btn-report-today');
        if (todayBtn) todayBtn.addEventListener('click', () => this.setPeriod('today'));
        const yesterdayBtn = document.getElementById('btn-report-yesterday');
        if (yesterdayBtn) yesterdayBtn.addEventListener('click', () => this.setPeriod('yesterday'));

        const locFilter = document.getElementById('report-location-filter');
        if (locFilter) {
            locFilter.addEventListener('change', (e) => {
                this.filterLocation = e.target.value;
                this.renderReports();
            });
        }

        const cashierFilter = document.getElementById('report-cashier-filter');
        if (cashierFilter) {
            cashierFilter.addEventListener('change', (e) => {
                this.filterCashier = e.target.value;
                this.renderReports();
            });
        }

        const payFilter = document.getElementById('report-payment-filter');
        if (payFilter) {
            payFilter.addEventListener('change', (e) => {
                this.filterPayment = e.target.value;
                this.renderReports();
            });
        }

        const tierFilter = document.getElementById('report-tier-filter');
        if (tierFilter) {
            tierFilter.addEventListener('change', (e) => {
                this.filterTier = e.target.value;
                this.renderReports();
            });
        }

        const exportBtn = document.getElementById('btn-export-sales-csv');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportSalesToCSV());
        }

        const pdfBtn = document.getElementById('btn-export-report-pdf');
        if (pdfBtn) {
            pdfBtn.addEventListener('click', () => this.printPDFReport());
        }
    }

    viewReceipt(saleId) {
        const sale = window.db.getSales().find(s => s.id === saleId);
        if (sale && window.posTerminal) {
            window.posTerminal.showReceiptModal(sale, 'other');
        }
    }

    exportSalesToCSV() {
        const sales = this.getFilteredSales();
        if (sales.length === 0) {
            window.showToast('No sales data to export for this period.', 'warning');
            return;
        }

        let csv = 'ReceiptID,Date,Time,Branch,Cashier,Customer,Tier,PaymentMethod,Status,Subtotal,Discount,GrandTotal,CashPaid,BankPaid,ItemsSummary\n';
        sales.forEach(s => {
            const itemsStr = s.items.map(i => `${i.qty}x ${i.name} [${i.unit}]`).join('; ').replace(/"/g, '""');
            csv += `"${s.id}","${s.date}","${s.time}","${s.locationName || ''}","${s.cashierName}","${s.customerName}","${s.pricingTier}","${s.paymentMethod}","${s.status || 'completed'}",${s.subtotal},${s.discount},${s.grandTotal},${s.amountPaidCash},${s.amountPaidBank},"${itemsStr}"\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `Bygrace_Sales_Profit_${this.startDate}_to_${this.endDate}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.showToast('Excel-ready Sales CSV exported!', 'success');
    }

    printPDFReport() {
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';
        const profitData = window.db.calculateProfitReport(this.startDate, this.endDate, this.filterLocation, this.filterCashier);
        const printContainer = document.getElementById('report-print-wrapper');
        if (!printContainer) {
            window.print();
            return;
        }

        printContainer.innerHTML = `
            <div style="font-family: Arial, sans-serif; color: #0f172a; padding: 16px;">
                <h1 style="margin:0;font-size:20px;">${settings.shopName} — Business Profit & Sales Report</h1>
                <p style="margin:4px 0 12px;color:#475569;font-size:12px;">Period: ${this.startDate} to ${this.endDate} | Generated: ${new Date().toLocaleString()}</p>
                <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:12px;">
                    <tr>
                        <td style="border:1px solid #cbd5e1;padding:8px;">Net Sales<br><strong>${curr} ${profitData.netSales.toLocaleString()}</strong></td>
                        <td style="border:1px solid #cbd5e1;padding:8px;">Total COGS<br><strong>${curr} ${profitData.totalCOGS.toLocaleString()}</strong></td>
                        <td style="border:1px solid #cbd5e1;padding:8px;">Gross Profit<br><strong>${curr} ${profitData.grossProfit.toLocaleString()} (${profitData.grossMarginPercent}%)</strong></td>
                        <td style="border:1px solid #cbd5e1;padding:8px;">Expenses<br><strong>${curr} ${profitData.totalExpenses.toLocaleString()}</strong></td>
                        <td style="border:1px solid #cbd5e1;padding:8px;">Net Profit<br><strong>${curr} ${profitData.netProfit.toLocaleString()}</strong></td>
                    </tr>
                </table>
                <h3 style="font-size:14px;margin:12px 0 6px;">Gross Profit by Product</h3>
                <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:14px;">
                    <thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:5px;text-align:left;">Product</th><th style="border:1px solid #cbd5e1;padding:5px;">Pcs Sold</th><th style="border:1px solid #cbd5e1;padding:5px;">Revenue</th><th style="border:1px solid #cbd5e1;padding:5px;">COGS</th><th style="border:1px solid #cbd5e1;padding:5px;">Gross Profit</th></tr></thead>
                    <tbody>
                        ${profitData.productProfits.map(p => `<tr><td style="border:1px solid #e2e8f0;padding:4px;">[${p.code}] ${p.name}</td><td style="border:1px solid #e2e8f0;padding:4px;text-align:center;">${p.piecesSold}</td><td style="border:1px solid #e2e8f0;padding:4px;text-align:right;">${curr} ${p.revenue.toLocaleString()}</td><td style="border:1px solid #e2e8f0;padding:4px;text-align:right;">${curr} ${p.cogs.toLocaleString()}</td><td style="border:1px solid #e2e8f0;padding:4px;text-align:right;"><strong>${curr} ${p.grossProfit.toLocaleString()}</strong></td></tr>`).join('')}
                    </tbody>
                </table>
                <h3 style="font-size:14px;margin:12px 0 6px;">Profit by Employee & Shop/Store</h3>
                <table style="width:100%;border-collapse:collapse;font-size:11px;">
                    <thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:5px;text-align:left;">Branch / Shop</th><th style="border:1px solid #cbd5e1;padding:5px;">Sales</th><th style="border:1px solid #cbd5e1;padding:5px;">Gross Profit</th><th style="border:1px solid #cbd5e1;padding:5px;">Branch Expenses</th></tr></thead>
                    <tbody>
                        ${profitData.locationProfits.map(l => `<tr><td style="border:1px solid #e2e8f0;padding:4px;">${l.name}</td><td style="border:1px solid #e2e8f0;padding:4px;text-align:right;">${curr} ${l.sales.toLocaleString()}</td><td style="border:1px solid #e2e8f0;padding:4px;text-align:right;">${curr} ${l.grossProfit.toLocaleString()}</td><td style="border:1px solid #e2e8f0;padding:4px;text-align:right;">${curr} ${(l.expenses || 0).toLocaleString()}</td></tr>`).join('')}
                    </tbody>
                </table>
            </div>
        `;

        document.body.classList.add('printing-report');
        window.print();
        setTimeout(() => {
            document.body.classList.remove('printing-report');
            printContainer.innerHTML = '';
        }, 800);
    }
}

window.reportsManager = new ReportsManager();
