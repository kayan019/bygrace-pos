/**
 * Bygrace Electronics Shop - Purchasing & Supplier Management Module
 * Supplier CRUD, Purchase Order creation with ctn/pkt/pcs quantities,
 * Supplier balance settlement, aligned with db.addPurchaseOrder() schema.
 */

class PurchasingManager {
    constructor() {
        this.poCart = [];
    }

    init() {
        if (!this.checkAccess()) return;
        this.renderSupplierTable();
        this.renderPurchaseOrderTable();
        this.bindEvents();
    }

    checkAccess() {
        const hasAccess = window.auth.can('purchasing');
        const content = document.getElementById('purchasing-content');
        const deniedBox = document.getElementById('purchasing-access-denied');

        if (!hasAccess) {
            if (content) content.style.display = 'none';
            if (deniedBox) deniedBox.style.display = 'flex';
            return false;
        }
        if (content) content.style.display = 'block';
        if (deniedBox) deniedBox.style.display = 'none';
        return true;
    }

    // ================= Suppliers =================
    renderSupplierTable() {
        const tbody = document.getElementById('supplier-table-body');
        if (!tbody) return;

        const suppliers = window.db.getSuppliers();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const countEl = document.getElementById('purchasing-supplier-count');
        const balEl = document.getElementById('purchasing-total-owed');
        if (countEl) countEl.textContent = suppliers.length;
        const totalOwed = suppliers.reduce((s, sup) => s + (Number(sup.currentBalance) || 0), 0);
        if (balEl) balEl.textContent = `${curr} ${totalOwed.toLocaleString()}`;

        if (suppliers.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:2rem;">No suppliers registered yet. Click "Add Supplier" to get started.</td></tr>`;
            return;
        }

        tbody.innerHTML = suppliers.map(s => `
            <tr>
                <td>
                    <div style="font-weight:700;">${s.name}</div>
                    <div style="font-size:0.72rem;color:#64748b;">${s.contactPerson || ''}</div>
                </td>
                <td>${s.phone || '-'}</td>
                <td>${s.location || '-'}</td>
                <td>${s.paymentTerms || '-'}</td>
                <td style="font-weight:700;color:${(s.currentBalance || 0) > 0 ? '#dc2626' : '#059669'};">
                    ${curr} ${(Number(s.currentBalance) || 0).toLocaleString()}
                </td>
                <td>
                    <div style="display:flex;gap:0.3rem;">
                        ${(Number(s.currentBalance) || 0) > 0 ? `<button class="btn btn-secondary btn-sm" onclick="purchasingManager.paySupplierBalance('${s.id}')" title="Pay Supplier">💵 Pay</button>` : ''}
                        <button class="btn btn-outline btn-sm" onclick="purchasingManager.editSupplier('${s.id}')" title="Edit">✏️</button>
                        <button class="btn btn-outline btn-sm" onclick="purchasingManager.deleteSupplier('${s.id}')" style="color:#dc2626;" title="Delete">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    paySupplierBalance(supplierId) {
        const sup = window.db.getSupplierById(supplierId);
        if (!sup || (Number(sup.currentBalance) || 0) <= 0) return;

        const amtStr = prompt(`Enter payment amount to ${sup.name} (Outstanding: KES ${sup.currentBalance.toLocaleString()}):`, sup.currentBalance);
        if (amtStr === null) return;
        const amt = Number(amtStr) || 0;
        if (amt <= 0) {
            window.showToast('Invalid payment amount.', 'warning');
            return;
        }

        const method = confirm('Click OK to pay from BANK / M-PESA, or Cancel to pay from CASH Drawer.') ? 'bank' : 'cash';
        const currentUser = window.auth.getCurrentUser();

        sup.currentBalance = Math.max(0, (Number(sup.currentBalance) || 0) - amt);
        window.db.saveSupplier(sup);

        window.db.addCashBookEntry({
            locationId: window.db.getActiveLocationId(),
            date: new Date().toISOString().split('T')[0],
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            type: 'outflow',
            category: 'Supplier Payment',
            account: method,
            cashAmount: method === 'cash' ? amt : 0,
            bankAmount: method === 'bank' ? amt : 0,
            description: `Supplier settlement to ${sup.name}`,
            recordedBy: currentUser ? currentUser.name : 'Manager'
        });

        window.showToast(`Paid KES ${amt.toLocaleString()} to ${sup.name} via ${method.toUpperCase()}.`, 'success');
        this.renderSupplierTable();
        if (window.cashBookManager) window.cashBookManager.renderBalances();
    }

    showSupplierModal(supplier = null) {
        const modal = document.getElementById('supplier-modal');
        if (!modal) return;

        const title = document.getElementById('supplier-modal-title');
        if (title) title.textContent = supplier ? 'Edit Supplier' : 'Add New Supplier';

        document.getElementById('sup-form-id').value = supplier ? supplier.id : '';
        document.getElementById('sup-name').value = supplier ? supplier.name : '';
        document.getElementById('sup-contact').value = supplier ? (supplier.contactPerson || '') : '';
        document.getElementById('sup-phone').value = supplier ? (supplier.phone || '') : '';
        document.getElementById('sup-email').value = supplier ? (supplier.email || '') : '';
        document.getElementById('sup-location').value = supplier ? (supplier.location || '') : '';
        document.getElementById('sup-terms').value = supplier ? (supplier.paymentTerms || '') : '';
        document.getElementById('sup-balance').value = supplier ? (supplier.currentBalance || 0) : 0;
        document.getElementById('sup-notes').value = supplier ? (supplier.notes || '') : '';

        modal.classList.add('active');
    }

    editSupplier(id) {
        const sup = window.db.getSupplierById(id);
        if (sup) this.showSupplierModal(sup);
    }

    saveSupplierFromForm() {
        const id = document.getElementById('sup-form-id').value;
        const data = {
            name: document.getElementById('sup-name').value.trim(),
            contactPerson: document.getElementById('sup-contact').value.trim(),
            phone: document.getElementById('sup-phone').value.trim(),
            email: document.getElementById('sup-email').value.trim(),
            location: document.getElementById('sup-location').value.trim(),
            paymentTerms: document.getElementById('sup-terms').value.trim(),
            currentBalance: Number(document.getElementById('sup-balance').value) || 0,
            notes: document.getElementById('sup-notes').value.trim()
        };

        if (!data.name) {
            window.showToast('Supplier name is required.', 'warning');
            return;
        }

        if (id) data.id = id;
        window.db.saveSupplier(data);
        window.showToast(`Supplier "${data.name}" ${id ? 'updated' : 'added'} successfully!`, 'success');

        document.getElementById('supplier-modal').classList.remove('active');
        this.renderSupplierTable();
    }

    deleteSupplier(id) {
        if (!confirm('Delete this supplier? This cannot be undone.')) return;
        window.db.deleteSupplier(id);
        window.showToast('Supplier deleted.', 'info');
        this.renderSupplierTable();
    }

    // ================= Purchase Orders =================
    renderPurchaseOrderTable() {
        const tbody = document.getElementById('purchase-orders-body');
        if (!tbody) return;

        const purchases = window.db.getPurchases();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const poCountEl = document.getElementById('purchasing-po-count');
        if (poCountEl) poCountEl.textContent = purchases.length;

        if (purchases.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:2rem;">No purchase orders created yet.</td></tr>`;
            return;
        }

        tbody.innerHTML = purchases.map(po => {
            const itemsSummary = (po.items || []).map(li => `${li.itemName} (${li.qty} ${li.unit})`).join(', ');
            const statusBadge = po.paymentStatus === 'paid'
                ? '<span class="badge badge-success">PAID</span>'
                : '<span class="badge badge-warning">CREDIT</span>';
            const totalAmt = Number(po.totalAmount !== undefined ? po.totalAmount : po.totalCost) || 0;
            return `
                <tr>
                    <td>
                        <span style="font-family:monospace;font-weight:700;color:#2563eb;">#${po.id}</span>
                        <div style="font-size:0.72rem;color:#64748b;">${po.date} ${po.time || ''}</div>
                    </td>
                    <td><strong>${po.supplierName || 'Unknown'}</strong></td>
                    <td style="font-size:0.8rem;max-width:280px;">${itemsSummary || '-'}</td>
                    <td style="font-weight:700;">${curr} ${totalAmt.toLocaleString()}</td>
                    <td>${statusBadge}</td>
                    <td>${po.receivingLocation || window.db.getLocationName(po.locationId)}</td>
                    <td><small>${po.recordedBy || po.createdBy || '-'}</small></td>
                </tr>
            `;
        }).join('');
    }

