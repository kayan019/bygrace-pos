/**
 * Bygrace Electronics Shop - Customer Returns Module
 * Handles sales returns, restocks items, processes Cash or Bank refunds,
 * updates Cash Book and prints Return Slips.
 */

class ReturnsManager {
    init() {
        this.renderReturnsTable();
        this.bindEvents();
    }

    renderReturnsTable() {
        const tbody = document.getElementById('returns-table-body');
        if (!tbody) return;

        const returns = window.db.getReturns();
        const requests = window.db.getApprovalRequests().filter(r => (r.type === 'customer_return' || r.type === 'saved_item_return') && r.status !== 'pending');
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        if (returns.length === 0 && requests.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 2.5rem; color: #94a3b8;">
                        <div style="font-size: 2rem; margin-bottom: 0.5rem;">↩️</div>
                        <p style="font-weight: 600;">No Customer Returns Recorded</p>
                        <small>Click "Process New Customer Return" to record a returned item.</small>
                    </td>
                </tr>
            `;
            return;
        }

        const requestReturnIds = new Set(requests.map(r => r.returnId).filter(Boolean));
        const rows = requests.map(r => {
            const ret = r.returnEntry || r;
            const approvedReturn = r.returnId ? returns.find(x => x.id === r.returnId) : null;
            const status = r.status === 'approved' ? '✅ Approved' : r.status === 'declined' ? '❌ Declined' : '⏳ Pending Approval';
            return `
                <tr>
                    <td>
                        <span style="font-family: monospace; font-weight: 700; color: #2563eb;">${approvedReturn ? '#' + approvedReturn.id : r.id}</span>
                        <div style="font-size: 0.72rem; color: #64748b;">${ret.date || r.createdAt?.slice(0,10)} ${ret.time || ''}</div>
                    </td>
                    <td>
                        <div style="font-weight: 700;">${ret.itemName}</div>
                        <div style="font-size: 0.75rem; color: #64748b;">Code: <code>${ret.itemCode}</code> | Ref Receipt: #${ret.receiptId || 'Saved Item'}</div>
                    </td>
                    <td>
                        <strong>${ret.qty} ${(ret.unit || 'pcs').toUpperCase()}</strong>
                        <div style="font-size: 0.72rem; color: ${ret.restockItem ? '#059669' : '#dc2626'}">
                            ${r.type === 'saved_item_return' ? 'Saved item cancellation' : (ret.restockItem ? '✅ Restocked' : '⚠️ Defective/Scrapped')}
                        </div>
                    </td>
                    <td>
                        <span class="badge ${status.includes('Approved') ? 'badge-success' : (status.includes('Declined') ? 'badge-danger' : 'badge-warning')}">
                            ${status}
                        </span>
                        <div style="font-size:.7rem;color:#64748b;">${ret.refundMethod ? ret.refundMethod.toUpperCase() : 'Saved item'}</div>
                        <div style="font-size:.7rem;color:#64748b;">${r.reviewedBy ? `by ${r.reviewedBy}` : `by ${r.createdByName}`}</div>
                    </td>
                    <td>
                        <strong style="color: #dc2626;">${r.status === 'declined' ? 'Not refunded' : (r.status === 'pending' ? 'Proposed ' : (ret.refundMethod === 'credit' ? 'Debt credit ' : '-'))}${r.status === 'declined' ? '' : `${curr} ${Number(ret.refundAmount || 0).toLocaleString()}`}</strong>
                    </td>
                    <td>
                        <span style="font-size: 0.78rem; color: #475569;">${r.reason || ret.reason || '—'}</span>
                    </td>
                    <td>
                        ${approvedReturn ? `<button class="btn btn-outline btn-sm" onclick="returnsManager.printReturnSlip('${approvedReturn.id}')">🖨️ Slip</button>` : '—'}
                    </td>
                </tr>
            `;
        });
        returns.filter(ret => !ret.approvalRequestId && !requestReturnIds.has(ret.id)).forEach(ret => rows.push(`
            <tr><td><strong>#${ret.id}</strong><div><small>${ret.date} ${ret.time}</small></div></td>
            <td><strong>${ret.itemName}</strong><div><small>${ret.itemCode} · Receipt #${ret.receiptId || 'Direct'}</small></div></td>
            <td>${ret.qty} ${(ret.unit || 'pcs').toUpperCase()}<div><small>${ret.restockItem ? 'Restocked' : 'Defective/Scrapped'}</small></div></td>
            <td><span class="badge badge-success">✅ Approved</span></td><td>-${curr} ${Number(ret.refundAmount || 0).toLocaleString()}</td><td>${ret.reason || '—'}</td><td><button class="btn btn-outline btn-sm" onclick="returnsManager.printReturnSlip('${ret.id}')">🖨️ Slip</button></td></tr>`));
        tbody.innerHTML = rows.join('');
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        const newReturnBtn = document.getElementById('btn-new-return');
        if (newReturnBtn) {
            newReturnBtn.addEventListener('click', () => this.showReturnModal());
        }

        const returnForm = document.getElementById('return-form');
        if (returnForm) {
            returnForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.processReturnFromForm();
            });
        }

        // Receipt lookup button
        const lookupBtn = document.getElementById('btn-lookup-receipt');
        if (lookupBtn) {
            lookupBtn.addEventListener('click', () => this.lookupReceipt());
        }

        // Recalculate refund amount when qty or price changes
        const qtyInput = document.getElementById('ret-qty');
        const unitPriceInput = document.getElementById('ret-unit-price');
        if (qtyInput && unitPriceInput) {
            const updateRefundTotal = () => {
                const q = Number(qtyInput.value) || 0;
                const p = Number(unitPriceInput.value) || 0;
                document.getElementById('ret-total-refund').value = (q * p);
            };
            qtyInput.addEventListener('input', updateRefundTotal);
            unitPriceInput.addEventListener('input', updateRefundTotal);
        }
    }

    showReturnModal() {
        const modal = document.getElementById('return-modal');
        const form = document.getElementById('return-form');
        if (!modal || !form) return;

        form.reset();
        this.populateItemsSelect();
        modal.classList.add('active');
    }

    populateItemsSelect() {
        const select = document.getElementById('ret-item-select');
        if (!select) return;

        const items = window.db.getItems();
        select.innerHTML = '<option value="">-- Select Electronic Item --</option>' + items.map(i => `
            <option value="${i.id}" data-code="${i.code}" data-name="${i.name}" data-price="${i.retailPricePcs}">
                [${i.code}] ${i.name} (Ret: ${i.retailPricePcs} / Ctn: ${i.retailPriceCtn})
            </option>
        `).join('');

        select.onchange = (e) => {
            const opt = select.selectedOptions[0];
            if (opt && opt.value) {
                const item = window.db.getItemById(opt.value);
                if (item) {
                    const unit = opt.dataset.unit || document.getElementById('ret-unit').value || 'pcs';
                    document.getElementById('ret-unit').value = unit;
                    const price = Number(opt.dataset.price) || window.db.getPrice(item, unit, 'retail');
                    document.getElementById('ret-unit-price').value = price;
                    const qty = Number(document.getElementById('ret-qty').value) || 1;
                    document.getElementById('ret-total-refund').value = price * qty;
                }
            }
        };

        const unitSelect = document.getElementById('ret-unit');
        if (unitSelect) {
            unitSelect.onchange = () => {
                const opt = select.selectedOptions[0];
                if (opt && opt.value) {
                    const item = window.db.getItemById(opt.value);
                    if (item) {
                        const price = window.db.getPrice(item, unitSelect.value, 'retail');
                        document.getElementById('ret-unit-price').value = price;
                        const qty = Number(document.getElementById('ret-qty').value) || 1;
                        document.getElementById('ret-total-refund').value = price * qty;
                    }
                }
            };
        }
    }

    lookupReceipt() {
        const receiptInput = document.getElementById('ret-receipt-lookup').value.trim();
        if (!receiptInput) {
            window.showToast('Enter a receipt number to look up.', 'warning');
            return;
        }

        const sales = window.db.getSales();
        const sale = sales.find(s => s.id.toLowerCase().includes(receiptInput.toLowerCase()));

        if (!sale) {
            window.showToast(`Receipt #${receiptInput} not found.`, 'error');
            return;
        }

        window.showToast(`Found receipt #${sale.id} for ${sale.customerName}`, 'success');
        document.getElementById('ret-receipt-lookup').value = sale.id;

        // Populate items from this receipt
        const select = document.getElementById('ret-item-select');
        select.innerHTML = sale.items.map(item => `
            <option value="${item.itemId}" data-code="${item.code}" data-name="${item.name}" data-price="${item.unitPrice}" data-unit="${item.unit}">
                [${item.code}] ${item.name} (${item.qty} ${item.unit} @ ${item.unitPrice})
            </option>
        `).join('');

        if (sale.items.length > 0) {
            const first = sale.items[0];
            document.getElementById('ret-unit').value = first.unit;
            document.getElementById('ret-unit-price').value = first.unitPrice;
            document.getElementById('ret-qty').value = 1;
            document.getElementById('ret-total-refund').value = first.unitPrice;
        }

        document.getElementById('ret-customer-name').value = sale.customerName;
        document.getElementById('ret-customer-id').value = sale.customerId || '';
        document.getElementById('ret-location-id').value = sale.locationId || window.db.getActiveLocationId();
    }

