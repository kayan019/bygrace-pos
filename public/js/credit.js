/**
 * Bygrace Electronics Shop - Credit Customers & Debtors Module
 * Displays all saved customer items clearly (Customer Name, Item, Qty, Date, Status),
 * allows authorized staff to view/edit/update saved items across sessions,
 * enforces credit limits, generates Outstanding Customer Credit Reports & SMS reminders,
 * and records cash/bank debt settlements.
 */

class CreditManager {
    constructor() {
        this.selectedCustomerId = null;
        this.creditSalesDate = '';
        this._eventsBound = false;
    }

    init() {
        this.renderAllSavedItemsTable();
        this.renderCustomerList();
        this.bindEvents();
    }

    // ================= All Saved Customer Credit Items Overview =================
    renderAllSavedItemsTable() {
        const tbody = document.getElementById('credit-all-saved-items-body');
        if (!tbody) return;

        const customers = window.db.getCustomers();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';
        const statusFilter = (document.getElementById('credit-saved-status-filter') || {}).value || 'all';
        const searchQ = ((document.getElementById('credit-saved-search') || {}).value || '').trim().toLowerCase();

        const rows = [];
        customers.forEach(c => {
            const list = c.itemsWishlist || [];
            list.forEach((it, idx) => {
                const status = it.status || 'Pending';
                const addedDate = it.addedDate || (c.createdAt ? c.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]);
                if (statusFilter !== 'all' && status !== statusFilter) return;
                if (searchQ && !c.name.toLowerCase().includes(searchQ) && !it.name.toLowerCase().includes(searchQ) && !(it.itemCode || '').toLowerCase().includes(searchQ)) return;
                rows.push({ customer: c, item: it, idx, status, addedDate });
            });
        });

        const badgeEl = document.getElementById('credit-saved-items-count');
        if (badgeEl) badgeEl.textContent = rows.length;

        if (rows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:1.5rem;">No saved customer items match the current filter.</td></tr>`;
            return;
        }

        tbody.innerHTML = rows.map(r => `
            <tr>
                <td>
                    <a href="#" onclick="event.preventDefault(); creditManager.selectCustomer('${r.customer.id}')" style="font-weight:700;color:#1e3a8a;text-decoration:none;">
                        ${r.customer.name}
                    </a>
                    <div style="font-size:0.72rem;color:#64748b;">${r.customer.phone || ''}</div>
                </td>
                <td>
                    <div style="font-weight:700;">${r.item.name}</div>
                    <div style="font-size:0.72rem;color:#64748b;">Code: <code>${r.item.itemCode}</code></div>
                </td>
                <td><strong>${r.item.qty} ${(r.item.unit || 'pcs').toUpperCase()}</strong></td>
                <td><code>${r.addedDate}</code></td>
                <td>${this.renderSavedItemStatusBadge(r.status)}${this.renderReturnRequestBadge(r.customer.id, r.item.id)}</td>
                <td><strong>${curr} ${(Number(r.item.total) || 0).toLocaleString()}</strong></td>
                <td>
                    <div style="display:flex;gap:0.3rem;">
                        <button class="btn btn-outline btn-sm" onclick="creditManager.requestSavedItemReturn('${r.customer.id}', ${r.idx})" title="Submit item return request">↩️ Return</button>
                        <button class="btn btn-primary btn-sm" onclick="creditManager.selectCustomer('${r.customer.id}')" title="Open Customer">👁️ View</button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    renderSavedItemStatusBadge(status) {
        const s = status || 'Pending';
        if (s === 'Supplied (On Credit)') return `<span class="badge badge-success">${s}</span>`;
        if (s === 'Ready for Collection') return `<span class="badge badge-info">${s}</span>`;
        if (s === 'Reserved') return `<span class="badge badge-warning">${s}</span>`;
        if (s === 'Cancelled') return `<span class="badge badge-danger">${s}</span>`;
        return `<span class="badge badge-neutral">${s}</span>`;
    }

    renderReturnRequestBadge(customerId, savedItemId) {
        const request = window.db.getApprovalRequests()
            .filter(r => r.customerId === customerId && (r.savedItemId === savedItemId || r.returnEntry?.savedItemId === savedItemId))
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
        if (!request) return '';
        const labels = { pending: ['Return Pending', 'badge-warning'], approved: ['Return Approved', 'badge-success'], declined: ['Return Declined', 'badge-danger'] };
        const [label, badge] = labels[request.status] || ['Return Pending', 'badge-warning'];
        return `<div style="margin-top:3px;"><span class="badge ${badge}">${label}</span></div>`;
    }

    renderCustomerList() {
        const container = document.getElementById('credit-customers-container');
        if (!container) return;

        const customers = window.db.getCustomers();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        this.renderAllSavedItemsTable();

        if (customers.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 3rem; color: #94a3b8;">
                    <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">👥</div>
                    <p style="font-weight: 600;">No Credit Customers Found</p>
                    <small>Click "Add Credit Customer" to register a wholesale or regular credit client.</small>
                </div>
            `;
            return;
        }

        const totalDebt = customers.reduce((sum, c) => sum + (c.currentBalance || 0), 0);
        const debtBadge = document.getElementById('credit-total-receivables');
        if (debtBadge) debtBadge.textContent = `${curr} ${totalDebt.toLocaleString()}`;