    showPurchaseOrderModal() {
        const modal = document.getElementById('purchase-order-modal');
        if (!modal) return;

        const supSelect = document.getElementById('po-supplier-select');
        const suppliers = window.db.getSuppliers();
        supSelect.innerHTML = '<option value="">-- Select Supplier --</option>' + suppliers.map(s =>
            `<option value="${s.id}">${s.name}</option>`
        ).join('');

        const itemSelect = document.getElementById('po-item-select');
        const items = window.db.getItems();
        itemSelect.innerHTML = '<option value="">-- Select Item --</option>' + items.map(i =>
            `<option value="${i.id}">[${i.code}] ${i.name} (Cost/pc: ${i.costPricePcs || 0})</option>`
        ).join('');

        itemSelect.onchange = () => {
            this.autofillPOUnitCost();
        };
        const unitSel = document.getElementById('po-unit');
        if (unitSel) unitSel.onchange = () => this.autofillPOUnitCost();

        const locSelect = document.getElementById('po-location-select');
        const locations = window.db.getLocations();
        const activeLocId = window.db.getActiveLocationId();
        locSelect.innerHTML = locations.map(l =>
            `<option value="${l.id}" ${l.id === activeLocId ? 'selected' : ''}>${l.name}</option>`
        ).join('');

        this.poCart = [];
        this.renderPOCartTable();

        document.getElementById('po-qty').value = 1;
        document.getElementById('po-unit-cost').value = '';

        modal.classList.add('active');
    }