    startCreditReturn(saleId, itemId, savedItemId = '', reason = '', returnQty = 1) {
        const sale = window.db.getSales().find(row => row.id === saleId);
        if (!sale || sale.paymentMethod !== 'credit' || !sale.customerId) {
            window.showToast('This credit sale could not be found. Refresh the customer profile and try again.', 'error');
            return;
        }
        this.showReturnModal();
        document.getElementById('ret-receipt-lookup').value = saleId;
        this.lookupReceipt();
        const itemSelect = document.getElementById('ret-item-select');
        const saleItem = (sale.items || []).find(item => item.itemId === itemId);
        if (!saleItem || !itemSelect) { window.showToast('The selected item was not found on this credit receipt.', 'error'); return; }
        const saleCustomer = window.db.getCustomerById(sale.customerId);
        const matchedSavedItem = saleCustomer && (saleCustomer.itemsWishlist || []).find(saved => saved.itemId === itemId && saved.status === 'Supplied (On Credit)');
        itemSelect.value = itemId;
        document.getElementById('ret-unit').value = saleItem.unit || 'pcs';
        document.getElementById('ret-qty').value = Math.max(1, Math.min(Number(returnQty) || 1, Number(saleItem.qty) || 1));
        document.getElementById('ret-unit-price').value = Number(saleItem.unitPrice || saleItem.price) || 0;
        document.getElementById('ret-total-refund').value = (Number(saleItem.unitPrice || saleItem.price) || 0) * Number(document.getElementById('ret-qty').value);
        const method = document.getElementById('ret-refund-method');
        if (method) method.value = 'credit';
        document.getElementById('ret-saved-item-id').value = savedItemId || (matchedSavedItem && matchedSavedItem.id) || '';
        document.getElementById('ret-reason').value = reason || '';
    }

