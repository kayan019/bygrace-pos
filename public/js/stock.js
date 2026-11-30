/**
 * Bygrace Electronics Shop - Stock Taking & Inventory Management
 * Restricted: Salespersons & Cashiers cannot access stock taking.
 * Carton/Packet/Piece breakdown, physical count reconciliation (mandatory reason on variance),
 * add/edit items with wattages, product images, special prices & packaging specs, low stock alerts.
 */

class StockManager {
    constructor() {
        this.selectedCategory = 'all';
        this.selectedLocation = 'all';
        this.searchQuery = '';
        this._eventsBound = false;
        this._pendingItemImage = '';
    }

    init() {
        if (!this.checkAccess()) return;
        this.renderLocationFilter();
        this.renderCategoryFilter();
        this.renderInventoryTable();
        this.renderAuditsTable();
        this.bindEvents();
    }

    renderLocationFilter() {
        const select = document.getElementById('stock-location-filter');
        if (!select) return;

        const locations = window.db.getLocations();
        select.innerHTML = '<option value="all">🏢 All Shops & Stores (Consolidated)</option>' + locations.map(l => `
            <option value="${l.id}" ${this.selectedLocation === l.id ? 'selected' : ''}>
                📍 ${l.name} (${l.type.toUpperCase()})
            </option>
        `).join('');

        select.onchange = (e) => {
            this.selectedLocation = e.target.value;
            this.renderInventoryTable();
        };
    }

    checkAccess() {
        const hasAccess = window.auth.can('stockTaking');
        const container = document.getElementById('stock-taking-content');
        const deniedBox = document.getElementById('stock-access-denied');

        if (!hasAccess) {
            if (container) container.style.display = 'none';
            if (deniedBox) deniedBox.style.display = 'flex';
            return false;
        } else {
            if (container) container.style.display = 'block';
            if (deniedBox) deniedBox.style.display = 'none';
            return true;
        }
    }

    renderCategoryFilter() {
        const select = document.getElementById('stock-category-filter');
        if (!select) return;

        const categories = [
            'All Categories',
            'Bulbs & Globes',
            'Radios',
            'BT Speakers',
            'Switches & Sockets',
            'Other Items'
        ];

        select.innerHTML = categories.map(cat => {
            const val = cat === 'All Categories' ? 'all' : cat;
            return `<option value="${val}" ${this.selectedCategory === val ? 'selected' : ''}>${cat}</option>`;
        }).join('');
    }

