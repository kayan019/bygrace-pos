/**
 * Bygrace Electronics Shop - Proforma Invoices & Delivery Notes Module
 * Create quotes without deducting stock, print thermal proforma invoices,
 * convert proforma to active POS sale, generate and print thermal delivery notes.
 */

class ProformaManager {
    constructor() {
        this.proformaCart = [];
    }

    init() {
        this.renderProformaTable();
        this.renderDeliveryNoteTable();
        this.bindEvents();
    }

    // ================= Proforma Invoices =================
    renderProformaTable() {
        const tbody = document.getElementById('proforma-table-body');
        if (!tbody) return;

        const proformas = window.db.getProformas();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const countEl = document.getElementById('proforma-count');
        if (countEl) countEl.textContent = proformas.length;

        if (proformas.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:2rem;">No proforma invoices created yet. Click "Create Proforma Quote" or save from POS Cart.</td></tr>`;
            return;
        }

        tbody.innerHTML = proformas.map(pf => {
            const itemsSummary = (pf.items || []).map(li =>
                `${li.itemName} ×${li.qty} ${li.unit}`
            ).join(', ');
            const statusBadge = pf.convertedToSale
                ? '<span class="badge badge-success">Converted to Sale</span>'
                : '<span class="badge badge-info">Open Quote</span>';
            return `
                <tr>
                    <td>
                        <span style="font-family:monospace;font-weight:700;color:#7c3aed;">#${pf.id}</span>
                        <div style="font-size:0.72rem;color:#64748b;">${pf.date} ${pf.time || ''}</div>
                    </td>
                    <td><strong>${pf.customerName || 'Walk-in'}</strong></td>
                    <td style="font-size:0.8rem;max-width:260px;">${itemsSummary || '-'}</td>
                    <td style="font-weight:700;">${curr} ${(Number(pf.total) || 0).toLocaleString()}</td>
                    <td>${pf.validUntil || '-'}</td>
                    <td>${statusBadge}</td>
                    <td>
                        <div style="display:flex;gap:0.3rem;">
                            <button class="btn btn-outline btn-sm" onclick="proformaManager.printProforma('${pf.id}')" title="Print Thermal Proforma">🖨️</button>
                            ${!pf.convertedToSale ? `<button class="btn btn-secondary btn-sm" onclick="proformaManager.convertToSale('${pf.id}')" title="Load into POS Checkout">💰 Convert</button>` : ''}
                            <button class="btn btn-outline btn-sm" onclick="proformaManager.deleteProforma('${pf.id}')" style="color:#dc2626;" title="Delete">🗑️</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    showProformaModal(prefilledItems = null, prefilledCustomer = '') {
        const modal = document.getElementById('proforma-modal');
        if (!modal) return;

        const itemSelect = document.getElementById('pf-item-select');
        const items = window.db.getItems();
        itemSelect.innerHTML = '<option value="">-- Select Electronic Item --</option>' + items.map(i =>
            `<option value="${i.id}">[${i.code}] ${i.name} (Ret: ${i.retailPricePcs} / Whl: ${i.wholesalePricePcs})</option>`
        ).join('');

        this.proformaCart = prefilledItems ? prefilledItems.map(li => ({ ...li })) : [];
        this.renderProformaCartTable();

        document.getElementById('pf-customer-name').value = prefilledCustomer || '';
        document.getElementById('pf-valid-days').value = 7;
        document.getElementById('pf-qty').value = 1;
        document.getElementById('pf-notes').value = '';

        modal.classList.add('active');
    }

    saveFromPOSCart() {
        if (!window.posTerminal || window.posTerminal.cart.length === 0) {
            window.showToast('Add items to the POS cart first before generating a Proforma Quote.', 'warning');
            return;
        }
        const prefilled = window.posTerminal.cart.map(ci => ({
            itemId: ci.itemId,
            itemCode: ci.code,
            itemName: ci.name,
            unit: ci.unit,
            qty: ci.qty,
            tier: window.posTerminal.pricingTier || 'retail',
            unitPrice: ci.unitPrice,
            lineTotal: ci.total
        }));
        const custName = window.posTerminal.getCustomerDisplayName();
        this.showProformaModal(prefilled, custName === 'Walk-in Cash Customer' ? '' : custName);
    }

    addLineToProforma() {
        const itemId = document.getElementById('pf-item-select').value;
        const unit = document.getElementById('pf-unit').value;
        const tier = document.getElementById('pf-tier').value;
        const qty = Number(document.getElementById('pf-qty').value) || 0;

        if (!itemId || qty <= 0) {
            window.showToast('Select an item and enter a valid quantity.', 'warning');
            return;
        }

        const item = window.db.getItemById(itemId);
        if (!item) return;

        const unitPrice = window.db.getPrice(item, unit, tier);
        const lineTotal = unitPrice * qty;

        this.proformaCart.push({
            itemId: item.id,
            itemCode: item.code,
            itemName: item.name,
            unit,
            qty,
            tier,
            unitPrice,
            lineTotal
        });

        this.renderProformaCartTable();
    }

    removeProformaLine(idx) {
        this.proformaCart.splice(idx, 1);
        this.renderProformaCartTable();
    }

    renderProformaCartTable() {
        const tbody = document.getElementById('pf-cart-body');
        if (!tbody) return;
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        if (this.proformaCart.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:1rem;">Add items to the proforma quote.</td></tr>`;
            return;
        }

        const grandTotal = this.proformaCart.reduce((s, li) => s + li.lineTotal, 0);
        tbody.innerHTML = this.proformaCart.map((li, idx) => `
            <tr>
                <td><code>${li.itemCode}</code> ${li.itemName}</td>
                <td>${li.qty} ${li.unit.toUpperCase()}</td>
                <td>${li.tier}</td>
                <td>${curr} ${li.unitPrice.toLocaleString()}</td>
                <td style="font-weight:700;">${curr} ${li.lineTotal.toLocaleString()}</td>
                <td><button type="button" class="btn btn-outline btn-sm" style="color:#dc2626;" onclick="proformaManager.removeProformaLine(${idx})">✕</button></td>
            </tr>
        `).join('') + `
            <tr style="background:#f8fafc;font-weight:800;">
                <td colspan="4" style="text-align:right;">GRAND TOTAL:</td>
                <td>${curr} ${grandTotal.toLocaleString()}</td>
                <td></td>
            </tr>
        `;
    }

    saveProforma() {
        const customerName = document.getElementById('pf-customer-name').value.trim();
        const validDays = Number(document.getElementById('pf-valid-days').value) || 7;
        const notes = document.getElementById('pf-notes').value.trim();

        if (this.proformaCart.length === 0) {
            window.showToast('Add at least one item to the proforma.', 'warning');
            return;
        }

        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';
        const now = new Date();
        const validUntil = new Date(now.getTime() + validDays * 86400000).toISOString().split('T')[0];
        const total = this.proformaCart.reduce((s, li) => s + li.lineTotal, 0);
        const currentUser = window.auth.getCurrentUser();

        const pf = {
            customerName: customerName || 'Walk-in Customer',
            locationName: window.db.getLocationName(window.db.getActiveLocationId()),
            items: this.proformaCart,
            total,
            validUntil,
            notes,
            createdBy: currentUser ? currentUser.name : 'Staff',
            convertedToSale: false
        };

        const saved = window.db.saveProforma(pf);
        window.showToast(`Proforma Invoice #${saved.id} created for ${curr} ${total.toLocaleString()}. Valid until ${validUntil}.`, 'success');

        document.getElementById('proforma-modal').classList.remove('active');
        this.proformaCart = [];
        this.renderProformaTable();
        this.printProforma(saved.id);
    }

    deleteProforma(id) {
        if (!confirm('Delete this proforma invoice?')) return;
        window.db.deleteProforma(id);
        window.showToast('Proforma deleted.', 'info');
        this.renderProformaTable();
    }

    convertToSale(id) {
        const proformas = window.db.getProformas();
        const pf = proformas.find(p => p.id === id);
        if (!pf) return;

        if (pf.convertedToSale) {
            window.showToast('This proforma has already been converted.', 'warning');
            return;
        }

        if (!window.posTerminal) return;

        const activeLocId = window.db.getActiveLocationId();
        const insufficient = [];

        // Check stock before converting
        pf.items.forEach(li => {
            const item = window.db.getItemById(li.itemId);
            if (!item) return;
            const needed = window.db.unitToPieces(item, li.unit, li.qty);
            const avail = window.db.getItemStockAt(item.id, activeLocId);
            if (needed > avail) {
                insufficient.push(`${item.name} (Need ${needed} pcs, Have ${avail} pcs)`);
            }
        });

        if (insufficient.length > 0) {
            window.showToast(`Insufficient stock at active branch: ${insufficient.join('; ')}`, 'error');
            return;
        }

        pf.convertedToSale = true;
        pf.convertedDate = new Date().toISOString().split('T')[0];
        window.db.saveProforma(pf);

        // Load directly into POS cart
        window.posTerminal.cart = [];
        pf.items.forEach(li => {
            const item = window.db.getItemById(li.itemId);
            if (item) {
                window.posTerminal.cart.push({
                    itemId: item.id,
                    code: item.code,
                    name: item.name,
                    piecesPerCtn: item.piecesPerCtn,
                    piecesPerPkt: item.piecesPerPkt,
                    unit: li.unit,
                    qty: li.qty,
                    unitPrice: li.unitPrice,
                    total: li.lineTotal
                });
            }
        });

        window.posTerminal.renderCart();
        window.app.switchTab('pos');
        this.renderProformaTable();
        window.showToast(`Proforma #${pf.id} loaded into POS cart! Proceed to Checkout.`, 'success');
    }

    printProforma(id) {
        const pf = window.db.getProformas().find(p => p.id === id);
        if (!pf) return;

        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const html = `
            <div class="thermal-receipt">
                <div class="receipt-header">
                    <h2>${settings.shopName}</h2>
                    <p style="font-weight:800;">PROFORMA INVOICE / QUOTATION</p>
                    <p>📍 ${settings.address}</p>
                    <p>📞 ${settings.phone}</p>
                </div>
                <div class="receipt-divider"></div>
                <div class="receipt-meta">
                    <div class="receipt-meta-row"><span>Quote No: <strong>#${pf.id}</strong></span><span>Date: ${pf.date}</span></div>
                    <div class="receipt-meta-row"><span>Customer: <strong>${pf.customerName}</strong></span></div>
                    <div class="receipt-meta-row"><span>Valid Until: <strong>${pf.validUntil}</strong></span><span>By: ${pf.createdBy}</span></div>
                </div>
                <div class="receipt-divider"></div>
                <table class="receipt-table">
                    <thead><tr><th>Item</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Total</th></tr></thead>
                    <tbody>
                        ${(pf.items || []).map(li => `
                            <tr>
                                <td>
                                    <div class="receipt-item-desc">${li.itemName}</div>
                                    <div class="receipt-item-sub">${li.itemCode} [${(li.unit || 'pcs').toUpperCase()}] @ ${li.unitPrice.toLocaleString()}</div>
                                </td>
                                <td style="text-align:center;">${li.qty}</td>
                                <td style="text-align:right;"><strong>${li.lineTotal.toLocaleString()}</strong></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <div class="receipt-divider"></div>
                <div class="receipt-totals">
                    <div class="receipt-total-row grand">
                        <span>QUOTE TOTAL:</span>
                        <span>${curr} ${(Number(pf.total) || 0).toLocaleString()}</span>
                    </div>
                </div>
                <div class="receipt-double-divider"></div>
                <div class="receipt-footer">
                    <p>This is a quotation, NOT an official sales receipt.</p>
                    <p>Stock is NOT reserved until payment is completed.</p>
                    ${pf.notes ? `<p style="margin-top:4px;">Note: ${pf.notes}</p>` : ''}
                </div>
            </div>
        `;

        if (window.posTerminal) window.posTerminal.lastReceiptType = 'proforma';
        const modal = document.getElementById('receipt-modal');
        const container = document.getElementById('receipt-preview-content');
        if (modal && container) {
            container.innerHTML = html;
            modal.classList.add('active');
        }
        const printContainer = document.getElementById('receipt-print-wrapper');
        if (printContainer) {
            printContainer.innerHTML = html;
        }
    }

    // ================= Delivery Notes =================
    renderDeliveryNoteTable() {
        const tbody = document.getElementById('delivery-notes-body');
        if (!tbody) return;

        const notes = window.db.getDeliveryNotes();
        const dnCountEl = document.getElementById('delivery-note-count');
        if (dnCountEl) dnCountEl.textContent = notes.length;

        if (notes.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:2rem;">No delivery notes created yet.</td></tr>`;
            return;
        }

        tbody.innerHTML = notes.map(dn => {
            const itemsSummary = (dn.items || []).map(li =>
                `${li.itemName || li.name} ×${li.qty} ${li.unit || 'pcs'}`
            ).join(', ');
            return `
                <tr>
                    <td>
                        <span style="font-family:monospace;font-weight:700;color:#0d9488;">#${dn.id}</span>
                        <div style="font-size:0.72rem;color:#64748b;">${dn.date} ${dn.time || ''}</div>
                    </td>
                    <td><strong>${dn.customerName || 'Walk-in'}</strong></td>
                    <td><code>#${dn.saleReceiptId || '-'}</code></td>
                    <td style="font-size:0.8rem;max-width:250px;">${itemsSummary || '-'}</td>
                    <td>${dn.deliveryAddress || '-'}</td>
                    <td>
                        <button class="btn btn-outline btn-sm" onclick="proformaManager.printDeliveryNote('${dn.id}')">🖨️ Print</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    showDeliveryNoteModal(prefilledSaleId = '') {
        const modal = document.getElementById('delivery-note-modal');
        if (!modal) return;

        const saleSelect = document.getElementById('dn-sale-select');
        const sales = window.db.getSales().filter(s => s.status !== 'voided').slice(0, 30);
        saleSelect.innerHTML = '<option value="">-- Select Completed Sale Receipt --</option>' + sales.map(s =>
            `<option value="${s.id}" ${s.id === prefilledSaleId ? 'selected' : ''}>#${s.id} — ${s.customerName || 'Walk-in'} (${s.date})</option>`
        ).join('');

        document.getElementById('dn-customer').value = '';
        document.getElementById('dn-address').value = '';
        document.getElementById('dn-notes').value = '';

        const updateFromSale = () => {
            const saleId = saleSelect.value;
            if (!saleId) return;
            const sale = sales.find(s => s.id === saleId);
            if (sale) {
                document.getElementById('dn-customer').value = sale.customerName || '';
            }
        };
        saleSelect.onchange = updateFromSale;
        if (prefilledSaleId) updateFromSale();

        modal.classList.add('active');
    }

    saveDeliveryNote() {
        const saleId = document.getElementById('dn-sale-select').value;
        const customerName = document.getElementById('dn-customer').value.trim();
        const address = document.getElementById('dn-address').value.trim();
        const notes = document.getElementById('dn-notes').value.trim();

        if (!saleId) {
            window.showToast('Select a sale receipt for the delivery note.', 'warning');
            return;
        }

        const sale = window.db.getSales().find(s => s.id === saleId);
        if (!sale) {
            window.showToast('Sale receipt not found.', 'error');
            return;
        }

        const currentUser = window.auth.getCurrentUser();
        const dn = {
            saleReceiptId: saleId,
            customerName: customerName || sale.customerName || 'Walk-in',
            locationName: sale.locationName || window.db.getLocationName(window.db.getActiveLocationId()),
            items: sale.items || [],
            deliveryAddress: address,
            notes,
            createdBy: currentUser ? currentUser.name : 'Staff'
        };

        const saved = window.db.saveDeliveryNote(dn);
        window.showToast(`Delivery Note #${saved.id} created!`, 'success');

        document.getElementById('delivery-note-modal').classList.remove('active');
        this.renderDeliveryNoteTable();
        this.printDeliveryNote(saved.id);
    }

    printDeliveryNote(id) {
        const dn = window.db.getDeliveryNotes().find(n => n.id === id);
        if (!dn) return;

        const settings = window.db.getSettings();
        const html = `
            <div class="thermal-receipt">
                <div class="receipt-header">
                    <h2>${settings.shopName}</h2>
                    <p style="font-weight:800;">DELIVERY NOTE</p>
                    <p>📍 ${dn.locationName || settings.address}</p>
                    <p>📞 ${settings.phone}</p>
                </div>
                <div class="receipt-divider"></div>
                <div class="receipt-meta">
                    <div class="receipt-meta-row"><span>DN No: <strong>#${dn.id}</strong></span><span>Date: ${dn.date}</span></div>
                    <div class="receipt-meta-row"><span>Ref Receipt: <strong>#${dn.saleReceiptId || '-'}</strong></span></div>
                    <div class="receipt-meta-row"><span>Customer: <strong>${dn.customerName}</strong></span></div>
                    <div class="receipt-meta-row"><span>Deliver To: ${dn.deliveryAddress || 'Customer Pickup'}</span></div>
                </div>
                <div class="receipt-divider"></div>
                <table class="receipt-table">
                    <thead><tr><th>#</th><th>Item & Code</th><th style="text-align:right;">Qty / Unit</th></tr></thead>
                    <tbody>
                        ${(dn.items || []).map((li, idx) => `
                            <tr>
                                <td>${idx + 1}</td>
                                <td>
                                    <div class="receipt-item-desc">${li.itemName || li.name}</div>
                                    <div class="receipt-item-sub">${li.code || li.itemCode || ''}</div>
                                </td>
                                <td style="text-align:right;"><strong>${li.qty} ${(li.unit || 'pcs').toUpperCase()}</strong></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <div class="receipt-double-divider"></div>
                <div style="margin-top:12px;font-size:10px;">
                    <div style="margin-bottom:10px;">Dispatched By: ${dn.createdBy || '________________'}</div>
                    <div style="margin-bottom:10px;">Received In Good Order By: _____________________</div>
                    <div>Signature & Date: _____________________________</div>
                    ${dn.notes ? `<div style="margin-top:6px;">Notes: ${dn.notes}</div>` : ''}
                </div>
            </div>
        `;

        if (window.posTerminal) window.posTerminal.lastReceiptType = 'delivery';
        const modal = document.getElementById('receipt-modal');
        const container = document.getElementById('receipt-preview-content');
        if (modal && container) {
            container.innerHTML = html;
            modal.classList.add('active');
        }
        const printContainer = document.getElementById('receipt-print-wrapper');
        if (printContainer) {
            printContainer.innerHTML = html;
        }
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        const addPfBtn = document.getElementById('btn-create-proforma');
        if (addPfBtn) addPfBtn.addEventListener('click', () => this.showProformaModal());

        const addPfLineBtn = document.getElementById('btn-add-pf-line');
        if (addPfLineBtn) addPfLineBtn.addEventListener('click', () => this.addLineToProforma());

        const savePfBtn = document.getElementById('btn-save-proforma');
        if (savePfBtn) savePfBtn.addEventListener('click', () => this.saveProforma());

        const addDnBtn = document.getElementById('btn-create-delivery-note');
        if (addDnBtn) addDnBtn.addEventListener('click', () => this.showDeliveryNoteModal());

        const saveDnBtn = document.getElementById('btn-save-delivery-note');
        if (saveDnBtn) saveDnBtn.addEventListener('click', () => this.saveDeliveryNote());
    }
}

window.proformaManager = new ProformaManager();