    processReturnFromForm() {
        const itemSelect = document.getElementById('ret-item-select');
        const selectedOption = itemSelect.selectedOptions[0];
        if (!selectedOption || !itemSelect.value) {
            window.showToast('Please select the item to return.', 'warning');
            return;
        }

        const itemId = itemSelect.value;
        const item = window.db.getItemById(itemId);
        if (!item) return;

        const receiptId = document.getElementById('ret-receipt-lookup').value.trim();
        const customerName = document.getElementById('ret-customer-name').value.trim() || 'Customer';
        const unit = document.getElementById('ret-unit').value;
        const qty = Number(document.getElementById('ret-qty').value) || 1;
        const unitPrice = Number(document.getElementById('ret-unit-price').value) || 0;
        const refundAmount = Number(document.getElementById('ret-total-refund').value) || (qty * unitPrice);
        const refundMethod = document.getElementById('ret-refund-method').value; // 'cash' | 'bank' | 'credit'
        const customerId = document.getElementById('ret-customer-id').value;
        if (refundMethod === 'credit' && !customerId) {
            window.showToast('Look up a credit customer sale receipt before applying a return to credit.', 'warning');
            return;
        }
        const restockItem = document.getElementById('ret-restock-check').checked;
        const reason = document.getElementById('ret-reason').value.trim();
        if (!reason) { window.showToast('Enter the reason for the return.', 'warning'); document.getElementById('ret-reason').focus(); return; }

        const currentUser = window.auth.getCurrentUser();
        const now = new Date();

        if (receiptId) {
            const sale = window.db.getSales().find(row => row.id === receiptId);
            const soldLine = sale && (sale.items || []).find(line => line.itemId === itemId);
            if (sale && soldLine) {
                const soldPieces = window.db.unitToPieces(item, soldLine.unit, soldLine.qty);
                const alreadyReturned = window.db.getReturns()
                    .filter(row => row.receiptId === sale.id && row.itemId === itemId)
                    .reduce((sum, row) => sum + window.db.unitToPieces(item, row.unit, row.qty), 0);
                const thisReturn = window.db.unitToPieces(item, unit, qty);
                if (alreadyReturned + thisReturn > soldPieces) {
                    window.showToast(`Return quantity exceeds the remaining receipt quantity (${Math.max(0, soldPieces - alreadyReturned)} pcs).`, 'error');
                    return;
                }
            }
        }

        const returnEntry = {
            receiptId: receiptId,
            itemId: item.id,
            itemCode: item.code,
            itemName: item.name,
            unit: unit,
            qty: qty,
            unitPrice: unitPrice,
            refundAmount: refundAmount,
            refundMethod: refundMethod,
            customerName: customerName,
            customerId: customerId || null,
            savedItemId: document.getElementById('ret-saved-item-id').value || null,
            locationId: document.getElementById('ret-location-id').value || window.db.getActiveLocationId(),
            restockItem: restockItem,
            reason: reason,
            date: now.toISOString().split('T')[0],
            time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            processedBy: currentUser ? currentUser.name : 'Supervisor'
        };

        const loc = window.db.getLocationById(returnEntry.locationId);
        const request = window.db.createApprovalRequest({
            type: 'customer_return',
            customerId: returnEntry.customerId,
            customerName: returnEntry.customerName,
            savedItemId: returnEntry.savedItemId,
            itemId: returnEntry.itemId,
            itemCode: returnEntry.itemCode,
            itemName: returnEntry.itemName,
            qty: returnEntry.qty,
            unit: returnEntry.unit,
            refundAmount: returnEntry.refundAmount,
            refundMethod: returnEntry.refundMethod,
            receiptId: returnEntry.receiptId,
            locationName: loc ? loc.name : 'Location',
            reason: returnEntry.reason,
            returnEntry
        });
        window.showToast('Return request submitted. Inventory and balance will update after manager/admin approval.', 'success');

        this.closeModal();
        this.renderReturnsTable();

        // Refresh other views
        if (window.posTerminal) window.posTerminal.renderCatalog();
        if (window.requestsManager) window.requestsManager.render();
    }