    autofillPOUnitCost() {
        const itemId = document.getElementById('po-item-select').value;
        const unit = document.getElementById('po-unit').value;
        if (!itemId) return;
        const item = window.db.getItemById(itemId);
        if (!item) return;
        const costPcs = Number(item.costPricePcs) || 0;
        const mult = unit === 'ctn' ? (item.piecesPerCtn || 1) : (unit === 'pkt' ? (item.piecesPerPkt || 1) : 1);
        document.getElementById('po-unit-cost').value = costPcs * mult;
    }

    addLineToPO() {
        const itemId = document.getElementById('po-item-select').value;
        const unit = document.getElementById('po-unit').value;
        const qty = Number(document.getElementById('po-qty').value) || 0;
        const unitCost = Number(document.getElementById('po-unit-cost').value) || 0;

        if (!itemId || qty <= 0 || unitCost <= 0) {
            window.showToast('Select item, enter valid quantity and unit cost.', 'warning');
            return;
        }

        const item = window.db.getItemById(itemId);
        if (!item) return;

        const pieces = window.db.unitToPieces(item, unit, qty);
        const lineCost = unitCost * qty;

        this.poCart.push({
            itemId: item.id,
            itemCode: item.code,
            itemName: item.name,
            unit, qty, unitCost, lineCost, pieces
        });

        this.renderPOCartTable();
        document.getElementById('po-qty').value = 1;
        document.getElementById('po-unit-cost').value = '';
    }

    removePOLine(idx) {
        this.poCart.splice(idx, 1);
        this.renderPOCartTable();
    }

