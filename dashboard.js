/**
 * Bygrace Electronics Shop - Management Dashboard Module
 * Executive overview: Today's Sales, Expenses, Profit, Outstanding Credit,
 * Supplier Balances, Low Stock Alerts, Pending Transfers & Offline Sync,
 * Real-time Cashier & Branch Sales, Fast-Moving Products.
 */

class DashboardManager {
    init() {
        if (!this.checkAccess()) return;
        this.renderDashboard();
    }

    checkAccess() {
        const hasAccess = window.auth.can('dashboard');
        const content = document.getElementById('dashboard-content');
        const deniedBox = document.getElementById('dashboard-access-denied');

        if (!hasAccess) {
            if (content) content.style.display = 'none';
            if (deniedBox) deniedBox.style.display = 'flex';
            return false;
        }
        if (content) content.style.display = 'block';
        if (deniedBox) deniedBox.style.display = 'none';
        return true;
    }

    renderDashboard() {
        const container = document.getElementById('tab-dashboard');
        if (!container) return;

        const metrics = window.db.calculateDashboardMetrics();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const setEl = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.textContent = text;
        };

        setEl('dash-today-sales', `${curr} ${metrics.todaySales.toLocaleString()}`);
        setEl('dash-today-expenses', `${curr} ${metrics.todayExpenses.toLocaleString()}`);
        setEl('dash-customer-debt', `${curr} ${metrics.totalCustomerDebts.toLocaleString()}`);
        setEl('dash-supplier-debt', `${curr} ${metrics.totalSupplierBalances.toLocaleString()}`);
        setEl('dash-low-stock-count', metrics.lowStockCount);
        setEl('dash-stock-valuation', `${curr} ${metrics.currentStockValuation.toLocaleString()}`);
        setEl('dash-today-profit', `${curr} ${metrics.todayProfit.toLocaleString()}`);
        setEl('dash-pending-transfers', metrics.pendingTransfersCount);

        const profitEl = document.getElementById('dash-today-profit');
        if (profitEl) profitEl.style.color = metrics.todayProfit >= 0 ? '#059669' : '#dc2626';

        // Cashier Sales in Real Time
        const cashierListEl = document.getElementById('dash-cashier-sales-list');
        if (cashierListEl) {
            const entries = Object.entries(metrics.cashierSales);
            if (entries.length === 0) {
                cashierListEl.innerHTML = `<div style="color: #94a3b8; font-size: 0.85rem; padding: 1rem 0;">No sales recorded by staff today yet.</div>`;
            } else {
                cashierListEl.innerHTML = entries.map(([cashier, amt]) => `
                    <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.65rem 0; border-bottom: 1px solid #f1f5f9;">
                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                            <div style="width: 28px; height: 28px; border-radius: 50%; background: #eff6ff; color: #2563eb; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.75rem;">
                                ${cashier.slice(0, 2).toUpperCase()}
                            </div>
                            <span style="font-weight: 600; font-size: 0.85rem; color: #0f172a;">${cashier}</span>
                        </div>
                        <strong style="color: #059669; font-size: 0.9rem;">${curr} ${amt.toLocaleString()}</strong>
                    </div>
                `).join('');
            }
        }

        // Sales by Shop & Store in Real Time
        const locationListEl = document.getElementById('dash-location-sales-list');
        if (locationListEl) {
            const locEntries = Object.entries(metrics.locationSales);
            if (locEntries.length === 0) {
                locationListEl.innerHTML = `<div style="color: #94a3b8; font-size: 0.85rem; padding: 1rem 0;">No sales recorded across branches today yet.</div>`;
            } else {
                locationListEl.innerHTML = locEntries.map(([loc, amt]) => `
                    <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.65rem 0; border-bottom: 1px solid #f1f5f9;">
                        <div style="font-weight: 700; font-size: 0.85rem; color: #0f172a;">📍 ${loc}</div>
                        <strong style="color: #2563eb; font-size: 0.9rem;">${curr} ${amt.toLocaleString()}</strong>
                    </div>
                `).join('');
            }
        }

        // Payment Collections Today (Cash vs M-Pesa/Bank vs Credit + Pending Offline/M-Pesa)
        const payColEl = document.getElementById('dash-payment-collections');
        if (payColEl) {
            payColEl.innerHTML = `
                <div style="display: flex; justify-content: space-between; padding: 0.5rem 0; border-bottom: 1px solid #f1f5f9;">
                    <span>💵 Cash Collected Today:</span>
                    <strong style="color: #059669;">${curr} ${metrics.cashCollected.toLocaleString()}</strong>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 0.5rem 0; border-bottom: 1px solid #f1f5f9;">
                    <span>🏦 Confirmed M-Pesa & Bank:</span>
                    <strong style="color: #0284c7;">${curr} ${metrics.bankMpesaCollected.toLocaleString()}</strong>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 0.5rem 0; border-bottom: 1px solid #f1f5f9;">
                    <span>📋 Credit Sales Today:</span>
                    <strong style="color: #d97706;">${curr} ${metrics.creditSalesToday.toLocaleString()}</strong>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 0.5rem 0;">
                    <span>🔄 Pending Offline Sync / M-Pesa Verify:</span>
                    <strong style="color: ${(metrics.pendingSyncCount + metrics.pendingMpesaCount) > 0 ? '#dc2626' : '#059669'};">${metrics.pendingSyncCount} Sync / ${metrics.pendingMpesaCount} M-Pesa</strong>
                </div>
            `;
        }

        // Fast Moving Products (30 days)
        const fastEl = document.getElementById('dash-fast-moving-list');
        if (fastEl) {
            if (!metrics.fastMovingProducts || metrics.fastMovingProducts.length === 0) {
                fastEl.innerHTML = `<div style="color:#94a3b8;font-size:0.85rem;">No product movement logged yet.</div>`;
            } else {
                fastEl.innerHTML = metrics.fastMovingProducts.map((p, i) => `
                    <div style="display:flex;justify-content:space-between;padding:0.45rem 0;border-bottom:1px solid #f1f5f9;font-size:0.83rem;">
                        <div><strong>${i + 1}. ${p.name}</strong> <small style="color:#64748b;">(${p.piecesSold} pcs)</small></div>
                        <strong style="color:#059669;">${curr} ${p.revenue.toLocaleString()}</strong>
                    </div>
                `).join('');
            }
        }

        this.renderLowStockAlerts();
    }

    renderLowStockAlerts() {
        const tbody = document.getElementById('dash-low-stock-body');
        if (!tbody) return;

        const items = window.db.getItems().filter(i => (Number(i.stockPieces) || 0) <= (Number(i.minStockAlert) || 10));
        if (items.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #059669; padding: 1rem;">✅ All electronic products are sufficiently stocked!</td></tr>`;
            return;
        }

        tbody.innerHTML = items.slice(0, 8).map(it => {
            const breakdown = window.db.breakdownStock(it.stockPieces, it.piecesPerCtn, it.piecesPerPkt);
            return `
                <tr>
                    <td><code>${it.code}</code></td>
                    <td><strong>${it.name}</strong></td>
                    <td><span class="badge badge-warning">${it.category}</span></td>
                    <td style="color: #dc2626; font-weight: 800;">${breakdown.displayText} (${it.stockPieces} pcs)</td>
                    <td>
                        <button class="btn btn-secondary btn-sm" onclick="app.switchTab('transfers')">🚚 Transfer</button>
                    </td>
                </tr>
            `;
        }).join('');
    }
}

window.dashboardManager = new DashboardManager();