        container.innerHTML = customers.map(c => {
            const hasItems = c.itemsWishlist && c.itemsWishlist.length > 0;
            const itemsCount = hasItems ? c.itemsWishlist.length : 0;
            const isSelected = this.selectedCustomerId === c.id;
            const limit = Number(c.creditLimit) || 0;
            const overLimit = limit > 0 && (c.currentBalance || 0) > limit;

            return `
                <div class="card credit-customer-card ${isSelected ? 'active-credit-card' : ''}" 
                    style="margin-bottom: 0.85rem; cursor: pointer; border-left: 4px solid ${overLimit ? '#dc2626' : (c.currentBalance > 0 ? '#f59e0b' : '#10b981')};"
                    onclick="creditManager.selectCustomer('${c.id}')">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <div>
                            <div style="font-size: 1rem; font-weight: 800; color: #0f172a;">${c.name}</div>
                            <div style="font-size: 0.78rem; color: #64748b; margin-top: 2px;">
                                📞 ${c.phone || 'No phone'} | 📍 ${c.location || 'N/A'}
                            </div>
                        </div>
                        <div style="text-align: right;">
                            <div style="font-size: 0.72rem; color: #64748b; text-transform: uppercase; font-weight: 600;">Balance Owed</div>
                            <div style="font-size: 1.15rem; font-weight: 900; color: ${c.currentBalance > 0 ? '#dc2626' : '#059669'};">
                                ${curr} ${(c.currentBalance || 0).toLocaleString()}
                            </div>
                            <div style="font-size: 0.68rem; color: #64748b;">Limit: ${curr} ${limit.toLocaleString()}</div>
                        </div>
                    </div>

                    <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 0.75rem; padding-top: 0.5rem; border-top: 1px dashed #e2e8f0;">
                        <span class="badge ${hasItems ? 'badge-info' : 'badge-neutral'}">
                            📦 ${itemsCount} Saved Item${itemsCount !== 1 ? 's' : ''}
                        </span>
                        <div style="display: flex; gap: 0.35rem;">
                            <button class="btn btn-outline btn-sm" onclick="event.stopPropagation(); creditManager.sendDebtSms('${c.id}')" title="Send SMS Reminder">📱 SMS</button>
                            <button class="btn btn-outline btn-sm" onclick="event.stopPropagation(); creditManager.showPaymentModal('${c.id}')">
                                💵 Pay Debt
                            </button>
                            <button class="btn btn-primary btn-sm" onclick="event.stopPropagation(); creditManager.selectCustomer('${c.id}')">
                                📋 View
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        if (!this.selectedCustomerId && customers.length > 0) {
            this.selectCustomer(customers[0].id);
        } else if (this.selectedCustomerId) {
            this.selectCustomer(this.selectedCustomerId);
        }
    }

    selectCustomer(customerId) {
        this.selectedCustomerId = customerId;
        const customer = window.db.getCustomerById(customerId);
        if (!customer) return;

        const detailPanel = document.getElementById('credit-customer-detail-panel');
        if (!detailPanel) return;

        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';
        const items = customer.itemsWishlist || [];
        const wishlistTotal = items.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
        const limit = Number(customer.creditLimit) || 0;
        const bal = Number(customer.currentBalance) || 0;
        const utilPct = limit > 0 ? Math.min(100, Math.round((bal / limit) * 100)) : 0;

        detailPanel.innerHTML = `
            <div class="card" style="box-shadow: var(--shadow-md);">
                <div class="card-header">
                    <div>
                        <span class="badge badge-info" style="margin-bottom: 4px;">CREDIT CUSTOMER PROFILE</span>
                        <h3 class="card-title" style="font-size: 1.25rem;">${customer.name}</h3>
                        <p style="font-size: 0.8rem; color: #64748b;">
                            📞 ${customer.phone} | 📍 ${customer.location} | Credit Limit: <strong>${curr} ${limit.toLocaleString()}</strong>
                        </p>
                    </div>
                    <div style="display: flex; gap: 0.45rem; flex-wrap: wrap;">
                        <button class="btn btn-outline btn-sm" onclick="creditManager.editCustomer('${customer.id}')">✏️ Edit Client</button>
                        <button class="btn btn-outline btn-sm" onclick="creditManager.sendDebtSms('${customer.id}')">📱 SMS Reminder</button>
                        <button class="btn btn-outline btn-sm" onclick="creditManager.showPaymentModal('${customer.id}')">💵 Record Payment</button>
                    </div>
                </div>

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1rem;">
                    <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: var(--radius-md); padding: 0.85rem;">
                        <div style="font-size: 0.72rem; text-transform: uppercase; font-weight: 700; color: #991b1b;">Current Outstanding Debt</div>
                        <div style="font-size: 1.45rem; font-weight: 900; color: #dc2626; margin-top: 2px;">
                            ${curr} ${bal.toLocaleString()}
                        </div>
                        <div style="font-size:0.72rem;color:#64748b;margin-top:4px;">Credit Limit Used: <strong>${utilPct}%</strong> (${curr} ${Math.max(0, limit - bal).toLocaleString()} available)</div>
                    </div>
                    <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: var(--radius-md); padding: 0.85rem;">
                        <div style="font-size: 0.72rem; text-transform: uppercase; font-weight: 700; color: #1e40af;">Saved Items Value (${items.length})</div>
                        <div style="font-size: 1.45rem; font-weight: 900; color: #2563eb; margin-top: 2px;">
                            ${curr} ${wishlistTotal.toLocaleString()}
                        </div>
                        <div style="font-size:0.72rem;color:#64748b;margin-top:4px;">Persisted across sessions for authorization & fulfillment</div>
                    </div>
                </div>

                <!-- Customer Saved Items -->
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; flex-wrap:wrap; gap:0.5rem;">
                    <div>
                        <h4 style="font-size: 0.95rem; font-weight: 700; color: #0f172a;">
                            Saved Items for ${customer.name}
                        </h4>
                        <span style="font-size: 0.75rem; color: #64748b;">Customer name, item, quantity, date saved, status & amounts</span>
                    </div>
                    <div style="display: flex; gap: 0.5rem;">
                        <button class="btn btn-secondary btn-sm" onclick="creditManager.showAddItemModal('${customer.id}')">
                            ➕ Add Saved Item
                        </button>
                        <button class="btn btn-primary btn-sm" onclick="creditManager.printCustomerCreditReceipt('${customer.id}')">
                            🖨️ Print Credit Receipt
                        </button>
                    </div>
                </div>

                <div class="table-container" style="margin-bottom: 1rem;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Item & Code</th>
                                <th>Qty & Unit</th>
                                <th>Date Saved</th>
                                <th>Status</th>
                                <th style="text-align: right;">Unit Price</th>
                                <th style="text-align: right;">Total</th>
                                <th style="text-align: center;">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${items.length === 0 ? `
                                <tr>
                                    <td colspan="7" style="text-align: center; padding: 2rem; color: #94a3b8;">
                                        No items currently saved for ${customer.name}. Click "➕ Add Saved Item" to record wanted or credit items.
                                    </td>
                                </tr>
                            ` : items.map((it, idx) => `
                                <tr>
                                    <td>
                                        <strong>${it.name}</strong>
                                        <div style="font-size:0.72rem;color:#64748b;"><code>${it.itemCode}</code></div>
                                    </td>
                                    <td><strong>${it.qty} ${(it.unit || 'pcs').toUpperCase()}</strong></td>
                                    <td><code>${it.addedDate || '-'}</code></td>
                                    <td>${this.renderSavedItemStatusBadge(it.status || 'Pending')}${this.renderReturnRequestBadge(customer.id, it.id)}</td>
                                    <td style="text-align: right;">${curr} ${Number(it.price).toLocaleString()}</td>
                                    <td style="text-align: right;"><strong>${curr} ${Number(it.total).toLocaleString()}</strong></td>
                                    <td style="text-align: center;">
                                        <button class="btn btn-outline btn-sm" onclick="creditManager.requestSavedItemReturn('${customer.id}', ${idx})" title="Submit item return request">↩️ Return</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                ${this.renderCreditSalesSection(customer, curr)}

                ${items.length > 0 ? `
                    <div style="display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 0.5rem;">
                        <button class="btn btn-accent btn-sm" onclick="creditManager.dispatchItemsAsCreditSale('${customer.id}')">
                            🚚 Dispatch Saved Items as Credit Sale
                        </button>
                    </div>
                ` : ''}

                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: var(--radius-sm); padding: 0.75rem; margin-top: 1rem; font-size: 0.8rem;">
                    <strong>Customer Notes:</strong> ${customer.notes || 'No special notes recorded.'}
                </div>
            </div>
        `;
    }

    requestSavedItemReturn(customerId, idx) {
        const customer = window.db.getCustomerById(customerId);
        const saved = customer && customer.itemsWishlist && customer.itemsWishlist[idx];
        if (!saved) return;
        const reason = window.prompt(`Reason for returning ${saved.name}:`, '');
        if (reason === null) return;
        if (!reason.trim()) { window.showToast('Enter the reason for the return.', 'warning'); return; }

        if (saved.status === 'Supplied (On Credit)') {
            const sales = window.db.getSales()
                .filter(s => s.customerId === customerId && s.paymentMethod === 'credit' && s.status !== 'voided')
                .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
            const match = sales.find(s => (s.items || []).some(line => line.itemId === saved.itemId));
            if (!match) { window.showToast('Could not find the credit receipt for this supplied item.', 'error'); return; }
            window.returnsManager.startCreditReturn(match.id, saved.itemId, saved.id, reason.trim(), saved.qty);
            return;
        }

        window.db.createApprovalRequest({
            type: 'saved_item_return', customerId, savedItemId: saved.id,
            customerName: customer.name, itemId: saved.itemId, itemCode: saved.itemCode,
            itemName: saved.name, qty: saved.qty, unit: saved.unit, refundAmount: 0,
            locationName: window.db.getActiveLocation().name, receiptId: 'Saved item', reason: reason.trim()
        });
        window.showToast('Return request submitted. A manager or administrator must approve it.', 'success');
        if (window.requestsManager) window.requestsManager.render();
    }

    // Everything this customer took on credit through the POS (from the sales records)
    renderCreditSalesSection(customer, curr) {
        const sales = window.db.getSales()
            .filter(sl => sl.customerId === customer.id && sl.paymentMethod === 'credit' && sl.status !== 'voided')
            .filter(sl => !this.creditSalesDate || sl.date === this.creditSalesDate)
            .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        const rows = [];
        sales.forEach(sl => {
            (sl.items || []).forEach(it => {
                const item = window.db.getItemById(it.itemId);
                const relatedRequests = window.db.getApprovalRequests()
                    .filter(r => r.type === 'customer_return' && r.receiptId === sl.id && r.itemId === it.itemId)
                    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
                const pendingRequest = relatedRequests.find(r => r.status === 'pending');
                const latestRequest = relatedRequests[0];
                const soldPieces = item ? window.db.unitToPieces(item, it.unit, it.qty) : Number(it.qty || 0);
                const returnedPieces = item ? window.db.getReturns().filter(r => r.receiptId === sl.id && r.itemId === it.itemId).reduce((sum, r) => sum + window.db.unitToPieces(item, r.unit, r.qty), 0) : 0;
                const returnStatus = pendingRequest ? 'RETURN PENDING' : (latestRequest?.status === 'approved' ? 'RETURN APPROVED' : (latestRequest?.status === 'declined' ? 'RETURN DECLINED' : 'GIVEN ON CREDIT'));
                const returnBadge = returnStatus === 'RETURN APPROVED' ? 'badge-success' : (returnStatus === 'RETURN DECLINED' ? 'badge-danger' : (returnStatus === 'RETURN PENDING' ? 'badge-warning' : 'badge-neutral'));
                const action = pendingRequest ? '<span class="badge badge-warning">Awaiting Review</span>' : (returnedPieces >= soldPieces ? '—' : `<button class="btn btn-outline btn-sm" onclick="returnsManager.startCreditReturn('${sl.id}','${it.itemId}')">↩️ Return</button>`);
                rows.push(`
                    <tr>
                        <td><strong>${it.name}</strong><div style="font-size:0.72rem;color:#64748b;"><code>${it.code || it.itemCode || ''}</code></div></td>
                        <td><strong>${it.qty} ${(it.unit || 'pcs').toUpperCase()}</strong></td>
                        <td><code>${sl.date || '-'}</code></td>
                        <td><code>${sl.id}</code></td>
                        <td><span class="badge ${returnBadge}" ${returnStatus === 'RETURN APPROVED' ? 'style="text-decoration:line-through;opacity:.8;"' : ''}>${returnStatus}</span></td>
                        <td style="text-align: right;">${curr} ${Number(it.unitPrice || it.price || 0).toLocaleString()}</td>
                        <td style="text-align: right;"><strong>${curr} ${Number(it.total || 0).toLocaleString()}</strong></td>
                        <td>${action}</td>
                    </tr>`);
            });
        });
        const total = sales.reduce((sum, sl) => sum + (Number(sl.grandTotal) || 0), 0);
        return `
            <div style="margin: 1.25rem 0 0.5rem;">
                <h4 style="font-size: 0.95rem; font-weight: 700; color: #0f172a;">Items Given on Credit (${sales.length} sale${sales.length === 1 ? '' : 's'}${sales.length ? ' · ' + curr + ' ' + total.toLocaleString() : ''})</h4>
                <span style="font-size: 0.75rem; color: #64748b;">Every item sold to ${customer.name} on credit from the Sales screen, with its date and receipt number</span>
                <label style="display:flex;align-items:center;gap:.4rem;margin-top:.5rem;font-size:.8rem;">Show credited sales for <input type="date" class="form-control credit-sales-date-filter" value="${this.creditSalesDate}" style="width:160px;"></label>
            </div>
            <div class="table-container" style="margin-bottom: 1rem;">
                <table class="data-table">
                    <thead><tr><th>Item & Code</th><th>Qty & Unit</th><th>Date</th><th>Receipt</th><th>Status</th><th style="text-align:right;">Unit Price</th><th style="text-align:right;">Total</th><th>Action</th></tr></thead>
                    <tbody>
                        ${rows.length ? rows.join('') : `<tr><td colspan="8" style="text-align:center;padding:1.25rem;color:#94a3b8;">No credit sales recorded for ${customer.name} on the selected date. Any part of the debt entered manually (opening balance) shows only in the outstanding debt above.</td></tr>`}
                    </tbody>
                </table>
            </div>`;
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        document.addEventListener('change', e => {
            if (!e.target.matches('.credit-sales-date-filter')) return;
            this.creditSalesDate = e.target.value;
            if (this.selectedCustomerId) this.renderCustomerList();
        });

        const addBtn = document.getElementById('btn-add-customer');
        if (addBtn) addBtn.addEventListener('click', () => this.showCustomerModal());

        const reportBtn = document.getElementById('btn-credit-outstanding-report');
        if (reportBtn) reportBtn.addEventListener('click', () => this.showOutstandingCreditReport());

        const customerForm = document.getElementById('customer-form');
        if (customerForm) {
            customerForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveCustomerFromForm();
            });
        }

        const paymentForm = document.getElementById('debt-payment-form');
        if (paymentForm) {
            paymentForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.processDebtPaymentFromForm();
            });
        }

