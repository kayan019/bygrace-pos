/**
 * Bygrace Electronics Shop - Stock Transfers & Multi-Location Module
 * Workflow: Create & Dispatch (NO approval needed) -> Physical Receiving Confirmation at Destination.
 * Full audit trail (creator, dispatcher, receiver, timestamps, locations).
 * 80mm Thermal Receipt generation for stock transfers with cartons, packets, pieces.
 */

class TransferManager {
    constructor() {
        this.newTransferCart = [];
        this.selectedFilterStatus = 'all'; // 'all' | 'dispatched' | 'received' | 'partially_received'
        this.transferDate = new Date().toISOString().split('T')[0];
    }

    init() {
        this.renderLocationSelects();
        this.renderTransfersList();
        this.renderLocationsManagement();
        this.bindEvents();
    }

    renderLocationSelects() {
        const fromSelect = document.getElementById('transfer-from-location');
        const toSelect = document.getElementById('transfer-to-location');
        const topBarSelect = document.getElementById('top-bar-active-location');

        const locations = window.db.getLocations().filter(l => l.active !== false);
        const activeLocId = window.db.getActiveLocationId();

        // Top bar location switcher (employees can access all locations)
        if (topBarSelect) {
            topBarSelect.innerHTML = locations.map(l => `
                <option value="${l.id}" ${l.id === activeLocId ? 'selected' : ''}>
                    📍 ${l.name} (${l.type.toUpperCase()})
                </option>
            `).join('');

            topBarSelect.onchange = (e) => {
                const newLocId = e.target.value;
                window.db.setActiveLocationId(newLocId);
                const loc = window.db.getLocationById(newLocId);
                window.showToast(`Switched active location to: ${loc.name}`, 'info');

                // Refresh catalog, stock, and cashbook
                if (window.posTerminal) window.posTerminal.renderCatalog();
                if (window.stockManager) window.stockManager.renderInventoryTable();
                if (window.cashBookManager) window.cashBookManager.renderBalances();
            };
        }

        // New Transfer Modal Selects
        if (fromSelect && toSelect) {
            fromSelect.innerHTML = locations.map(l => `
                <option value="${l.id}" ${l.id === activeLocId ? 'selected' : ''}>${l.name} (${l.code})</option>
            `).join('');

            const otherLocs = locations.filter(l => l.id !== activeLocId);
            toSelect.innerHTML = otherLocs.map(l => `
                <option value="${l.id}">${l.name} (${l.code})</option>
            `).join('');

            fromSelect.onchange = () => {
                const selFrom = fromSelect.value;
                toSelect.innerHTML = locations.filter(l => l.id !== selFrom).map(l => `
                    <option value="${l.id}">${l.name} (${l.code})</option>
                `).join('');
                this.renderTransferItemPicker();
            };
        }
    }