    renderPOCartTable() {
        const tbody = document.getElementById('po-cart-body');
        if (!tbody) return;

        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        if (!this.poCart || this.poCart.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:1rem;">No items added to PO yet.</td></tr>`;
            const lineCountEl = document.getElementById('po-line-count');
            if (lineCountEl) lineCountEl.textContent = '0';
            return;
        }

        const totalCost = this.poCart.reduce((s, li) => s + li.lineCost, 0);
        tbody.innerHTML = this.poCart.map((li, idx) => `
            <tr>
                <td><code>${li.itemCode}</code></td>
                <td>${li.itemName}</td>
                <td>${li.qty} ${li.unit.toUpperCase()} (${li.pieces} pcs)</td>
                <td>${curr} ${li.unitCost.toLocaleString()}</td>
                <td style="font-weight:700;">${curr} ${li.lineCost.toLocaleString()}</td>
                <td><button type="button" class="btn btn-outline btn-sm" style="color:#dc2626;" onclick="purchasingManager.removePOLine(${idx})">✕</button></td>
            </tr>
        `).join('') + `
            <tr style="background:#f8fafc;font-weight:800;">
                <td colspan="4" style="text-align:right;">TOTAL PO COST:</td>
                <td>${curr} ${totalCost.toLocaleString()}</td>
                <td></td>
            </tr>
        `;

        const lineCountEl = document.getElementById('po-line-count');
        if (lineCountEl) lineCountEl.textContent = this.poCart.length;
    }

    savePurchaseOrder() {
        const supplierId = document.getElementById('po-supplier-select').value;
        const locationId = document.getElementById('po-location-select').value;
        const paymentStatus = document.getElementById('po-payment-status').value;
        const paymentMethodEl = document.getElementById('po-payment-method');
        const paymentMethod = paymentMethodEl ? paymentMethodEl.value : 'bank';

        if (!supplierId) {
            window.showToast('Please select a supplier.', 'warning');
            return;
        }

        if (!this.poCart || this.poCart.length === 0) {
            window.showToast('Add at least one item to the purchase order.', 'warning');
            return;
        }

        const supplier = window.db.getSupplierById(supplierId);
        const locationName = window.db.getLocationName(locationId);
        const currentUser = window.auth.getCurrentUser();
        const totalAmount = this.poCart.reduce((s, li) => s + li.lineCost, 0);

        const po = {
            supplierId,
            supplierName: supplier ? supplier.name : 'Unknown',
            locationId: locationId,
            receivingLocation: locationName,
            items: this.poCart.map(li => ({
                itemId: li.itemId, itemCode: li.itemCode, itemName: li.itemName,
                unit: li.unit, qty: li.qty, unitCost: li.unitCost, lineCost: li.lineCost, pieces: li.pieces
            })),
            totalAmount,
            paymentStatus,
            paymentMethod,
            recordedBy: currentUser ? currentUser.name : 'Manager'
        };

        // db.addPurchaseOrder handles stock increment, supplier balance or cashbook outflow cleanly
        window.db.addPurchaseOrder(po);

        window.showToast(`Purchase Order #${po.id} received! Stock added to ${locationName}.`, 'success');

        document.getElementById('purchase-order-modal').classList.remove('active');
        this.poCart = [];
        this.renderSupplierTable();
        this.renderPurchaseOrderTable();

        if (window.stockManager) window.stockManager.renderInventoryTable();
        if (window.posTerminal) window.posTerminal.renderCatalog();
        if (window.cashBookManager) window.cashBookManager.renderBalances();
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        const addSupBtn = document.getElementById('btn-add-supplier');
        if (addSupBtn) {
            addSupBtn.addEventListener('click', () => this.showSupplierModal());
        }

        const supForm = document.getElementById('supplier-form');
        if (supForm) {
            supForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveSupplierFromForm();
            });
        }

        const addPOBtn = document.getElementById('btn-create-po');
        if (addPOBtn) {
            addPOBtn.addEventListener('click', () => this.showPurchaseOrderModal());
        }

        const addPOLineBtn = document.getElementById('btn-add-po-line');
        if (addPOLineBtn) {
            addPOLineBtn.addEventListener('click', () => this.addLineToPO());
        }

        const savePOBtn = document.getElementById('btn-save-po');
        if (savePOBtn) {
            savePOBtn.addEventListener('click', () => this.savePurchaseOrder());
        }
    }
}

window.purchasingManager = new PurchasingManager();