    renderInventoryTable() {
        const tbody = document.getElementById('inventory-table-body');
        if (!tbody) return;

        let items = window.db.getItems();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        if (this.selectedCategory !== 'all') {
            items = items.filter(i => i.category === this.selectedCategory);
        }

        if (this.searchQuery.trim()) {
            const q = this.searchQuery.trim().toLowerCase();
            items = items.filter(i =>
                i.code.toLowerCase().includes(q) ||
                i.name.toLowerCase().includes(q) ||
                (i.wattage && i.wattage.toLowerCase().includes(q))
            );
        }

        const totalItemsCount = items.length;
        const lowStockCount = items.filter(i => {
            const pcs = this.selectedLocation === 'all' ? (i.stockPieces || 0) : window.db.getItemStockAt(i.id, this.selectedLocation);
            return pcs <= (i.minStockAlert || 10);
        }).length;
        const totalValuation = items.reduce((sum, i) => {
            const pcs = this.selectedLocation === 'all' ? (i.stockPieces || 0) : window.db.getItemStockAt(i.id, this.selectedLocation);
            return sum + (pcs * (i.costPricePcs || i.wholesalePricePcs || 0));
        }, 0);

        const countEl = document.getElementById('stock-total-items');
        const lowEl = document.getElementById('stock-low-count');
        const valEl = document.getElementById('stock-total-valuation');

        if (countEl) countEl.textContent = totalItemsCount;
        if (lowEl) lowEl.textContent = lowStockCount;
        if (valEl) valEl.textContent = `${curr} ${totalValuation.toLocaleString()}`;

        if (items.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; padding: 2.5rem; color: #94a3b8;">
                        No electronic items found matching your filter.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = items.map(item => {
            const pieces = this.selectedLocation === 'all'
                ? (item.stockPieces || 0)
                : window.db.getItemStockAt(item.id, this.selectedLocation);
            const breakdown = window.db.breakdownStock(pieces, item.piecesPerCtn, item.piecesPerPkt);
            const isLow = pieces <= (item.minStockAlert || 10);
            const isOut = pieces <= 0;

            const locObj = this.selectedLocation !== 'all' ? window.db.getLocationById(this.selectedLocation) : null;
            const locName = this.selectedLocation === 'all' ? 'All Stores' : (locObj ? locObj.code : 'LOC');
            const locationBreakdown = this.selectedLocation === 'all' ? window.db.getLocations().map(loc => {
                const qty = window.db.getItemStockAt(item.id, loc.id);
                const pack = window.db.breakdownStock(qty, item.piecesPerCtn, item.piecesPerPkt);
                return `<div>${loc.name}: <strong>${pack.displayText}</strong> (${qty} pcs)</div>`;
            }).join('') : '';
            const specialPcs = item.specialPricePcs || Math.round((item.wholesalePricePcs || 0) * 0.95);

            return `
                <tr>
                    <td>
                        <span style="font-family: monospace; font-weight: 700; color: #2563eb; background: #eff6ff; padding: 2px 6px; border-radius: 4px;">
                            ${item.code}
                        </span>
                    </td>
                    <td>
                        <div style="display:flex;align-items:center;gap:0.5rem;">
                            ${item.imageUrl ? `<img src="${item.imageUrl}" alt="${item.name}" style="width:36px;height:36px;object-fit:cover;border-radius:6px;border:1px solid #e2e8f0;">` : ''}
                            <div>
                                <div style="font-weight: 700; color: #0f172a;">${item.name}</div>
                                <div style="font-size: 0.72rem; color: #64748b;">
                                    ${item.category} ${item.wattage && item.wattage !== '-' ? `| Spec: <strong>${item.wattage}</strong>` : ''}
                                </div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div style="font-size: 0.8rem; font-weight: 600;">📦 1 Ctn = ${item.piecesPerCtn} pcs</div>
                        ${item.piecesPerPkt > 1 ? `<div style="font-size: 0.72rem; color: #64748b;">✉️ 1 Pkt = ${item.piecesPerPkt} pcs</div>` : ''}
                    </td>
                    <td>
                        <div style="font-size: 0.95rem; font-weight: 800; color: ${isOut ? '#dc2626' : (isLow ? '#d97706' : '#059669')};">
                            ${breakdown.displayText}
                        </div>
                        <div style="font-size: 0.72rem; color: #64748b;">
                            [${locName}]: <strong>${pieces} pcs</strong> ${isLow ? '<span class="badge badge-warning" style="font-size:0.6rem;">Low</span>' : ''}
                        </div>
                        ${locationBreakdown ? `<div style="font-size:.68rem;color:#475569;margin-top:.25rem;line-height:1.35;">${locationBreakdown}</div>` : ''}
                    </td>
                    <td>
                        <div style="font-size: 0.76rem;">Ret: <strong>${curr} ${item.retailPricePcs}</strong></div>
                        <div style="font-size: 0.76rem; color: #0d9488;">Whl: <strong>${curr} ${item.wholesalePricePcs}</strong></div>
                        <div style="font-size: 0.72rem; color: #b45309;">Spl: ${curr} ${specialPcs}</div>
                    </td>
                    <td>
                        <div style="font-size: 0.78rem;">Ret: <strong>${curr} ${item.retailPriceCtn.toLocaleString()}</strong></div>
                        <div style="font-size: 0.78rem; color: #0d9488;">Whl: <strong>${curr} ${item.wholesalePriceCtn.toLocaleString()}</strong></div>
                    </td>
                    <td>
                        <span style="font-size: 0.8rem; font-weight: 600;">${curr} ${item.costPricePcs || 0}</span>
                    </td>
                    <td>
                        <div style="display: flex; gap: 0.35rem; flex-wrap:wrap;">
                            <button class="btn btn-outline btn-sm" onclick="stockManager.showStockReconcileModal('${item.id}')" title="Physical Count / Stock Taking">
                                📊 Count
                            </button>
                            <button class="btn btn-secondary btn-sm" onclick="stockManager.showRestockModal('${item.id}')" title="Add Received Shipment">
                                ➕ Restock
                            </button>
                            <button class="btn btn-outline btn-sm" onclick="stockManager.editItem('${item.id}')" title="Edit Item Details">
                                ✏️ Edit
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    renderAuditsTable() {
        const tbody = document.getElementById('stock-audits-table-body');
        if (!tbody) return;

        const audits = window.db.getStockAudits();
        if (audits.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 1.5rem; color: #94a3b8;">
                        No stock reconciliation audits recorded yet.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = audits.slice(0, 20).map(a => `
            <tr>
                <td><code>${a.date} ${a.time}</code></td>
                <td><strong>${a.itemName}</strong> (${a.itemCode})</td>
                <td>${a.systemStockPieces} pcs</td>
                <td><strong>${a.countedPieces} pcs</strong></td>
                <td>
                    <span class="badge ${a.variancePieces === 0 ? 'badge-success' : (a.variancePieces < 0 ? 'badge-danger' : 'badge-info')}">
                        ${a.variancePieces > 0 ? '+' : ''}${a.variancePieces} pcs
                    </span>
                </td>
                <td><small>${a.reason || 'Regular count'}</small></td>
                <td><small>${a.auditedBy}</small></td>
            </tr>
        `).join('');
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        const searchInput = document.getElementById('stock-search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value;
                this.renderInventoryTable();
            });
        }

        const catSelect = document.getElementById('stock-category-filter');
        if (catSelect) {
            catSelect.addEventListener('change', (e) => {
                this.selectedCategory = e.target.value;
                this.renderInventoryTable();
            });
        }

        const addItemBtn = document.getElementById('btn-add-item');
        if (addItemBtn) {
            addItemBtn.addEventListener('click', () => this.showItemModal());
        }

        const adjustStockBtn = document.getElementById('btn-stock-adjust-reason');
        if (adjustStockBtn) {
            adjustStockBtn.addEventListener('click', () => {
                if (window.damagedStockManager) window.damagedStockManager.showAdjustModal();
            });
        }

        const imgInput = document.getElementById('item-form-image-file');
        if (imgInput) {
            imgInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (ev) => {
                    // Downscale to compact thumbnail for LocalStorage safety
                    const img = new Image();
                    img.onload = () => {
                        const canvas = document.createElement('canvas');
                        const maxDim = 180;
                        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
                        canvas.width = Math.round(img.width * scale);
                        canvas.height = Math.round(img.height * scale);
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        this._pendingItemImage = canvas.toDataURL('image/jpeg', 0.72);
                        const preview = document.getElementById('item-form-image-preview');
                        if (preview) {
                            preview.src = this._pendingItemImage;
                            preview.style.display = 'block';
                        }
                    };
                    img.src = ev.target.result;
                };
                reader.readAsDataURL(file);
            });
        }

        const itemForm = document.getElementById('item-form');
        if (itemForm) {
            itemForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveItemFromForm();
            });
        }

        const reconcileForm = document.getElementById('reconcile-form');
        if (reconcileForm) {
            reconcileForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveReconciliationFromForm();
            });
        }

        const restockForm = document.getElementById('restock-form');
        if (restockForm) {
            restockForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveRestockFromForm();
            });
        }
    }

    // ================= Item Form Modal =================
    showItemModal(item = null) {
        const modal = document.getElementById('item-modal');
        const form = document.getElementById('item-form');
        const title = document.getElementById('item-modal-title');
        if (!modal || !form) return;

        form.reset();
        this._pendingItemImage = item ? (item.imageUrl || '') : '';
        const preview = document.getElementById('item-form-image-preview');
        if (preview) {
            if (this._pendingItemImage) {
                preview.src = this._pendingItemImage;
                preview.style.display = 'block';
            } else {
                preview.style.display = 'none';
            }
        }

        const locSelect = document.getElementById('item-form-location');
        if (locSelect) {
            const locations = window.db.getLocations().filter(l => l.active !== false);
            const activeLocId = window.db.getActiveLocationId();
            locSelect.innerHTML = locations.map(l => `
                <option value="${l.id}" ${l.id === activeLocId ? 'selected' : ''}>${l.name} (${l.code})</option>
            `).join('');
        }

        if (item) {
            title.textContent = 'Edit Electronic Item';
            document.getElementById('item-form-id').value = item.id;
            document.getElementById('item-form-code').value = item.code;
            document.getElementById('item-form-name').value = item.name;
            document.getElementById('item-form-category').value = item.category;
            document.getElementById('item-form-wattage').value = item.wattage || '';
            document.getElementById('item-form-ctn-size').value = item.piecesPerCtn || 100;
            document.getElementById('item-form-pkt-size').value = item.piecesPerPkt || 10;
            document.getElementById('item-form-cost').value = item.costPricePcs || 0;
            document.getElementById('item-form-ret-pcs').value = item.retailPricePcs || 0;
            document.getElementById('item-form-whl-pcs').value = item.wholesalePricePcs || 0;
            const splInput = document.getElementById('item-form-spl-pcs');
            if (splInput) splInput.value = item.specialPricePcs || Math.round((item.wholesalePricePcs || 0) * 0.95);
            document.getElementById('item-form-ret-ctn').value = item.retailPriceCtn || 0;
            document.getElementById('item-form-whl-ctn').value = item.wholesalePriceCtn || 0;
            document.getElementById('item-form-stock').value = item.stockPieces || 0;
            document.getElementById('item-form-alert').value = item.minStockAlert || 10;
        } else {
            title.textContent = 'Add New Electronic Item';
            document.getElementById('item-form-id').value = '';
            document.getElementById('item-form-ctn-size').value = 100;
            document.getElementById('item-form-pkt-size').value = 10;
            document.getElementById('item-form-alert').value = 20;
        }

        const retPcsInput = document.getElementById('item-form-ret-pcs');
        const whlPcsInput = document.getElementById('item-form-whl-pcs');
        const ctnSizeInput = document.getElementById('item-form-ctn-size');

        const autoCalcCtn = () => {
            const ctnSize = Number(ctnSizeInput.value) || 1;
            const retPcs = Number(retPcsInput.value) || 0;
            const whlPcs = Number(whlPcsInput.value) || 0;
            if (!document.getElementById('item-form-ret-ctn').value || document.getElementById('item-form-ret-ctn').value == 0) {
                document.getElementById('item-form-ret-ctn').value = Math.round(retPcs * ctnSize * 0.95);
            }
            if (!document.getElementById('item-form-whl-ctn').value || document.getElementById('item-form-whl-ctn').value == 0) {
                document.getElementById('item-form-whl-ctn').value = Math.round(whlPcs * ctnSize * 0.92);
            }
            const splInput = document.getElementById('item-form-spl-pcs');
            if (splInput && (!splInput.value || splInput.value == 0)) {
                splInput.value = Math.round(whlPcs * 0.95);
            }
        };

        retPcsInput.onchange = autoCalcCtn;
        whlPcsInput.onchange = autoCalcCtn;

        modal.classList.add('active');
    }

    saveItemFromForm() {
        const id = document.getElementById('item-form-id').value;
        const existingItem = id ? window.db.getItemById(id) : null;
        const code = document.getElementById('item-form-code').value.trim().toUpperCase();
        const name = document.getElementById('item-form-name').value.trim();
        const category = document.getElementById('item-form-category').value;
        const wattage = document.getElementById('item-form-wattage').value.trim() || '-';
        const piecesPerCtn = Number(document.getElementById('item-form-ctn-size').value) || 1;
        const piecesPerPkt = Number(document.getElementById('item-form-pkt-size').value) || 1;
        const costPricePcs = Number(document.getElementById('item-form-cost').value) || 0;
        const retailPricePcs = Number(document.getElementById('item-form-ret-pcs').value) || 0;
        const wholesalePricePcs = Number(document.getElementById('item-form-whl-pcs').value) || 0;
        const splEl = document.getElementById('item-form-spl-pcs');
        const specialPricePcs = splEl && Number(splEl.value) > 0 ? Number(splEl.value) : Math.round(wholesalePricePcs * 0.95);
        const retailPriceCtn = Number(document.getElementById('item-form-ret-ctn').value) || (retailPricePcs * piecesPerCtn);
        const wholesalePriceCtn = Number(document.getElementById('item-form-whl-ctn').value) || (wholesalePricePcs * piecesPerCtn);
        const stockPieces = Number(document.getElementById('item-form-stock').value) || 0;
        const minStockAlert = Number(document.getElementById('item-form-alert').value) || 10;
        const locEl = document.getElementById('item-form-location');
        const targetLocId = locEl ? locEl.value : window.db.getActiveLocationId();

        if (!code || !name) {
            window.showToast('Please provide Item Code and Name.', 'warning');
            return;
        }

        const duplicate = window.db.getItems().find(i => i.code.toLowerCase() === code.toLowerCase() && i.id !== id);
        if (duplicate) {
            window.showToast(`An item with code "${code}" already exists!`, 'error');
            return;
        }

        const stocks = existingItem && existingItem.stocks
            ? { ...existingItem.stocks }
            : { [targetLocId]: stockPieces };

        const computedTotal = existingItem && existingItem.stocks
            ? Object.values(stocks).reduce((s, v) => s + (Number(v) || 0), 0)
            : stockPieces;

        const itemObj = {
            id: id || ('item-' + Date.now()),
            code,
            name,
            category,
            wattage,
            imageUrl: this._pendingItemImage || (existingItem ? existingItem.imageUrl || '' : ''),
            piecesPerCtn,
            piecesPerPkt,
            costPricePcs,
            retailPricePcs,
            wholesalePricePcs,
            specialPricePcs,
            retailPricePkt: Math.round(retailPricePcs * piecesPerPkt),
            wholesalePricePkt: Math.round(wholesalePricePcs * piecesPerPkt),
            specialPricePkt: Math.round(specialPricePcs * piecesPerPkt),
            retailPriceCtn,
            wholesalePriceCtn,
            specialPriceCtn: Math.round(wholesalePriceCtn * 0.95),
            stocks,
            stockPieces: computedTotal,
            minStockAlert
        };

        window.db.saveItem(itemObj);
        window.showToast(`Item "${code} - ${name}" saved successfully!`, 'success');

        this.closeItemModal();
        this.renderInventoryTable();
        if (window.posTerminal) window.posTerminal.renderCatalog();
    }

    editItem(id) {
        const item = window.db.getItemById(id);
        if (item) this.showItemModal(item);
    }

    closeItemModal() {
        const modal = document.getElementById('item-modal');
        if (modal) modal.classList.remove('active');
    }

    // ================= Stock Reconciliation / Count Modal =================
    showStockReconcileModal(itemId) {
        const item = window.db.getItemById(itemId);
        if (!item) return;

        const modal = document.getElementById('reconcile-modal');
        if (!modal) return;

        const locSelect = document.getElementById('recon-location-select');
        if (locSelect) {
            const locations = window.db.getLocations().filter(l => l.active !== false);
            const suggested = this.selectedLocation !== 'all' ? this.selectedLocation : (locSelect.value || window.db.getActiveLocationId());
            locSelect.innerHTML = locations.map(l => `<option value="${l.id}" ${l.id === suggested ? 'selected' : ''}>${l.name}</option>`).join('');
            locSelect.onchange = () => this.showStockReconcileModal(itemId);
        }
        const locId = locSelect ? locSelect.value : (this.selectedLocation !== 'all' ? this.selectedLocation : window.db.getActiveLocationId());
        const loc = window.db.getLocationById(locId);

        document.getElementById('recon-item-id').value = item.id;
        document.getElementById('recon-item-title').textContent = `${item.name} (${item.code})`;

        const locStock = window.db.getItemStockAt(item.id, locId);
        document.getElementById('recon-system-pieces').textContent = `${locStock} pcs at ${loc ? loc.name : 'Store'}`;

        const breakdown = window.db.breakdownStock(locStock, item.piecesPerCtn, item.piecesPerPkt);
        document.getElementById('recon-system-breakdown').textContent = breakdown.displayText;
        document.getElementById('recon-ctn-size').textContent = item.piecesPerCtn;
        document.getElementById('recon-pkt-size').textContent = item.piecesPerPkt;

        document.getElementById('recon-counted-ctns').value = breakdown.cartons;
        document.getElementById('recon-counted-pkts').value = breakdown.packets;
        document.getElementById('recon-counted-pcs').value = breakdown.pieces;
        document.getElementById('recon-notes').value = '';

        this.calculateReconciliationVariance();

        const updateVariance = () => this.calculateReconciliationVariance();
        document.getElementById('recon-counted-ctns').oninput = updateVariance;
        document.getElementById('recon-counted-pkts').oninput = updateVariance;
        document.getElementById('recon-counted-pcs').oninput = updateVariance;

        modal.classList.add('active');
    }

    calculateReconciliationVariance() {
        const itemId = document.getElementById('recon-item-id').value;
        const item = window.db.getItemById(itemId);
        if (!item) return;

        const locSelect = document.getElementById('recon-location-select');
        const locId = locSelect ? locSelect.value : (this.selectedLocation !== 'all' ? this.selectedLocation : window.db.getActiveLocationId());
        const systemPieces = window.db.getItemStockAt(item.id, locId);

        const ctns = Number(document.getElementById('recon-counted-ctns').value) || 0;
        const pkts = Number(document.getElementById('recon-counted-pkts').value) || 0;
        const pcs = Number(document.getElementById('recon-counted-pcs').value) || 0;

        const totalCounted = (ctns * item.piecesPerCtn) + (pkts * item.piecesPerPkt) + pcs;
        const variance = totalCounted - systemPieces;

        const countEl = document.getElementById('recon-total-counted');
        const varEl = document.getElementById('recon-variance-result');

        if (countEl) countEl.textContent = `${totalCounted} pcs`;
        if (varEl) {
            if (variance === 0) {
                varEl.textContent = 'Exact Match (0 variance)';
                varEl.style.color = '#059669';
            } else if (variance > 0) {
                varEl.textContent = `Surplus of +${variance} pcs (Reason Required)`;
                varEl.style.color = '#2563eb';
            } else {
                varEl.textContent = `Shortage of ${variance} pcs (Reason Required)`;
                varEl.style.color = '#ef4444';
            }
        }
    }

    saveReconciliationFromForm() {
        const itemId = document.getElementById('recon-item-id').value;
        const item = window.db.getItemById(itemId);
        if (!item) return;

        const locSelect = document.getElementById('recon-location-select');
        const locId = locSelect ? locSelect.value : (this.selectedLocation !== 'all' ? this.selectedLocation : window.db.getActiveLocationId());
        const loc = window.db.getLocationById(locId);
        const systemPieces = window.db.getItemStockAt(item.id, locId);

        const ctns = Number(document.getElementById('recon-counted-ctns').value) || 0;
        const pkts = Number(document.getElementById('recon-counted-pkts').value) || 0;
        const pcs = Number(document.getElementById('recon-counted-pcs').value) || 0;
        const notes = document.getElementById('recon-notes').value.trim();

        const totalCounted = (ctns * item.piecesPerCtn) + (pkts * item.piecesPerPkt) + pcs;
        const variance = totalCounted - systemPieces;

        // Enforce mandatory reason whenever stock increases or decreases
        if (variance !== 0 && !notes) {
            window.showToast('Mandatory: You must enter a clear reason whenever physical stock differs from system stock!', 'error');
            document.getElementById('recon-notes').focus();
            return;
        }

        const currentUser = window.auth.getCurrentUser();
        const now = new Date();

        const request = window.db.createApprovalRequest({
            type: 'stock_count',
            locationId: locId,
            locationName: loc ? loc.name : 'Store',
            date: now.toISOString().split('T')[0],
            time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            itemId: item.id,
            itemCode: item.code,
            itemName: item.name,
            systemStockPieces: systemPieces,
            countedPieces: totalCounted,
            variancePieces: variance,
            countBreakdown: `${ctns} Ctn + ${pkts} Pkt + ${pcs} pcs`,
            reason: `[${loc ? loc.name : 'Store'}] ${notes || 'Exact Physical Count Match'}`
        });
        const isReviewer = currentUser && ['admin', 'manager'].includes(currentUser.role);
        if (isReviewer) window.db.resolveApprovalRequest(request.id, 'approved', 'Submitted and approved by authorized reviewer.');
        window.showToast(isReviewer
            ? `Stock count approved for "${item.name}" at ${loc ? loc.name : 'location'}: ${totalCounted} pcs.`
            : `Stock count request submitted for ${loc ? loc.name : 'location'}. Inventory will update after manager/admin approval.`, 'success');

        this.closeReconcileModal();
        this.renderInventoryTable();
        this.renderAuditsTable();
        if (window.requestsManager) window.requestsManager.render();

        if (window.posTerminal) window.posTerminal.renderCatalog();
    }

    closeReconcileModal() {
        const modal = document.getElementById('reconcile-modal');
        if (modal) modal.classList.remove('active');
    }

    // ================= Restock Shipment Modal =================
    showRestockModal(itemId) {
        const item = window.db.getItemById(itemId);
        if (!item) return;

        const modal = document.getElementById('restock-modal');
        if (!modal) return;

        const locSelect = document.getElementById('restock-destination-location');
        if (locSelect) {
            const locations = window.db.getLocations();
            const activeLocId = window.db.getActiveLocationId();
            locSelect.innerHTML = locations.map(l => `
                <option value="${l.id}" ${l.id === activeLocId ? 'selected' : ''}>${l.name} (${l.code})</option>
            `).join('');
        }

        document.getElementById('restock-item-id').value = item.id;
        document.getElementById('restock-item-name').textContent = item.name;
        document.getElementById('restock-item-code').textContent = item.code;
        const ctnSizeEl = document.getElementById('restock-ctn-size');
        if (ctnSizeEl) ctnSizeEl.textContent = item.piecesPerCtn;
        document.getElementById('restock-qty').value = 1;
        document.getElementById('restock-supplier').value = '';
        document.getElementById('restock-notes').value = '';

        modal.classList.add('active');
    }

    saveRestockFromForm() {
        const itemId = document.getElementById('restock-item-id').value;
        const item = window.db.getItemById(itemId);
        if (!item) return;

        const locSelect = document.getElementById('restock-destination-location');
        const targetLocationId = locSelect ? locSelect.value : window.db.getActiveLocationId();
        const targetLoc = window.db.getLocationById(targetLocationId);

        const unit = document.getElementById('restock-unit').value;
        const qty = Number(document.getElementById('restock-qty').value) || 0;
        const supplier = document.getElementById('restock-supplier').value.trim();
        const notes = document.getElementById('restock-notes').value.trim();

        if (qty <= 0) {
            window.showToast('Please enter a valid quantity received.', 'warning');
            return;
        }

        const piecesToAdd = window.db.unitToPieces(item, unit, qty);
        window.db.updateItemStockAt(item.id, targetLocationId, piecesToAdd);

        const currentUser = window.auth.getCurrentUser();
        const now = new Date();

        window.db.addStockAudit({
            locationId: targetLocationId,
            date: now.toISOString().split('T')[0],
            time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            itemId: item.id,
            itemCode: item.code,
            itemName: item.name,
            systemStockPieces: window.db.getItemStockAt(item.id, targetLocationId) - piecesToAdd,
            countedPieces: window.db.getItemStockAt(item.id, targetLocationId),
            variancePieces: piecesToAdd,
            reason: `Restocked ${qty} ${unit.toUpperCase()} into ${targetLoc ? targetLoc.name : 'Store'}${supplier ? ` from ${supplier}` : ''}${notes ? ` — ${notes}` : ''}`,
            auditedBy: currentUser ? currentUser.name : 'Supervisor'
        });

        window.showToast(`Restocked ${qty} ${unit.toUpperCase()} (${piecesToAdd} pcs) into ${targetLoc ? targetLoc.name : 'location'}!`, 'success');

        this.closeRestockModal();
        this.renderInventoryTable();
        this.renderAuditsTable();

        if (window.posTerminal) window.posTerminal.renderCatalog();
    }

    closeRestockModal() {
        const modal = document.getElementById('restock-modal');
        if (modal) modal.classList.remove('active');
    }
}

window.stockManager = new StockManager();