    renderTransfersList() {
        const tbody = document.getElementById('transfers-table-body');
        if (!tbody) return;

        let transfers = window.db.getTransfers();
        const activeLocId = window.db.getActiveLocationId();

        if (this.transferDate) transfers = transfers.filter(t => t.dispatchDate === this.transferDate);

        // Filter status
        if (this.selectedFilterStatus !== 'all') {
            transfers = transfers.filter(t => t.status === this.selectedFilterStatus);
        }

        // Count metrics
        const totalCount = transfers.length;
        const awaitingCount = transfers.filter(t => t.status === 'dispatched').length;
        const receivedCount = transfers.filter(t => t.status === 'received' || t.status === 'partially_received').length;

        const totalEl = document.getElementById('trans-total-count');
        const awaitingEl = document.getElementById('trans-awaiting-count');
        const recEl = document.getElementById('trans-completed-count');

        if (totalEl) totalEl.textContent = totalCount;
        if (awaitingEl) awaitingEl.textContent = awaitingCount;
        if (recEl) recEl.textContent = receivedCount;

        if (transfers.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 2.5rem; color: #94a3b8;">
                        <div style="font-size: 2rem; margin-bottom: 0.5rem;">🚚</div>
                        <p style="font-weight: 600;">No Stock Transfers Found</p>
                        <small>Click "Create Stock Transfer" to move cartons, packets or pieces between shops and stores.</small>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = transfers.map(t => {
            const isAwaiting = t.status === 'dispatched';
            const isDestination = t.toLocationId === activeLocId;
            const itemsSummary = t.items.map(it => {
                let parts = [];
                if (it.ctn > 0) parts.push(`${it.ctn} Ctn`);
                if (it.pkt > 0) parts.push(`${it.pkt} Pkt`);
                if (it.pcs > 0) parts.push(`${it.pcs} Pcs`);
                return `${it.name} (${parts.join('+') || '0 pcs'} = ${it.totalEquivalentPieces} pcs)`;
            }).join('; ');

            let statusBadge = '';
            if (t.status === 'dispatched') {
                statusBadge = '<span class="badge badge-warning">⏳ Dispatched (Awaiting Receipt)</span>';
            } else if (t.status === 'received') {
                statusBadge = '<span class="badge badge-success">✅ Fully Received</span>';
            } else if (t.status === 'partially_received') {
                statusBadge = '<span class="badge badge-danger">⚠️ Received with Discrepancy</span>';
            } else {
                statusBadge = `<span class="badge badge-neutral">${t.status.toUpperCase()}</span>`;
            }

            return `
                <tr>
                    <td>
                        <span style="font-family: monospace; font-weight: 800; color: #2563eb;">#${t.transferNo}</span>
                        <div style="font-size: 0.72rem; color: #64748b;">${t.dispatchDate} ${t.dispatchTime}</div>
                    </td>
                    <td>
                        <div style="font-size: 0.82rem;"><strong>From:</strong> ${t.fromLocationName}</div>
                        <div style="font-size: 0.82rem; color: #0284c7;"><strong>To:</strong> ${t.toLocationName}</div>
                    </td>
                    <td>
                        <div style="font-size: 0.78rem; max-width: 280px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${itemsSummary}">
                            ${itemsSummary}
                        </div>
                        <div style="font-size: 0.72rem; color: #64748b;">
                            ${t.items.length} item line(s) | Total: <strong>${t.items.reduce((s, i) => s + i.totalEquivalentPieces, 0)} pcs</strong>
                        </div>
                    </td>
                    <td>
                        <div style="font-size: 0.75rem;"><strong>By:</strong> ${t.dispatchedByName}</div>
                        ${t.receivedByName ? `<div style="font-size: 0.72rem; color: #059669;"><strong>Received:</strong> ${t.receivedByName}</div>` : '<div style="font-size: 0.72rem; color: #d97706;">Pending receipt confirmation</div>'}
                    </td>
                    <td>
                        ${statusBadge}
                        ${t.discrepancies && t.discrepancies.length > 0 ? `
                            <div style="font-size: 0.7rem; color: #dc2626; margin-top: 2px;">
                                ${t.discrepancies.length} discrepancy line(s) logged
                            </div>
                        ` : ''}
                    </td>
                    <td>
                        <div style="display: flex; gap: 0.35rem; align-items: center;">
                            ${isAwaiting ? `
                                <button class="btn btn-secondary btn-sm" onclick="transferManager.showConfirmReceiptModal('${t.id}')">
                                    📥 Confirm Receipt
                                </button>
                            ` : ''}
                            <button class="btn btn-outline btn-sm" onclick="transferManager.printThermalTransferReceipt('${t.id}')">
                                🖨️ Thermal Receipt
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        // Create transfer button
        const createBtn = document.getElementById('btn-create-transfer');
        if (createBtn) {
            createBtn.addEventListener('click', () => this.showCreateTransferModal());
        }

        // Add line item to transfer cart
        const addLineBtn = document.getElementById('btn-add-transfer-line');
        if (addLineBtn) {
            addLineBtn.addEventListener('click', () => this.addItemToTransferCart());
        }

        // Dispatch transfer button
        const dispatchBtn = document.getElementById('btn-dispatch-transfer-confirm');
        if (dispatchBtn) {
            dispatchBtn.addEventListener('click', () => this.dispatchTransferFromModal());
        }

        // Status filter tabs
        document.querySelectorAll('.trans-filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.trans-filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.selectedFilterStatus = btn.getAttribute('data-status');
                this.renderTransfersList();
            });
        });

        // Add location button
        const addLocBtn = document.getElementById('btn-add-location');
        if (addLocBtn) {
            addLocBtn.style.display = window.auth.isAdmin() ? '' : 'none';
            addLocBtn.addEventListener('click', () => this.showLocationModal());
        }

        const dateFilter = document.getElementById('trans-date-filter');
        if (dateFilter) {
            dateFilter.value = this.transferDate;
            dateFilter.addEventListener('change', e => { this.transferDate = e.target.value; this.renderTransfersList(); });
        }

        const locForm = document.getElementById('location-form');
        if (locForm) {
            locForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveLocationFromForm();
            });
        }
    }

    // ================= Create & Dispatch Stock Transfer Modal =================
    showCreateTransferModal() {
        const modal = document.getElementById('create-transfer-modal');
        if (!modal) return;

        this.newTransferCart = [];
        this.renderLocationSelects();
        this.renderTransferItemPicker();
        this.renderTransferCartTable();
        document.getElementById('transfer-notes-input').value = '';

        modal.classList.add('active');
    }

    renderTransferItemPicker() {
        const select = document.getElementById('transfer-item-select');
        const fromLocId = document.getElementById('transfer-from-location').value;
        if (!select) return;

        const items = window.db.getItems();
        select.innerHTML = '<option value="">-- Choose Electronic Product --</option>' + items.map(i => {
            const stockAtSource = window.db.getItemStockAt(i.id, fromLocId);
            const breakdown = window.db.breakdownStock(stockAtSource, i.piecesPerCtn, i.piecesPerPkt);
            return `
                <option value="${i.id}" data-ctn="${i.piecesPerCtn}" data-pkt="${i.piecesPerPkt}">
                    [${i.code}] ${i.name} (Available: ${breakdown.displayText})
                </option>
            `;
        }).join('');

        const updateUnitHelp = () => {
            const opt = select.selectedOptions[0];
            const helpEl = document.getElementById('transfer-unit-conversion-help');
            if (opt && opt.value) {
                const ctnSize = opt.getAttribute('data-ctn');
                const pktSize = opt.getAttribute('data-pkt');
                if (helpEl) {
                    helpEl.innerHTML = `📦 1 Ctn = <strong>${ctnSize} pcs</strong> ${pktSize > 1 ? `| ✉️ 1 Pkt = <strong>${pktSize} pcs</strong>` : ''}`;
                }
            } else if (helpEl) {
                helpEl.innerHTML = '';
            }
        };

        select.onchange = updateUnitHelp;
    }

    addItemToTransferCart() {
        const itemSelect = document.getElementById('transfer-item-select');
        const itemId = itemSelect.value;
        const item = window.db.getItemById(itemId);
        if (!item) {
            window.showToast('Please select a product to transfer.', 'warning');
            return;
        }

        const ctns = Number(document.getElementById('trans-input-ctn').value) || 0;
        const pkts = Number(document.getElementById('trans-input-pkt').value) || 0;
        const pcs = Number(document.getElementById('trans-input-pcs').value) || 0;

        const totalPieces = (ctns * item.piecesPerCtn) + (pkts * (item.piecesPerPkt || 1)) + pcs;
        if (totalPieces <= 0) {
            window.showToast('Please enter quantity to transfer (in Cartons, Packets, or Pieces).', 'warning');
            return;
        }

        const fromLocId = document.getElementById('transfer-from-location').value;
        const availableStock = window.db.getItemStockAt(item.id, fromLocId);

        // Check if sending location has enough stock
        if (totalPieces > availableStock) {
            window.showToast(`Insufficient stock! Source only has ${availableStock} pieces available (${totalPieces} requested).`, 'error');
            return;
        }

        // Add or update in transfer cart
        const existingIdx = this.newTransferCart.findIndex(ci => ci.itemId === item.id);
        if (existingIdx >= 0) {
            this.newTransferCart[existingIdx] = {
                itemId: item.id,
                code: item.code,
                name: item.name,
                piecesPerCtn: item.piecesPerCtn,
                piecesPerPkt: item.piecesPerPkt,
                ctn: ctns,
                pkt: pkts,
                pcs: pcs,
                totalEquivalentPieces: totalPieces
            };
        } else {
            this.newTransferCart.push({
                itemId: item.id,
                code: item.code,
                name: item.name,
                piecesPerCtn: item.piecesPerCtn,
                piecesPerPkt: item.piecesPerPkt,
                ctn: ctns,
                pkt: pkts,
                pcs: pcs,
                totalEquivalentPieces: totalPieces
            });
        }

        // Reset inputs
        document.getElementById('trans-input-ctn').value = 0;
        document.getElementById('trans-input-pkt').value = 0;
        document.getElementById('trans-input-pcs').value = 0;
        itemSelect.value = '';
        document.getElementById('transfer-unit-conversion-help').innerHTML = '';

        this.renderTransferCartTable();
    }

    removeTransferCartItem(index) {
        this.newTransferCart.splice(index, 1);
        this.renderTransferCartTable();
    }

    renderTransferCartTable() {
        const tbody = document.getElementById('transfer-cart-table-body');
        const countBadge = document.getElementById('transfer-cart-line-count');
        if (countBadge) countBadge.textContent = this.newTransferCart.length;
        if (!tbody) return;

        if (this.newTransferCart.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 1.5rem; color: #94a3b8;">
                        No electronic items added to transfer yet. Select product and enter Cartons/Packets/Pieces above.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = this.newTransferCart.map((it, idx) => `
            <tr>
                <td><code>${it.code}</code></td>
                <td><strong>${it.name}</strong></td>
                <td style="text-align: center;"><strong>${it.ctn}</strong></td>
                <td style="text-align: center;"><strong>${it.pkt}</strong></td>
                <td style="text-align: center;"><strong>${it.pcs}</strong></td>
                <td style="text-align: right; color: #2563eb; font-weight: 800;">
                    ${it.totalEquivalentPieces} pcs
                </td>
                <td style="text-align: center;">
                    <button class="btn-remove-item" onclick="transferManager.removeTransferCartItem(${idx})">&times;</button>
                </td>
            </tr>
        `).join('');
    }

    dispatchTransferFromModal() {
        if (this.newTransferCart.length === 0) {
            window.showToast('Please add at least one electronic product to transfer.', 'warning');
            return;
        }

        const fromLocationId = document.getElementById('transfer-from-location').value;
        const toLocationId = document.getElementById('transfer-to-location').value;

        if (fromLocationId === toLocationId) {
            window.showToast('Source and Destination locations must be different.', 'error');
            return;
        }

        const currentUser = window.auth.getCurrentUser();
        const notes = document.getElementById('transfer-notes-input').value.trim();

        const transferData = {
            fromLocationId: fromLocationId,
            toLocationId: toLocationId,
            userId: currentUser ? currentUser.id : 'usr-1',
            userName: currentUser ? currentUser.name : 'Staff Member',
            username: currentUser ? currentUser.username : 'staff',
            items: this.newTransferCart,
            notes: notes
        };

        // Dispatch (NO approval needed!)
        const transfer = window.db.dispatchStockTransfer(transferData);

        window.showToast(`Stock Transfer #${transfer.transferNo} successfully dispatched! Stock deducted from sending location.`, 'success');

        this.closeCreateTransferModal();
        this.renderTransfersList();

        // Refresh inventory and catalog
        if (window.stockManager) window.stockManager.renderInventoryTable();
        if (window.posTerminal) window.posTerminal.renderCatalog();

        // Immediately prompt thermal receipt
        this.printThermalTransferReceipt(transfer.id);
    }

    closeCreateTransferModal() {
        const modal = document.getElementById('create-transfer-modal');
        if (modal) modal.classList.remove('active');
    }

    // ================= Confirm Physical Receipt Modal at Destination =================
    showConfirmReceiptModal(transferId) {
        const transfer = window.db.getTransferById(transferId);
        if (!transfer) return;

        const modal = document.getElementById('confirm-receipt-modal');
        if (!modal) return;

        document.getElementById('confirm-rec-transfer-id').value = transfer.id;
        document.getElementById('confirm-rec-trans-no').textContent = '#' + transfer.transferNo;
        document.getElementById('confirm-rec-from').textContent = transfer.fromLocationName;
        document.getElementById('confirm-rec-to').textContent = transfer.toLocationName;
        document.getElementById('confirm-rec-dispatched-by').textContent = `${transfer.dispatchedByName} (${transfer.dispatchDate} ${transfer.dispatchTime})`;
        document.getElementById('confirm-rec-notes').value = '';

        const tbody = document.getElementById('confirm-rec-items-body');
        tbody.innerHTML = transfer.items.map((it, idx) => `
            <tr data-item-id="${it.itemId}" data-idx="${idx}">
                <td>
                    <strong>${it.name}</strong>
                    <div style="font-size: 0.72rem; color: #64748b;">Code: <code>${it.code}</code> (1 Ctn = ${it.piecesPerCtn} pcs)</div>
                </td>
                <td style="text-align: center; background: #f8fafc;">
                    <strong>${it.ctn} Ctn, ${it.pkt} Pkt, ${it.pcs} Pcs</strong>
                    <div style="font-size: 0.72rem; color: #2563eb;">Total: ${it.totalEquivalentPieces} pcs</div>
                </td>
                <td>
                    <div style="display: flex; gap: 0.35rem; align-items: center;">
                        <input type="number" class="form-control rec-input-ctn" value="${it.ctn}" min="0" style="width: 55px; padding: 2px 4px; text-align: center;" title="Cartons"> Ctn
                        <input type="number" class="form-control rec-input-pkt" value="${it.pkt}" min="0" style="width: 55px; padding: 2px 4px; text-align: center;" title="Packets"> Pkt
                        <input type="number" class="form-control rec-input-pcs" value="${it.pcs}" min="0" style="width: 55px; padding: 2px 4px; text-align: center;" title="Pieces"> Pcs
                    </div>
                </td>
                <td>
                    <select class="form-control rec-input-condition" style="font-size: 0.78rem;">
                        <option value="good">Good Condition</option>
                        <option value="shortage">Shortage Detected</option>
                        <option value="damaged">Damaged Goods</option>
                        <option value="excess">Excess Received</option>
                    </select>
                </td>
            </tr>
        `).join('');

        modal.classList.add('active');
    }

    processConfirmReceiptFromModal() {
        const transferId = document.getElementById('confirm-rec-transfer-id').value;
        const transfer = window.db.getTransferById(transferId);
        if (!transfer) return;

        const rows = document.querySelectorAll('#confirm-rec-items-body tr');
        const receivedItems = [];
        const discrepancies = [];

        rows.forEach(row => {
            const itemId = row.getAttribute('data-item-id');
            const sentItem = transfer.items.find(i => i.itemId === itemId);
            if (!sentItem) return;

            const recCtn = Number(row.querySelector('.rec-input-ctn').value) || 0;
            const recPkt = Number(row.querySelector('.rec-input-pkt').value) || 0;
            const recPcs = Number(row.querySelector('.rec-input-pcs').value) || 0;
            const condition = row.querySelector('.rec-input-condition').value;

            const totalRecPieces = (recCtn * sentItem.piecesPerCtn) + (recPkt * (sentItem.piecesPerPkt || 1)) + recPcs;

            receivedItems.push({
                itemId: sentItem.itemId,
                code: sentItem.code,
                name: sentItem.name,
                ctn: recCtn,
                pkt: recPkt,
                pcs: recPcs,
                totalEquivalentPieces: totalRecPieces
            });

            // Check discrepancy
            if (totalRecPieces !== sentItem.totalEquivalentPieces || condition !== 'good') {
                const diff = totalRecPieces - sentItem.totalEquivalentPieces;
                discrepancies.push({
                    itemId: sentItem.itemId,
                    code: sentItem.code,
                    name: sentItem.name,
                    sentPieces: sentItem.totalEquivalentPieces,
                    receivedPieces: totalRecPieces,
                    diffPieces: diff,
                    type: condition !== 'good' ? condition : (diff < 0 ? 'shortage' : 'excess'),
                    explanation: condition === 'damaged' 
                        ? 'Goods damaged in transit' 
                        : (diff < 0 ? `Shortage of ${Math.abs(diff)} pcs` : `Excess of ${diff} pcs`)
                });
            }
        });

        const currentUser = window.auth.getCurrentUser();
        const notes = document.getElementById('confirm-rec-notes').value.trim();

        const updated = window.db.confirmStockTransferReceipt(
            transferId,
            receivedItems,
            discrepancies,
            currentUser || { id: 'usr-1', name: 'Supervisor' },
            notes
        );

        window.showToast(`Stock transfer #${updated.transferNo} confirmed and received! Stock credited to ${updated.toLocationName}.`, 'success');

        this.closeConfirmReceiptModal();
        this.renderTransfersList();

        // Refresh inventory and catalog
        if (window.stockManager) window.stockManager.renderInventoryTable();
        if (window.posTerminal) window.posTerminal.renderCatalog();

        // Print updated thermal receipt with received confirmation details!
        this.printThermalTransferReceipt(updated.id);
    }

    closeConfirmReceiptModal() {
        const modal = document.getElementById('confirm-receipt-modal');
        if (modal) modal.classList.remove('active');
    }

    // ================= Print Thermal Transfer Receipt =================
    printThermalTransferReceipt(transferId) {
        const transfer = window.db.getTransferById(transferId);
        if (!transfer) return;

        const receiptHTML = this.buildThermalReceiptHTML(transfer);

        if (window.posTerminal) {
            window.posTerminal.lastReceiptType = 'transfer';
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

    buildThermalReceiptHTML(transfer) {
        const settings = window.db.getSettings();
        const isReceived = transfer.status === 'received' || transfer.status === 'partially_received';

        return `
            <div class="thermal-receipt">
                <div class="receipt-header">
                    <h2>BYGRACE ELECTRONICS</h2>
                    <p style="font-weight: 800; font-size: 11px; letter-spacing: 0.5px; margin: 3px 0;">STOCK TRANSFER RECEIPT</p>
                    <p style="font-family: monospace; font-size: 13px; font-weight: 900;">Transfer No: ${transfer.transferNo}</p>
                </div>

                <div class="receipt-divider"></div>

                <div class="receipt-meta">
                    <div class="receipt-meta-row">
                        <span><strong>From:</strong> ${transfer.fromLocationName}</span>
                    </div>
                    <div class="receipt-meta-row">
                        <span><strong>To:</strong> ${transfer.toLocationName}</span>
                    </div>
                    <div class="receipt-meta-row">
                        <span><strong>Date:</strong> ${transfer.dispatchDate} ${transfer.dispatchTime}</span>
                    </div>
                    <div class="receipt-meta-row">
                        <span><strong>Created by:</strong> ${transfer.createdByName} (${transfer.createdByUsername})</span>
                    </div>
                    <div class="receipt-meta-row">
                        <span><strong>Dispatched by:</strong> ${transfer.dispatchedByName}</span>
                    </div>
                    <div class="receipt-meta-row">
                        <span><strong>Received by:</strong> ${transfer.receivedByName ? `${transfer.receivedByName} (${transfer.receiveDate} ${transfer.receiveTime})` : 'Awaiting receipt'}</span>
                    </div>
                    <div class="receipt-meta-row">
                        <span><strong>Status:</strong> ${transfer.status.toUpperCase()}</span>
                    </div>
                </div>

                <div class="receipt-divider"></div>

                <table class="receipt-table">
                    <thead>
                        <tr>
                            <th style="width: 40%;">Item</th>
                            <th style="width: 20%; text-align: center;">Carton</th>
                            <th style="width: 20%; text-align: center;">Packet</th>
                            <th style="width: 20%; text-align: right;">Piece</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${transfer.items.map(it => `
                            <tr>
                                <td>
                                    <div class="receipt-item-desc">${it.name}</div>
                                    <div class="receipt-item-sub">Code: ${it.code} (1 Ctn = ${it.piecesPerCtn} pcs)</div>
                                </td>
                                <td style="text-align: center; vertical-align: middle; font-weight: 700;">${it.ctn}</td>
                                <td style="text-align: center; vertical-align: middle; font-weight: 700;">${it.pkt}</td>
                                <td style="text-align: right; vertical-align: middle; font-weight: 700;">${it.pcs}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div class="receipt-divider"></div>

                <div style="font-size: 10px; margin: 4px 0;">
                    <div style="display: flex; justify-content: space-between;">
                        <span>Total Product Lines:</span>
                        <strong>${transfer.items.length} lines</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-top: 2px;">
                        <span>Total Equivalent Pieces:</span>
                        <strong style="font-size: 11px;">${transfer.items.reduce((s, i) => s + i.totalEquivalentPieces, 0)} pcs</strong>
                    </div>
                </div>

                ${transfer.discrepancies && transfer.discrepancies.length > 0 ? `
                    <div class="receipt-divider"></div>
                    <div style="background: #fee2e2; padding: 4px; border-radius: 4px; font-size: 9.5px; color: #991b1b;">
                        <strong>⚠️ DISCREPANCIES REPORTED AT RECEIPT:</strong>
                        <ul style="margin: 2px 0 0 14px; padding: 0;">
                            ${transfer.discrepancies.map(d => `
                                <li>${d.name}: Sent ${d.sentPieces} pcs vs Rec ${d.receivedPieces} pcs (${d.explanation})</li>
                            `).join('')}
                        </ul>
                    </div>
                ` : ''}

                ${transfer.notes ? `<div style="font-size: 9px; font-style: italic; margin-top: 4px;">Notes: ${transfer.notes}</div>` : ''}

                <div class="receipt-double-divider"></div>

                <div style="margin-top: 15px; font-size: 10px;">
                    <div style="margin-bottom: 12px;">Dispatched by: _______________________</div>
                    <div style="margin-bottom: 6px;">Received by:   ${transfer.receivedByName ? `<strong>${transfer.receivedByName}</strong>` : '_______________________'}</div>
                    <div style="font-size: 9px; color: #475569;">Physical check confirmed before stock is updated</div>
                </div>

                <div class="receipt-footer">
                    <p>Thank you – ByGrace Electronics</p>
                    <p style="font-size: 8px; color: #64748b; margin-top: 2px;">*** Thermal Stock Transfer Slip ***</p>
                </div>
            </div>
        `;
    }

    // ================= Manage Locations (Shops & Stores) =================
    renderLocationsManagement() {
        const tbody = document.getElementById('locations-table-body');
        if (!tbody) return;

        const locations = window.db.getLocations();
        const canManage = window.auth.isAdmin();
        const addLocationButton = document.getElementById('btn-add-location');
        if (addLocationButton) addLocationButton.style.display = canManage ? '' : 'none';
        const items = window.db.getItems();

        tbody.innerHTML = locations.map(loc => {
            // Calculate total stock in this location
            const totalPieces = items.reduce((sum, it) => sum + window.db.getItemStockAt(it.id, loc.id), 0);
            const totalValuation = items.reduce((sum, it) => {
                const pcs = window.db.getItemStockAt(it.id, loc.id);
                return sum + (pcs * (it.costPricePcs || it.wholesalePricePcs || 0));
            }, 0);

            return `
                <tr>
                    <td>
                        <span style="font-family: monospace; font-weight: 700; color: #2563eb;">${loc.code || 'LOC'}</span>
                    </td>
                    <td>
                        <div style="font-weight: 700; color: #0f172a;">${loc.name}</div>
                        <div style="font-size: 0.75rem; color: #64748b;">${loc.address || 'No address specified'}</div>
                    </td>
                    <td>
                        <span class="badge ${loc.type === 'store' ? 'badge-info' : 'badge-success'}">
                            ${loc.type === 'store' ? '🏢 Warehouse / Store' : '🛍️ Retail Shop'}
                        </span>
                    </td>
                    <td>${loc.phone || '-'}</td>
                    <td>
                        <strong>${totalPieces.toLocaleString()} pcs</strong>
                        <div style="font-size: 0.72rem; color: #059669;">Value: KES ${totalValuation.toLocaleString()}</div>
                    </td>
                    <td>
                        <span class="badge ${loc.active !== false ? 'badge-success' : 'badge-danger'}">
                            ${loc.active !== false ? 'Active' : 'Disabled'}
                        </span>
                        ${canManage ? `<button class="btn btn-outline btn-sm" onclick="transferManager.editLocation('${loc.id}')">✏️ Edit</button> ${loc.id !== 'loc-1' && loc.id !== 'loc-2' ? `<button class="btn btn-danger btn-sm" onclick="transferManager.deleteLocation('${loc.id}')">🗑 Delete</button>` : ''}` : ''}
                    </td>
                </tr>
            `;
        }).join('');
    }

    showLocationModal() {
        if (!window.auth.isAdmin()) { window.showToast('Only an administrator can register shops or stores.', 'error'); return; }
        const modal = document.getElementById('location-modal');
        const form = document.getElementById('location-form');
        if (!modal || !form) return;

        form.reset();
        document.getElementById('loc-id').value = '';
        document.getElementById('location-modal-title').textContent = 'Register Shop or Store';
        document.getElementById('loc-save-button').textContent = 'Save Location';
        modal.classList.add('active');
    }

    editLocation(id) {
        if (!window.auth.isAdmin()) { window.showToast('Only an administrator can edit shops and stores.', 'error'); return; }
        const location = window.db.getLocationById(id);
        if (!location) return;
        this.showLocationModal();
        document.getElementById('loc-id').value = location.id;
        document.getElementById('loc-name').value = location.name || '';
        document.getElementById('loc-code').value = location.code || '';
        document.getElementById('loc-type').value = location.type || 'shop';
        document.getElementById('loc-address').value = location.address || '';
        document.getElementById('loc-phone').value = location.phone || '';
        document.getElementById('location-modal-title').textContent = 'Edit Shop or Store';
        document.getElementById('loc-save-button').textContent = 'Save Changes';
    }

    saveLocationFromForm() {
        if (!window.auth.isAdmin()) { window.showToast('Only an administrator can register shops or stores.', 'error'); return; }
        const name = document.getElementById('loc-name').value.trim();
        const code = document.getElementById('loc-code').value.trim().toUpperCase();
        const type = document.getElementById('loc-type').value;
        const address = document.getElementById('loc-address').value.trim();
        const phone = document.getElementById('loc-phone').value.trim();
        const id = document.getElementById('loc-id').value;

        if (!name || !code) {
            window.showToast('Please provide Location Name and Code.', 'warning');
            return;
        }

        const existing = id ? window.db.getLocationById(id) : null;
        const newLoc = {
            ...(existing || {}),
            id: id || 'loc-' + Date.now(),
            name: name,
            code: code,
            type: type,
            address: address,
            phone: phone,
            active: existing ? existing.active !== false : true
        };

        window.db.saveLocation(newLoc);
        window.showToast(id ? `Location "${name}" updated successfully!` : `New location "${name}" registered successfully!`, 'success');

        this.closeLocationModal();
        this.renderLocationSelects();
        this.renderLocationsManagement();
        if (window.stockManager) { window.stockManager.renderLocationFilter(); window.stockManager.renderInventoryTable(); }
        if (window.posTerminal) window.posTerminal.renderCatalog();
    }

    renameLocation(locationId) {
        if (!window.auth.isAdmin()) { window.showToast('Only an administrator can rename shops or stores.', 'error'); return; }
        const location = window.db.getLocationById(locationId);
        if (!location) return;
        const name = window.prompt(`Enter a new name for ${location.name}:`, location.name);
        if (name === null) return;
        const cleaned = name.trim();
        if (!cleaned) { window.showToast('Location name cannot be empty.', 'warning'); return; }
        location.name = cleaned;
        window.db.saveLocation(location);
        this.renderLocationSelects();
        this.renderLocationsManagement();
        if (window.stockManager) window.stockManager.renderInventoryTable();
        if (window.posTerminal) window.posTerminal.renderCatalog();
        window.showToast(`Location renamed to “${cleaned}”.`, 'success');
    }

    deleteLocation(id) {
        if (!window.auth.isAdmin()) { window.showToast('Only an administrator can delete shops and stores.', 'error'); return; }
        const location = window.db.getLocationById(id);
        if (!location || id === 'loc-1' || id === 'loc-2') { window.showToast('Main Store and Main Shop cannot be deleted.', 'error'); return; }
        if (!confirm(`Delete ${location.name}? Transfer all stock out first. Historical transactions will remain in reports.`)) return;
        try {
            window.db.deleteLocation(id);
            this.renderLocationSelects();
            this.renderLocationsManagement();
            if (window.stockManager) { window.stockManager.renderLocationFilter(); window.stockManager.renderInventoryTable(); }
            if (window.posTerminal) window.posTerminal.renderCatalog();
            window.showToast(`${location.name} deleted.`, 'success');
        } catch (error) { window.showToast(error.message, 'error'); }
    }

    closeLocationModal() {
        const modal = document.getElementById('location-modal');
        if (modal) modal.classList.remove('active');
    }
}

window.transferManager = new TransferManager();