    printReturnSlip(returnId) {
        const ret = window.db.getReturns().find(r => r.id === returnId);
        if (!ret) return;

        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const slipHTML = `
            <div class="thermal-receipt">
                <div class="receipt-header">
                    <h2>${settings.shopName}</h2>
                    <p>OFFICIAL RETURN & REFUND VOUCHER</p>
                    <p>📍 ${settings.address}</p>
                    <p>📞 Tel: ${settings.phone}</p>
                </div>

                <div class="receipt-divider"></div>

                <div class="receipt-meta">
                    <div class="receipt-meta-row">
                        <span>Return No: <strong>#${ret.id}</strong></span>
                        <span>Date: ${ret.date} ${ret.time}</span>
                    </div>
                    <div class="receipt-meta-row">
                        <span>Customer: <strong>${ret.customerName}</strong></span>
                        <span>Processed By: ${ret.processedBy}</span>
                    </div>
                    ${ret.receiptId ? `<div class="receipt-meta-row"><span>Original Receipt:</span><span>#${ret.receiptId}</span></div>` : ''}
                </div>

                <div class="receipt-divider"></div>

                <table class="receipt-table">
                    <thead>
                        <tr>
                            <th>Item Returned</th>
                            <th style="text-align: center;">Qty</th>
                            <th style="text-align: right;">Refund</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>
                                <div><strong>${ret.itemName}</strong></div>
                                <div style="font-size: 9px;">Code: ${ret.itemCode} [${ret.unit.toUpperCase()}]</div>
                                <div style="font-size: 9px; font-style: italic;">Reason: ${ret.reason}</div>
                            </td>
                            <td style="text-align: center; vertical-align: middle;">${ret.qty}</td>
                            <td style="text-align: right; vertical-align: middle;"><strong>${curr} ${ret.refundAmount.toLocaleString()}</strong></td>
                        </tr>
                    </tbody>
                </table>

                <div class="receipt-divider"></div>

                <div class="receipt-totals">
                    <div class="receipt-total-row grand">
                        <span>TOTAL REFUNDED:</span>
                        <span>${curr} ${ret.refundAmount.toLocaleString()}</span>
                    </div>
                    <div class="receipt-total-row">
                        <span>Refund Paid Via:</span>
                        <span><strong>${ret.refundMethod.toUpperCase()}</strong></span>
                    </div>
                    <div class="receipt-total-row">
                        <span>Inventory Restocked:</span>
                        <span>${ret.restockItem ? 'YES (Returned to Shelf)' : 'NO (Scrapped/Damaged)'}</span>
                    </div>
                </div>

                <div class="receipt-double-divider"></div>

                <div style="display: flex; justify-content: space-between; font-size: 9px; margin-top: 15px;">
                    <div>Customer Sign: __________________</div>
                    <div>Manager Sign: __________________</div>
                </div>

                <div class="receipt-footer">
                    <p>Approved Bygrace Electronics Shop Customer Return</p>
                </div>
            </div>
        `;

        if (window.posTerminal) {
            window.posTerminal.lastReceiptType = 'return';
            window.posTerminal.currentReceiptSale = null;
        }
        const modal = document.getElementById('receipt-modal');
        const container = document.getElementById('receipt-preview-content');
        if (modal && container) {
            container.innerHTML = slipHTML;
            modal.classList.add('active');
        }

        const printWrapper = document.getElementById('receipt-print-wrapper');
        if (printWrapper) {
            printWrapper.innerHTML = slipHTML;
        }
    }

    closeModal() {
        const modal = document.getElementById('return-modal');
        if (modal) modal.classList.remove('active');
    }
}

window.returnsManager = new ReturnsManager();