        const addItemForm = document.getElementById('credit-add-item-form');
        if (addItemForm) {
            addItemForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveItemToCustomerFromForm();
            });
        }

        const editSavedForm = document.getElementById('credit-edit-saved-form');
        if (editSavedForm) {
            editSavedForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveEditedCustomerItem();
            });
        }

        const statusFilter = document.getElementById('credit-saved-status-filter');
        if (statusFilter) statusFilter.addEventListener('change', () => this.renderAllSavedItemsTable());

        const savedSearch = document.getElementById('credit-saved-search');
        if (savedSearch) savedSearch.addEventListener('input', () => this.renderAllSavedItemsTable());
    }

    // ================= Outstanding Credit Report & SMS =================
    showOutstandingCreditReport() {
        const modal = document.getElementById('credit-report-modal');
        const tbody = document.getElementById('credit-report-body');
        if (!modal || !tbody) return;

        const customers = window.db.getCustomers();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const totalReceivables = customers.reduce((s, c) => s + (Number(c.currentBalance) || 0), 0);
        const totalLimit = customers.reduce((s, c) => s + (Number(c.creditLimit) || 0), 0);
        const summaryEl = document.getElementById('credit-report-summary');
        if (summaryEl) {
            summaryEl.innerHTML = `Total Outstanding Credit: <strong style="color:#dc2626;">${curr} ${totalReceivables.toLocaleString()}</strong> across ${customers.filter(c => (c.currentBalance || 0) > 0).length} debtor(s) (Total Limits Granted: ${curr} ${totalLimit.toLocaleString()})`;
        }

        tbody.innerHTML = customers.map(c => {
            const bal = Number(c.currentBalance) || 0;
            const limit = Number(c.creditLimit) || 0;
            const avail = Math.max(0, limit - bal);
            const savedVal = (c.itemsWishlist || []).reduce((s, it) => s + (Number(it.total) || 0), 0);
            const status = bal === 0 ? '<span class="badge badge-success">Settled</span>'
                : (limit > 0 && bal > limit ? '<span class="badge badge-danger">Over Limit</span>' : '<span class="badge badge-warning">Outstanding</span>');
            return `
                <tr>
                    <td><strong>${c.name}</strong><div style="font-size:0.72rem;color:#64748b;">${c.phone || ''}</div></td>
                    <td>${curr} ${limit.toLocaleString()}</td>
                    <td style="font-weight:800;color:${bal > 0 ? '#dc2626' : '#059669'};">${curr} ${bal.toLocaleString()}</td>
                    <td>${curr} ${avail.toLocaleString()}</td>
                    <td>${curr} ${savedVal.toLocaleString()} (${(c.itemsWishlist || []).length})</td>
                    <td>${status}</td>
                </tr>
            `;
        }).join('');

        modal.classList.add('active');
    }

    exportOutstandingCreditCSV() {
        const customers = window.db.getCustomers();
        let csv = 'Customer,Phone,Location,CreditLimit,OutstandingBalance,AvailableCredit,SavedItemsValue\n';
        customers.forEach(c => {
            const bal = Number(c.currentBalance) || 0;
            const limit = Number(c.creditLimit) || 0;
            const avail = Math.max(0, limit - bal);
            const savedVal = (c.itemsWishlist || []).reduce((s, it) => s + (Number(it.total) || 0), 0);
            csv += `"${c.name}","${c.phone || ''}","${c.location || ''}",${limit},${bal},${avail},${savedVal}\n`;
        });
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Bygrace_Credit_Report_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.showToast('Credit report exported to CSV!', 'success');
    }

    sendDebtSms(customerId) {
        const c = window.db.getCustomerById(customerId);
        if (!c) return;
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';
        const defaultMsg = `Dear ${c.name}, reminder from ${settings.shopName}: your current account balance is ${curr} ${(c.currentBalance || 0).toLocaleString()}. Thank you for your business. Tel: ${settings.phone}`;
        const msg = prompt(`SMS Message for ${c.name} (${c.phone || 'No Phone'}):`, defaultMsg);
        if (msg === null) return;

        window.db.logSmsNotification({
            customerId: c.id,
            customerName: c.name,
            phone: c.phone || 'N/A',
            message: msg
        });
        if (c.phone) {
            window.open(`sms:${c.phone}?body=${encodeURIComponent(msg)}`, '_blank');
        }
        window.showToast(`SMS notification logged for ${c.name}.`, 'success');
    }

    // ================= Customer CRUD =================
    showCustomerModal(customer = null) {
        const modal = document.getElementById('customer-modal');
        const form = document.getElementById('customer-form');
        const title = document.getElementById('customer-modal-title');
        if (!modal || !form) return;

        form.reset();
        if (customer) {
            title.textContent = 'Edit Credit Customer';
            document.getElementById('cust-form-id').value = customer.id;
            document.getElementById('cust-form-name').value = customer.name;
            document.getElementById('cust-form-phone').value = customer.phone || '';
            document.getElementById('cust-form-location').value = customer.location || '';
            document.getElementById('cust-form-limit').value = customer.creditLimit || 50000;
            document.getElementById('cust-form-balance').value = customer.currentBalance || 0;
            document.getElementById('cust-form-notes').value = customer.notes || '';
        } else {
            title.textContent = 'Add New Credit Customer';
            document.getElementById('cust-form-id').value = '';
            document.getElementById('cust-form-limit').value = 50000;
            document.getElementById('cust-form-balance').value = 0;
        }

        modal.classList.add('active');
    }

    saveCustomerFromForm() {
        const id = document.getElementById('cust-form-id').value;
        const name = document.getElementById('cust-form-name').value.trim();
        const phone = document.getElementById('cust-form-phone').value.trim();
        const location = document.getElementById('cust-form-location').value.trim();
        const limit = Number(document.getElementById('cust-form-limit').value) || 0;
        const balance = Number(document.getElementById('cust-form-balance').value) || 0;
        const notes = document.getElementById('cust-form-notes').value.trim();

        if (!name) {
            window.showToast('Please enter customer name.', 'warning');
            return;
        }

        const existing = id ? window.db.getCustomerById(id) : null;
        const customerObj = {
            id: id || ('cust-' + Date.now()),
            name,
            phone,
            location,
            creditLimit: limit,
            currentBalance: balance,
            notes,
            itemsWishlist: existing ? (existing.itemsWishlist || []) : []
        };

        window.db.saveCustomer(customerObj);
        window.showToast(`Customer "${name}" saved successfully!`, 'success');

        this.closeCustomerModal();
        this.selectedCustomerId = customerObj.id;
        this.renderCustomerList();

        if (window.posTerminal) window.posTerminal.renderCustomerDropdown();
    }

    editCustomer(id) {
        const customer = window.db.getCustomerById(id);
        if (customer) this.showCustomerModal(customer);
    }

    closeCustomerModal() {
        const modal = document.getElementById('customer-modal');
        if (modal) modal.classList.remove('active');
    }

    // ================= Saved Customer Items (View / Add / Update) =================
    showAddItemModal(customerId) {
        const modal = document.getElementById('credit-add-item-modal');
        if (!modal) return;

        document.getElementById('credit-item-cust-id').value = customerId;
        const select = document.getElementById('credit-item-select');
        const items = window.db.getItems();

        select.innerHTML = '<option value="">-- Choose Electronic Item --</option>' + items.map(i => `
            <option value="${i.id}" data-code="${i.code}" data-name="${i.name}">
                [${i.code}] ${i.name} (Wholesale Ctn: ${i.wholesalePriceCtn} / Pcs: ${i.wholesalePricePcs})
            </option>
        `).join('');

        const updateCreditPrice = () => {
            const opt = select.selectedOptions[0];
            if (opt && opt.value) {
                const item = window.db.getItemById(opt.value);
                const unit = document.getElementById('credit-item-unit').value || 'ctn';
                const tier = document.getElementById('credit-item-tier').value || 'wholesale';
                const price = window.db.getPrice(item, unit, tier);
                document.getElementById('credit-item-price').value = price;
            }
        };

        select.onchange = updateCreditPrice;
        document.getElementById('credit-item-unit').onchange = updateCreditPrice;
        document.getElementById('credit-item-tier').onchange = updateCreditPrice;

        const statusSel = document.getElementById('credit-item-status');
        if (statusSel) statusSel.value = 'Pending';

        modal.classList.add('active');
    }

    saveItemToCustomerFromForm() {
        const customerId = document.getElementById('credit-item-cust-id').value;
        const customer = window.db.getCustomerById(customerId);
        if (!customer) return;

        const itemSelect = document.getElementById('credit-item-select');
        const itemId = itemSelect.value;
        const item = window.db.getItemById(itemId);
        if (!item) {
            window.showToast('Please select an electronic item.', 'warning');
            return;
        }

        const unit = document.getElementById('credit-item-unit').value;
        const qty = Number(document.getElementById('credit-item-qty').value) || 1;
        const price = Number(document.getElementById('credit-item-price').value) || 0;
        const statusEl = document.getElementById('credit-item-status');
        const status = statusEl ? statusEl.value : 'Pending';
        const total = qty * price;
        const currentUser = window.auth.getCurrentUser();

        customer.itemsWishlist = customer.itemsWishlist || [];
        customer.itemsWishlist.push({
            id: 'ci-' + Date.now(),
            itemId: item.id,
            itemCode: item.code,
            name: item.name,
            unit: unit,
            qty: qty,
            price: price,
            total: total,
            addedDate: new Date().toISOString().split('T')[0],
            status: status,
            addedBy: currentUser ? currentUser.name : 'Staff'
        });

        window.db.saveCustomer(customer);
        window.showToast(`Saved ${qty} ${unit} of "${item.name}" for ${customer.name}`, 'success');

        this.closeAddItemModal();
        this.renderCustomerList();
    }

    showEditSavedItemModal(customerId, idx) {
        if (!window.auth.can('credit')) { window.showToast('You are not authorised to update saved items.', 'error'); return; }
        const customer = window.db.getCustomerById(customerId);
        if (!customer || !customer.itemsWishlist || !customer.itemsWishlist[idx]) return;
        const it = customer.itemsWishlist[idx];

        const modal = document.getElementById('credit-edit-saved-modal');
        if (!modal) return;

        document.getElementById('edit-saved-cust-id').value = customerId;
        document.getElementById('edit-saved-idx').value = idx;
        document.getElementById('edit-saved-cust-name').textContent = customer.name;
        document.getElementById('edit-saved-item-name').textContent = `[${it.itemCode}] ${it.name}`;
        document.getElementById('edit-saved-unit').value = it.unit || 'pcs';
        document.getElementById('edit-saved-qty').value = it.qty || 1;
        document.getElementById('edit-saved-price').value = it.price || 0;
        document.getElementById('edit-saved-date').value = it.addedDate || new Date().toISOString().split('T')[0];
        document.getElementById('edit-saved-status').value = it.status || 'Pending';

        modal.classList.add('active');
    }

    saveEditedCustomerItem() {
        const customerId = document.getElementById('edit-saved-cust-id').value;
        const idx = Number(document.getElementById('edit-saved-idx').value);
        const customer = window.db.getCustomerById(customerId);
        if (!customer || !customer.itemsWishlist || !customer.itemsWishlist[idx]) return;

        const it = customer.itemsWishlist[idx];
        const qty = Math.max(1, Number(document.getElementById('edit-saved-qty').value) || 1);
        const unit = document.getElementById('edit-saved-unit').value;
        const price = Math.max(0, Number(document.getElementById('edit-saved-price').value) || 0);
        const addedDate = document.getElementById('edit-saved-date').value || it.addedDate;
        const status = document.getElementById('edit-saved-status').value;
        const currentUser = window.auth.getCurrentUser();

        it.qty = qty;
        it.unit = unit;
        it.price = price;
        it.total = qty * price;
        it.addedDate = addedDate;
        it.status = status;
        it.updatedBy = currentUser ? currentUser.name : 'Staff';
        it.updatedAt = new Date().toISOString();

        window.db.saveCustomer(customer);
        window.showToast(`Updated saved item for ${customer.name} (${status}).`, 'success');

        document.getElementById('credit-edit-saved-modal').classList.remove('active');
        this.renderCustomerList();
    }

    removeItemFromCustomer(customerId, index) {
        const customer = window.db.getCustomerById(customerId);
        if (!customer || !customer.itemsWishlist) return;
        if (!confirm('Remove this saved item from the customer credit list?')) return;

        customer.itemsWishlist.splice(index, 1);
        window.db.saveCustomer(customer);
        this.renderCustomerList();
    }

    closeAddItemModal() {
        const modal = document.getElementById('credit-add-item-modal');
        if (modal) modal.classList.remove('active');
    }

    // ================= Print Customer Credit Receipt / Invoice =================
    printCustomerCreditReceipt(customerId) {
        const customer = window.db.getCustomerById(customerId);
        if (!customer) return;

        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';
        const items = customer.itemsWishlist || [];
        const itemsTotal = items.reduce((sum, it) => sum + Number(it.total), 0);
        const overallTotal = (customer.currentBalance || 0) + itemsTotal;

        const currentUser = window.auth.getCurrentUser();
        const latestCreditSale = window.db.getSales().filter(s => s.customerId === customerId && s.paymentMethod === 'credit').sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))[0];
        if (!latestCreditSale && !customer.creditReceiptNo) {
            customer.creditReceiptNo = window.db.generateReceiptNumber('CDT');
            window.db.saveCustomer(customer);
        }
        const creditReceiptNo = latestCreditSale ? latestCreditSale.id : customer.creditReceiptNo;
        const dateStr = new Date().toLocaleDateString();
        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        const receiptHTML = `
            <div class="thermal-receipt">
                <div class="receipt-header">
                    <h2>${settings.shopName}</h2>
                    <p>CREDIT SALE & DEBT STATEMENT</p>
                    <p>📍 ${settings.address}</p>
                    <p>📞 Tel: ${settings.phone}</p>
                </div>

                <div class="receipt-divider"></div>

                <div class="receipt-meta">
                    <div class="receipt-meta-row">
                        <span>Invoice No: <strong>#${creditReceiptNo}</strong></span>
                        <span>Date: ${dateStr} ${timeStr}</span>
                    </div>
                    <div class="receipt-meta-row">
                        <span>Customer Name: <strong>${customer.name}</strong></span>
                    </div>
                    <div class="receipt-meta-row">
                        <span>Phone: ${customer.phone || 'N/A'}</span>
                        <span>Location: ${customer.location || 'N/A'}</span>
                    </div>
                    <div class="receipt-meta-row">
                        <span>Served By: ${currentUser ? currentUser.name : 'Manager'}</span>
                    </div>
                </div>

                <div class="receipt-divider"></div>

                <table class="receipt-table">
                    <thead>
                        <tr>
                            <th style="width: 45%;">Item / Code</th>
                            <th style="width: 15%; text-align: center;">Qty</th>
                            <th style="width: 20%; text-align: right;">Price</th>
                            <th style="width: 20%; text-align: right;">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.length === 0 ? `
                            <tr>
                                <td colspan="4" style="text-align: center; padding: 8px;">No pending saved items. Current balance only.</td>
                            </tr>
                        ` : items.map(it => `
                            <tr>
                                <td>
                                    <div class="receipt-item-desc">${it.name}</div>
                                    <div class="receipt-item-sub">Code: ${it.itemCode} [${(it.unit || 'pcs').toUpperCase()}] • ${it.status || 'Pending'}</div>
                                </td>
                                <td style="text-align: center; vertical-align: middle;">${it.qty}</td>
                                <td style="text-align: right; vertical-align: middle;">${Number(it.price).toLocaleString()}</td>
                                <td style="text-align: right; vertical-align: middle;"><strong>${Number(it.total).toLocaleString()}</strong></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div class="receipt-divider"></div>

                <div class="receipt-totals">
                    <div class="receipt-total-row">
                        <span>Saved Items Total:</span>
                        <span>${curr} ${itemsTotal.toLocaleString()}</span>
                    </div>
                    <div class="receipt-total-row">
                        <span>Current Debt Balance:</span>
                        <span>${curr} ${(customer.currentBalance || 0).toLocaleString()}</span>
                    </div>
                    <div class="receipt-total-row grand">
                        <span>TOTAL STATEMENT AMOUNT:</span>
                        <span>${curr} ${overallTotal.toLocaleString()}</span>
                    </div>
                </div>

                <div class="receipt-double-divider"></div>

                <div style="margin-top: 15px; font-size: 9px;">
                    <div>I, <strong>${customer.name}</strong>, acknowledge the items and balance stated above.</div>
                    <div style="display: flex; justify-content: space-between; margin-top: 15px;">
                        <div>Customer Sign: __________________</div>
                        <div>Date: ____________</div>
                    </div>
                </div>

                <div class="receipt-footer">
                    <p>${settings.shopName} - All Rights Reserved</p>
                </div>
            </div>
        `;

        if (window.posTerminal) {
            window.posTerminal.lastReceiptType = 'credit';
            window.posTerminal.currentReceiptSale = null;
        }
        const modal = document.getElementById('receipt-modal');
        const container = document.getElementById('receipt-preview-content');
        if (modal && container) {
            container.innerHTML = receiptHTML;
            modal.classList.add('active');
        }

        const printWrapper = document.getElementById('receipt-print-wrapper');
        if (printWrapper) {
            printWrapper.innerHTML = receiptHTML;
        }
    }

    dispatchItemsAsCreditSale(customerId) {
        const customer = window.db.getCustomerById(customerId);
        if (!customer || !customer.itemsWishlist || customer.itemsWishlist.length === 0) return;

        // Filter out already supplied or cancelled items
        const dispatchable = customer.itemsWishlist.filter(it => it.status !== 'Supplied (On Credit)' && it.status !== 'Cancelled');
        if (dispatchable.length === 0) {
            window.showToast('No pending/reserved items left to dispatch (all marked Supplied or Cancelled).', 'warning');
            return;
        }

        const subtotal = dispatchable.reduce((sum, it) => sum + Number(it.total), 0);
        const limit = Number(customer.creditLimit) || 0;
        const projected = (Number(customer.currentBalance) || 0) + subtotal;

        if (limit > 0 && projected > limit) {
            const pin = prompt(`Dispatching KES ${subtotal.toLocaleString()} exceeds credit limit of KES ${limit.toLocaleString()} (Projected debt: KES ${projected.toLocaleString()}).\nEnter Manager / Admin PIN to authorize, or Cancel:`);
            if (pin === null) return;
            const authMgr = window.auth.verifyAdminOrManagerPin(pin);
            if (!authMgr) {
                window.showToast('Credit limit exceeded and invalid Manager/Admin PIN.', 'error');
                return;
            }
        } else if (!confirm(`Dispatch ${dispatchable.length} pending item(s) worth KES ${subtotal.toLocaleString()} as an official Credit Sale to ${customer.name}? Stock will be deducted.`)) {
            return;
        }

        const currentUser = window.auth.getCurrentUser();
        const now = new Date();

        const saleRecord = {
            id: window.db.generateReceiptNumber('CDT'),
            date: now.toISOString().split('T')[0],
            time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            timestamp: now.getTime(),
            cashierId: currentUser ? currentUser.id : 'usr-1',
            cashierName: currentUser ? currentUser.name : 'Manager',
            customerId: customer.id,
            customerName: customer.name,
            pricingTier: 'wholesale',
            items: dispatchable.map(it => ({
                itemId: it.itemId,
                code: it.itemCode,
                name: it.name,
                unit: it.unit || 'pcs',
                qty: it.qty,
                unitPrice: it.price,
                total: it.total
            })),
            subtotal: subtotal,
            discount: 0,
            grandTotal: subtotal,
            paymentMethod: 'credit',
            amountPaidCash: 0,
            amountPaidBank: 0,
            changeGiven: 0,
            status: 'completed'
        };

        window.db.addSale(saleRecord);

        // Keep saved items visible with updated status instead of erasing history!
        customer.itemsWishlist.forEach(it => {
            if (it.status !== 'Supplied (On Credit)' && it.status !== 'Cancelled') {
                it.status = 'Supplied (On Credit)';
                it.suppliedDate = now.toISOString().split('T')[0];
            }
        });
        window.db.saveCustomer(customer);

        window.showToast(`Credit Sale dispatched! Added ${subtotal.toLocaleString()} to ${customer.name}'s debt balance.`, 'success');
        this.renderCustomerList();

        if (window.posTerminal) window.posTerminal.renderCatalog();
        this.printCustomerCreditReceipt(customer.id);
    }

    // ================= Debt Payment =================
    showPaymentModal(customerId) {
        const customer = window.db.getCustomerById(customerId);
        if (!customer) return;

        const modal = document.getElementById('debt-payment-modal');
        if (!modal) return;

        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        document.getElementById('debt-pay-cust-id').value = customer.id;
        document.getElementById('debt-pay-cust-name').textContent = customer.name;
        document.getElementById('debt-pay-current-balance').textContent = `${curr} ${(customer.currentBalance || 0).toLocaleString()}`;
        document.getElementById('debt-pay-amount').value = customer.currentBalance || '';
        document.getElementById('debt-pay-ref').value = '';
        document.getElementById('debt-pay-notes').value = '';

        modal.classList.add('active');
    }

    processDebtPaymentFromForm() {
        const customerId = document.getElementById('debt-pay-cust-id').value;
        const amount = Number(document.getElementById('debt-pay-amount').value) || 0;
        const method = document.getElementById('debt-pay-method').value;
        const ref = document.getElementById('debt-pay-ref').value.trim();
        const notes = document.getElementById('debt-pay-notes').value.trim();

        if (amount <= 0) {
            window.showToast('Please enter a valid payment amount.', 'warning');
            return;
        }

        const currentUser = window.auth.getCurrentUser();
        const success = window.db.recordDebtPayment(customerId, amount, method, ref, notes, currentUser ? currentUser.name : 'Cashier');

        if (success) {
            window.showToast(`Payment of ${amount.toLocaleString()} recorded via ${method.toUpperCase()}!`, 'success');
            this.closePaymentModal();
            this.renderCustomerList();

            if (window.cashBookManager) window.cashBookManager.renderCashBook();
            this.printPaymentReceipt(customerId, amount, method, ref, notes, success);
        }
    }

    printPaymentReceipt(customerId, amount, method, ref, notes, receiptNo) {
        const customer = window.db.getCustomerById(customerId);
        if (!customer) return;

        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';
        const dateStr = new Date().toLocaleDateString();
        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const currentUser = window.auth.getCurrentUser();

        const receiptHTML = `
            <div class="thermal-receipt">
                <div class="receipt-header">
                    <h2>${settings.shopName}</h2>
                    <p>OFFICIAL DEBT PAYMENT RECEIPT</p>
                    <p>📍 ${settings.address}</p>
                    <p>📞 Tel: ${settings.phone}</p>
                </div>

                <div class="receipt-divider"></div>

                <div class="receipt-meta">
                    <div class="receipt-meta-row">
                        <span>Receipt No: <strong>#${receiptNo || window.db.generateReceiptNumber('CDP')}</strong></span>
                        <span>Date: ${dateStr} ${timeStr}</span>
                    </div>
                    <div class="receipt-meta-row">
                        <span>Received From: <strong>${customer.name}</strong></span>
                    </div>
                    <div class="receipt-meta-row">
                        <span>Payment Channel: <strong>${method.toUpperCase()}</strong></span>
                        ${ref ? `<span>Ref: ${ref}</span>` : ''}
                    </div>
                    <div class="receipt-meta-row">
                        <span>Cashier: ${currentUser ? currentUser.name : 'Manager'}</span>
                    </div>
                </div>

                <div class="receipt-divider"></div>

                <div class="receipt-totals" style="padding: 6px 0;">
                    <div class="receipt-total-row grand">
                        <span>AMOUNT RECEIVED:</span>
                        <span>${curr} ${amount.toLocaleString()}</span>
                    </div>
                    <div class="receipt-total-row" style="margin-top: 6px;">
                        <span>Remaining Balance Owed:</span>
                        <span><strong>${curr} ${(customer.currentBalance || 0).toLocaleString()}</strong></span>
                    </div>
                </div>

                ${notes ? `<div style="font-size: 9px; margin-top: 4px;">Note: ${notes}</div>` : ''}

                <div class="receipt-double-divider"></div>

                <div class="receipt-footer">
                    <p>Thank you for settling your account with Bygrace Electronics!</p>
                </div>
            </div>
        `;

        if (window.posTerminal) window.posTerminal.lastReceiptType = 'credit';
        const modal = document.getElementById('receipt-modal');
        const container = document.getElementById('receipt-preview-content');
        if (modal && container) {
            container.innerHTML = receiptHTML;
            modal.classList.add('active');
        }

        const printWrapper = document.getElementById('receipt-print-wrapper');
        if (printWrapper) {
            printWrapper.innerHTML = receiptHTML;
        }
    }

    closePaymentModal() {
        const modal = document.getElementById('debt-payment-modal');
        if (modal) modal.classList.remove('active');
    }
}

window.creditManager = new CreditManager();
