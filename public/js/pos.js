/**
 * Bygrace Electronics Shop - Sales POS Terminal Module
 * Manual product code/SKU & name search (no barcode scanner),
 * multi-unit (Ctn, Pkt, Pcs) selling, Retail/Wholesale/Special pricing,
 * % and KES discounts, credit limit enforcement, offline mode & sync queue,
 * WhatsApp receipt sharing, auto return to clean POS after printing receipt.
 */

class POSTerminal {
    constructor() {
        this.cart = [];
        this.resumedPendingOrderId = null;
        this.selectedCategory = 'all';
        this.pricingTier = 'retail'; // 'retail' | 'wholesale' | 'special'
        this.selectedCustomerId = null;
        this.searchQuery = '';
        this.currentReceiptSale = null;
        this.lastReceiptType = 'other'; // 'sale' | 'credit' | 'transfer' | 'return' | 'proforma' | 'delivery' | 'other'
        this.isProcessingSale = false;
        this._eventsBound = false;
        this._printedReturnHandled = false;
    }

    init() {
        this.renderCategoryChips();
        this.renderCatalog();
        this.renderCustomerDropdown();
        this.renderCart();
        this.updateOfflineSyncPill();
        this.bindEvents();
    }

    getCategoryIcon(cat) {
        const map = {
            'Bulbs & Globes': '💡',
            'Radios': '📻',
            'BT Speakers': '🔊',
            'Switches & Sockets': '🔌',
            'Other Items': '⚡'
        };
        return map[cat] || '📦';
    }

    renderCategoryChips() {
        const container = document.getElementById('pos-category-chips');
        if (!container) return;

        const categories = [
            'All Items',
            'Bulbs & Globes',
            'Radios',
            'BT Speakers',
            'Switches & Sockets',
            'Other Items'
        ];

        container.innerHTML = categories.map(cat => {
            const key = cat === 'All Items' ? 'all' : cat;
            const active = this.selectedCategory === key ? 'active' : '';
            return `<button class="chip-filter ${active}" data-cat="${key}">${cat}</button>`;
        }).join('');

        container.querySelectorAll('.chip-filter').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.selectedCategory = e.target.getAttribute('data-cat');
                this.renderCategoryChips();
                this.renderCatalog();
            });
        });
    }

    renderCatalog() {
        const container = document.getElementById('pos-items-grid');
        if (!container) return;

        let items = window.db.getItems();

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

        if (items.length === 0) {
            container.innerHTML = `
                <div style="grid-column: 1/-1; text-align: center; padding: 3rem 1rem; color: #94a3b8;">
                    <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🔍</div>
                    <p style="font-weight: 600;">No electronic items found matching "${this.searchQuery}"</p>
                    <small>Search by product code (e.g. <code>BLB-09W</code>, <code>RAD</code>, <code>13A</code>) or item name.</small>
                </div>
            `;
            return;
        }

        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';
        const activeLocId = window.db.getActiveLocationId();
        const activeLoc = window.db.getActiveLocation();

        container.innerHTML = items.map(item => {
            const stockPiecesAtLoc = window.db.getItemStockAt(item.id, activeLocId);
            const stockBreakdown = window.db.breakdownStock(stockPiecesAtLoc, item.piecesPerCtn, item.piecesPerPkt);
            const isLowStock = stockPiecesAtLoc <= (item.minStockAlert || 10);
            const isOutOfStock = stockPiecesAtLoc <= 0;

            const unitPcsPrice = window.db.getPrice(item, 'pcs', this.pricingTier);
            const unitCtnPrice = window.db.getPrice(item, 'ctn', this.pricingTier);

            const thumbHtml = item.imageUrl
                ? `<img src="${item.imageUrl}" alt="${item.name}" style="width:100%;height:70px;object-fit:cover;border-radius:6px;margin-bottom:0.4rem;">`
                : `<div style="font-size:1.3rem;line-height:1;margin-bottom:0.25rem;">${this.getCategoryIcon(item.category)}</div>`;

            return `
                <div class="item-card ${isOutOfStock ? 'out-of-stock' : ''}" onclick="posTerminal.addItemToCart('${item.id}')">
                    <div class="item-card-header">
                        <span class="item-card-code">${item.code}</span>
                        <span class="item-card-category">${item.wattage && item.wattage !== '-' ? item.wattage : item.category}</span>
                    </div>

                    ${thumbHtml}
                    <div class="item-card-title">${item.name}</div>

                    <div class="item-card-specs">
                        <span>📦 1 Ctn = <strong>${item.piecesPerCtn} pcs</strong></span>
                        ${item.piecesPerPkt > 1 ? `<span>✉️ 1 Pkt = <strong>${item.piecesPerPkt} pcs</strong></span>` : ''}
                    </div>

                    <div class="item-card-prices">
                        <div class="price-line ${this.pricingTier === 'retail' ? 'retail' : 'wholesale'}">
                            <span>Pcs (${this.pricingTier.toUpperCase()}):</span>
                            <strong>${curr} ${unitPcsPrice.toLocaleString()}</strong>
                        </div>
                        <div class="price-line wholesale">
                            <span>Ctn (${this.pricingTier.toUpperCase()}):</span>
                            <strong>${curr} ${unitCtnPrice.toLocaleString()}</strong>
                        </div>
                    </div>

                    <div class="item-card-stock" style="color: ${isOutOfStock ? '#ef4444' : (isLowStock ? '#d97706' : '#059669')}">
                        <span>${activeLoc ? activeLoc.code : 'LOC'}: ${stockBreakdown.displayText}</span>
                        ${isLowStock ? '<span class="badge badge-warning" style="font-size:0.6rem;">Low</span>' : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    renderCustomerDropdown() {
        const select = document.getElementById('pos-customer-select');
        if (!select) return;

        const customers = window.db.getCustomers();
        select.innerHTML = `
            <option value="walk-in" ${!this.selectedCustomerId ? 'selected' : ''}>👤 Walk-in Cash Customer</option>
            <optgroup label="Credit / Wholesale Customers">
                ${customers.map(c => `
                    <option value="${c.id}" ${this.selectedCustomerId === c.id ? 'selected' : ''}>
                        ${c.name} (Bal: KES ${(c.currentBalance || 0).toLocaleString()} / Limit: ${(c.creditLimit || 0).toLocaleString()})
                    </option>
                `).join('')}
            </optgroup>
        `;
    }

    addItemToCart(itemId, defaultUnit = 'pcs') {
        const item = window.db.getItemById(itemId);
        if (!item) return;

        const activeLocId = window.db.getActiveLocationId();
        const stockAtLoc = window.db.getItemStockAt(item.id, activeLocId);
        const activeLoc = window.db.getActiveLocation();

        // Sum pieces of this item already reserved in cart to prevent selling same stock twice
        const alreadyInCartPieces = this.cart
            .filter(ci => ci.itemId === itemId)
            .reduce((s, ci) => s + window.db.unitToPieces(item, ci.unit, ci.qty), 0);

        const neededForOne = window.db.unitToPieces(item, defaultUnit, 1);

        if (stockAtLoc <= 0 || (alreadyInCartPieces + neededForOne) > stockAtLoc) {
            window.showToast(`"${item.name}" has only ${stockAtLoc} pcs at ${activeLoc ? activeLoc.name : 'this location'}!`, 'error');
            return;
        }

        const existingIndex = this.cart.findIndex(ci => ci.itemId === itemId && ci.unit === defaultUnit);
        if (existingIndex >= 0) {
            this.updateCartQty(existingIndex, this.cart[existingIndex].qty + 1);
        } else {
            const unitPrice = window.db.getPrice(item, defaultUnit, this.pricingTier);
            this.cart.push({
                itemId: item.id,
                code: item.code,
                name: item.name,
                piecesPerCtn: item.piecesPerCtn,
                piecesPerPkt: item.piecesPerPkt,
                unit: defaultUnit,
                qty: 1,
                unitPrice: unitPrice,
                total: unitPrice
            });
            window.showToast(`Added ${item.code} (${defaultUnit.toUpperCase()}) to cart`, 'info');
        }

        this.renderCart();
    }

    updateCartUnit(index, newUnit) {
        const cartItem = this.cart[index];
        if (!cartItem) return;

        const item = window.db.getItemById(cartItem.itemId);
        if (!item) return;

        const activeLocId = window.db.getActiveLocationId();
        const availableStock = window.db.getItemStockAt(item.id, activeLocId);
        const otherLinesPieces = this.cart
            .filter((ci, i) => i !== index && ci.itemId === item.id)
            .reduce((s, ci) => s + window.db.unitToPieces(item, ci.unit, ci.qty), 0);

        const needed = window.db.unitToPieces(item, newUnit, cartItem.qty);
        if (otherLinesPieces + needed > availableStock) {
            window.showToast(`Not enough stock for ${cartItem.qty} ${newUnit}(s). Only ${availableStock} pieces available here!`, 'warning');
            return;
        }

        cartItem.unit = newUnit;
        cartItem.unitPrice = window.db.getPrice(item, newUnit, this.pricingTier);
        cartItem.total = cartItem.unitPrice * cartItem.qty;

        this.renderCart();
    }

    updateCartQty(index, newQty) {
        const cartItem = this.cart[index];
        if (!cartItem) return;

        const q = Math.max(1, Number(newQty) || 1);
        const item = window.db.getItemById(cartItem.itemId);
        if (!item) return;

        const activeLocId = window.db.getActiveLocationId();
        const availableStock = window.db.getItemStockAt(item.id, activeLocId);
        const otherLinesPieces = this.cart
            .filter((ci, i) => i !== index && ci.itemId === item.id)
            .reduce((s, ci) => s + window.db.unitToPieces(item, ci.unit, ci.qty), 0);

        const totalPiecesNeeded = window.db.unitToPieces(item, cartItem.unit, q);
        if ((otherLinesPieces + totalPiecesNeeded) > availableStock) {
            window.showToast(`Cannot set ${q} ${cartItem.unit}(s). Only ${availableStock} pieces available at current location!`, 'warning');
            return;
        }

        cartItem.qty = q;
        cartItem.total = cartItem.unitPrice * q;
        this.renderCart();
    }

    updateCartCustomPrice(index, newPrice) {
        const cartItem = this.cart[index];
        if (!cartItem) return;
        const canEdit = window.auth.can('canEditPrices') || this.pricingTier === 'special';
        if (!canEdit) {
            window.showToast('Custom price overrides require Supervisor/Manager permission or Special Price mode.', 'warning');
            this.renderCart();
            return;
        }
        const price = Math.max(0, Number(newPrice) || 0);
        cartItem.unitPrice = price;
        cartItem.total = price * cartItem.qty;
        cartItem.isCustomPrice = true;
        this.renderCart();
    }

    removeFromCart(index) {
        this.cart.splice(index, 1);
        if (!this.cart.length) this.resumedPendingOrderId = null;
        this.renderCart();
    }

    resetSaleScreen() {
        this.cart = [];
        this.resumedPendingOrderId = null;
        this.selectedCustomerId = null;
        this.pricingTier = 'retail';

        const custSelect = document.getElementById('pos-customer-select');
        if (custSelect) custSelect.value = 'walk-in';

        const discountInput = document.getElementById('pos-discount-input');
        if (discountInput) discountInput.value = 0;

        const discountTypeEl = document.getElementById('pos-discount-type');
        if (discountTypeEl) discountTypeEl.value = 'fixed';

        document.querySelectorAll('.pricing-tier-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-tier') === 'retail');
        });

        this.renderCustomerDropdown();
        this.renderCatalog();
        this.renderCart();
    }

    clearCart() {
        if (this.cart.length === 0) return;
        if (confirm('Are you sure you want to clear the current sales cart?')) {
            this.resetSaleScreen();
        }
    }

    savePendingOrder() {
        if (!this.cart.length) { window.showToast('Add items to the cart before saving a pending order.', 'warning'); return; }
        const totals = this.calculateTotals();
        const customer = this.selectedCustomerId ? window.db.getCustomerById(this.selectedCustomerId) : null;
        const user = window.auth.getCurrentUser();
        const order = window.db.savePendingOrder({
            id: this.resumedPendingOrderId || undefined,
            locationId: window.db.getActiveLocationId(),
            locationName: window.db.getLocationName(window.db.getActiveLocationId()),
            customerId: this.selectedCustomerId,
            customerName: customer ? customer.name : 'Walk-in Customer',
            pricingTier: this.pricingTier,
            items: this.cart.map(item => ({ ...item })),
            subtotal: totals.subtotal,
            discountType: totals.discountType,
            discountInputValue: totals.discountInputValue,
            discount: totals.discount,
            grandTotal: totals.grandTotal,
            createdById: user ? user.id : null,
            createdByName: user ? user.name : 'Staff'
        });
        this.resumedPendingOrderId = null;
        this.resetSaleScreen();
        this.renderPendingOrderCount();
        window.showToast(`Order ${order.id} saved as pending. Stock was not reserved.`, 'success');
    }

    renderPendingOrderCount() {
        const el = document.getElementById('pos-pending-count');
        if (el) el.textContent = window.db.getPendingOrders().length;
    }

    showPendingOrders() {
        const body = document.getElementById('pending-orders-body');
        if (!body) return;
        const orders = window.db.getPendingOrders();
        if (!orders.length) {
            body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:2rem;">No pending orders. Save the current cart to serve the next customer.</td></tr>';
        } else {
            body.innerHTML = orders.map(order => `<tr>
                <td><strong>${order.id}</strong><div><small>${new Date(order.createdAt).toLocaleString()} · ${order.createdByName || 'Staff'}</small></div></td>
                <td>${order.customerName || 'Walk-in Customer'}</td><td>${order.locationName || window.db.getLocationName(order.locationId)}</td>
                <td>${(order.items || []).length} line(s)</td><td>KES ${(Number(order.grandTotal) || 0).toLocaleString()}</td>
                <td><button class="btn btn-primary btn-sm" onclick="posTerminal.resumePendingOrder('${order.id}')">Resume</button> <button class="btn btn-outline btn-sm" onclick="posTerminal.deletePendingOrder('${order.id}')">Delete</button></td>
            </tr>`).join('');
        }
        document.getElementById('pending-orders-modal').classList.add('active');
    }

    resumePendingOrder(id) {
        if (this.cart.length && !confirm('Replace the current cart with this pending order? Save the current cart first if you need it.')) return;
        const order = window.db.getPendingOrders().find(row => row.id === id);
        if (!order) return;
        if (window.db.getLocationById(order.locationId)) {
            window.db.setActiveLocationId(order.locationId);
            if (window.transferManager) window.transferManager.renderLocationSelects();
        }
        this.cart = (order.items || []).map(item => ({ ...item }));
        this.resumedPendingOrderId = order.id;
        this.selectedCustomerId = order.customerId || null;
        this.pricingTier = order.pricingTier || 'retail';
        const discountInput = document.getElementById('pos-discount-input');
        const discountType = document.getElementById('pos-discount-type');
        if (discountInput) discountInput.value = order.discountInputValue || 0;
        if (discountType) discountType.value = order.discountType || 'fixed';
        document.querySelectorAll('.pricing-tier-btn').forEach(btn => btn.classList.toggle('active', btn.getAttribute('data-tier') === this.pricingTier));
        this.renderCustomerDropdown();
        this.renderCatalog();
        this.renderCart();
        document.getElementById('pending-orders-modal').classList.remove('active');
        this.renderPendingOrderCount();
        window.showToast(`Resumed pending order ${id}. Review the cart and complete checkout when ready.`, 'success');
    }

    deletePendingOrder(id) {
        if (!confirm(`Delete pending order ${id}?`)) return;
        window.db.removePendingOrder(id);
        if (this.resumedPendingOrderId === id) this.resumedPendingOrderId = null;
        this.showPendingOrders();
        this.renderPendingOrderCount();
    }

    setPricingTier(tier) {
        this.pricingTier = tier;

        document.querySelectorAll('.pricing-tier-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-tier') === tier);
        });

        this.cart.forEach(ci => {
            const item = window.db.getItemById(ci.itemId);
            if (item && !ci.isCustomPrice) {
                ci.unitPrice = window.db.getPrice(item, ci.unit, this.pricingTier);
                ci.total = ci.unitPrice * ci.qty;
            }
        });

        this.renderCatalog();
        this.renderCart();
        window.showToast(`Switched to ${tier.toUpperCase()} Pricing`, 'info');
    }

    calculateTotals() {
        const subtotal = this.cart.reduce((sum, item) => sum + item.total, 0);
        const discountInput = document.getElementById('pos-discount-input');
        const discountTypeEl = document.getElementById('pos-discount-type');
        const discountType = discountTypeEl ? discountTypeEl.value : 'fixed';
        const rawVal = discountInput ? Math.max(0, Number(discountInput.value) || 0) : 0;

        let discount = 0;
        if (discountType === 'percent') {
            const pct = Math.min(100, rawVal);
            discount = Math.round((subtotal * pct) / 100);
        } else {
            discount = Math.min(subtotal, rawVal);
        }

        const grandTotal = Math.max(0, subtotal - discount);
        return { subtotal, discount, discountType, discountInputValue: rawVal, grandTotal };
    }

    renderCart() {
        const listContainer = document.getElementById('cart-items-list');
        const subtotalEl = document.getElementById('cart-subtotal');
        const discountAmtEl = document.getElementById('cart-discount-amount');
        const grandTotalEl = document.getElementById('cart-grand-total');
        const countBadge = document.getElementById('cart-count-badge');
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';
        this.renderPendingOrderCount();

        if (countBadge) countBadge.textContent = this.cart.length;
        if (!listContainer) return;

        if (this.cart.length === 0) {
            listContainer.innerHTML = `
                <div style="text-align: center; padding: 2.5rem 1rem; color: #94a3b8;">
                    <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🛒</div>
                    <p style="font-weight: 600;">Sales Cart is Empty</p>
                    <small>Search product code/name or click items from catalog to add to sale</small>
                </div>
            `;
            if (subtotalEl) subtotalEl.textContent = `${curr} 0`;
            if (discountAmtEl) discountAmtEl.textContent = `-${curr} 0`;
            if (grandTotalEl) grandTotalEl.textContent = `${curr} 0`;
            return;
        }

        const allowPriceEdit = window.auth.can('canEditPrices') || this.pricingTier === 'special';

        listContainer.innerHTML = this.cart.map((ci, idx) => {
            return `
                <div class="cart-item">
                    <div class="cart-item-top">
                        <div>
                            <span class="item-card-code">${ci.code}</span>
                            <span class="cart-item-name" style="margin-left: 4px;">${ci.name}</span>
                        </div>
                        <button class="btn-remove-item" onclick="posTerminal.removeFromCart(${idx})" title="Remove item">&times;</button>
                    </div>

                    <div class="cart-item-actions" style="flex-wrap:wrap;gap:0.35rem;">
                        <div class="unit-selector">
                            <button class="unit-pill-btn ${ci.unit === 'pcs' ? 'active' : ''}" 
                                onclick="posTerminal.updateCartUnit(${idx}, 'pcs')">Pcs</button>
                            ${ci.piecesPerPkt > 1 ? `
                                <button class="unit-pill-btn ${ci.unit === 'pkt' ? 'active' : ''}" 
                                    onclick="posTerminal.updateCartUnit(${idx}, 'pkt')">Pkt</button>
                            ` : ''}
                            <button class="unit-pill-btn ${ci.unit === 'ctn' ? 'active' : ''}" 
                                onclick="posTerminal.updateCartUnit(${idx}, 'ctn')">Ctn</button>
                        </div>

                        <div class="qty-counter">
                            <button class="btn-qty" onclick="posTerminal.updateCartQty(${idx}, ${ci.qty - 1})">-</button>
                            <input type="number" class="qty-input" value="${ci.qty}" min="1" 
                                onchange="posTerminal.updateCartQty(${idx}, this.value)">
                            <button class="btn-qty" onclick="posTerminal.updateCartQty(${idx}, ${ci.qty + 1})">+</button>
                        </div>

                        ${allowPriceEdit ? `
                            <input type="number" class="form-control" value="${ci.unitPrice}" min="0"
                                title="Unit Price (${curr})"
                                onchange="posTerminal.updateCartCustomPrice(${idx}, this.value)"
                                style="width:74px;height:26px;padding:2px 4px;font-size:0.75rem;text-align:right;">
                        ` : ''}

                        <div class="cart-item-total">
                            ${curr} ${ci.total.toLocaleString()}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        const { subtotal, discount, grandTotal } = this.calculateTotals();
        if (subtotalEl) subtotalEl.textContent = `${curr} ${subtotal.toLocaleString()}`;
        if (discountAmtEl) discountAmtEl.textContent = `-${curr} ${discount.toLocaleString()}`;
        if (grandTotalEl) grandTotalEl.textContent = `${curr} ${grandTotal.toLocaleString()}`;
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        const searchInput = document.getElementById('pos-search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value;
                this.renderCatalog();
            });

            searchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.quickSelectByCode(e.target.value);
                }
            });
        }

        document.querySelectorAll('.pricing-tier-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tier = e.target.getAttribute('data-tier');
                this.setPricingTier(tier);
            });
        });

        const custSelect = document.getElementById('pos-customer-select');
        if (custSelect) {
            custSelect.addEventListener('change', (e) => {
                this.selectedCustomerId = e.target.value === 'walk-in' ? null : e.target.value;
                if (this.selectedCustomerId && this.pricingTier === 'retail') {
                    this.setPricingTier('wholesale');
                }
            });
        }

        const discountInput = document.getElementById('pos-discount-input');
        const discountTypeEl = document.getElementById('pos-discount-type');
        const updateDiscountUI = () => {
            const { discount, grandTotal } = this.calculateTotals();
            const settings = window.db.getSettings();
            const curr = settings.currency || 'KES';
            const discAmtEl = document.getElementById('cart-discount-amount');
            if (discAmtEl) discAmtEl.textContent = `-${curr} ${discount.toLocaleString()}`;
            document.getElementById('cart-grand-total').textContent = `${curr} ${grandTotal.toLocaleString()}`;
        };
        if (discountInput) discountInput.addEventListener('input', updateDiscountUI);
        if (discountTypeEl) discountTypeEl.addEventListener('change', updateDiscountUI);

        // Browser online/offline status events
        window.addEventListener('online', () => {
            this.updateOfflineSyncPill();
            if (!window.db.isOfflineMode() && window.db.getSyncQueue().length > 0) {
                const res = window.db.processSyncQueue();
                if (res.syncedCount > 0) {
                    window.showToast(`Connection restored! Auto-synchronised ${res.syncedCount} offline transaction(s).`, 'success');
                    this.updateOfflineSyncPill();
                }
            }
        });
        window.addEventListener('offline', () => this.updateOfflineSyncPill());

        // Auto return to clean POS screen after browser print dialog completes on a sale receipt
        window.addEventListener('afterprint', () => {
            if (this.lastReceiptType === 'sale' && !this._printedReturnHandled) {
                this._printedReturnHandled = true;
                this.finishSaleReceiptFlow();
            }
        });
    }

    quickSelectByCode(code) {
        if (!code) return;
        const item = window.db.getItemByCode(code);
        if (item) {
            this.addItemToCart(item.id, 'pcs');
            const searchInput = document.getElementById('pos-search-input');
            if (searchInput) {
                searchInput.value = '';
                this.searchQuery = '';
                this.renderCatalog();
            }
        } else {
            window.showToast(`No product found with code: "${code}"`, 'warning');
        }
    }

    // ================= Offline Mode & Synchronization =================
    updateOfflineSyncPill() {
        const pill = document.getElementById('offline-sync-pill');
        if (!pill) return;

        const isManualOffline = window.db.isOfflineMode();
        const isNetOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
        const offline = isManualOffline || isNetOffline;
        const pendingCount = window.db.getSyncQueue().length;

        if (offline) {
            pill.className = 'quick-metric-pill offline-pill offline';
            pill.innerHTML = `🟠 Offline (${pendingCount} Pending)`;
            pill.title = 'Offline POS Mode Active — Sales saved locally with unique IDs. Click to manage Sync Queue.';
        } else if (pendingCount > 0) {
            pill.className = 'quick-metric-pill offline-pill pending';
            pill.innerHTML = `🔄 Sync Pending (${pendingCount})`;
            pill.title = 'Internet available — Click to synchronise pending offline sales.';
        } else {
            pill.className = 'quick-metric-pill offline-pill online';
            pill.innerHTML = `🟢 Online & Synced`;
            pill.title = 'Online — Click to toggle Offline Simulation or inspect Sync Audit Log.';
        }
    }

    showSyncModal() {
        const modal = document.getElementById('offline-sync-modal');
        if (!modal) return;

        const isOffline = window.db.isOfflineMode();
        const toggle = document.getElementById('offline-mode-toggle');
        if (toggle) toggle.checked = isOffline;

        const deviceEl = document.getElementById('sync-device-id');
        if (deviceEl) deviceEl.textContent = window.db.getDeviceId();

        const queue = window.db.getSyncQueue();
        const audit = window.db.getSyncAuditLog();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const qBody = document.getElementById('sync-queue-body');
        if (qBody) {
            qBody.innerHTML = queue.length === 0
                ? `<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:1rem;">No pending offline sales in queue.</td></tr>`
                : queue.map(q => `
                    <tr>
                        <td><code>${q.id}</code></td>
                        <td>${q.date} ${q.time}</td>
                        <td>${q.cashierName} @ ${q.locationName}</td>
                        <td><strong>${curr} ${(Number(q.grandTotal) || 0).toLocaleString()}</strong></td>
                        <td><span class="badge badge-warning">Pending Sync</span>${q.stockConflicts ? ' <span class="badge badge-danger">Stock Conflict</span>' : ''}</td>
                    </tr>
                `).join('');
        }

        const aBody = document.getElementById('sync-audit-body');
        if (aBody) {
            aBody.innerHTML = audit.length === 0
                ? `<tr><td colspan="4" style="text-align:center;color:#94a3b8;padding:1rem;">No synchronisation audit logs recorded yet.</td></tr>`
                : audit.slice(0, 15).map(a => `
                    <tr>
                        <td><small>${a.timestamp ? a.timestamp.replace('T', ' ').slice(0, 19) : '-'}</small></td>
                        <td><code>${a.saleId || a.id}</code></td>
                        <td><span class="badge ${a.status === 'conflict_flagged' ? 'badge-danger' : 'badge-success'}">${a.status}</span></td>
                        <td><small>${a.message}</small></td>
                    </tr>
                `).join('');
        }

        modal.classList.add('active');
    }

    toggleOfflineMode(checked) {
        window.db.toggleOfflineMode(checked);
        this.updateOfflineSyncPill();
        if (!checked && window.db.getSyncQueue().length > 0) {
            this.runSyncNow();
        } else {
            window.showToast(checked ? 'Switched to Offline POS Mode. Sales will be queued locally.' : 'Switched back to Online Mode.', 'info');
        }
    }

    runSyncNow() {
        if (window.db.isOfflineMode() || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
            window.showToast('Cannot sync while in Offline mode. Go Online first.', 'warning');
            return;
        }
        const res = window.db.processSyncQueue();
        if (res.syncedCount === 0) {
            window.showToast('All transactions are already synchronised.', 'info');
        } else if (res.conflicts && res.conflicts.length > 0) {
            window.showToast(`Synchronised ${res.syncedCount} sale(s) with ${res.conflicts.length} stock conflict(s) flagged for review!`, 'warning');
        } else {
            window.showToast(`Successfully synchronised ${res.syncedCount} offline sale(s)!`, 'success');
        }
        this.updateOfflineSyncPill();
        this.showSyncModal();
    }

    // ================= Checkout & Payment Flow =================
    openPaymentModal() {
        if (this.cart.length === 0) {
            window.showToast('Please add items to cart before proceeding to checkout.', 'warning');
            return;
        }

        const modal = document.getElementById('payment-modal');
        if (!modal) return;

        const { grandTotal } = this.calculateTotals();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        document.getElementById('pay-modal-total').textContent = `${curr} ${grandTotal.toLocaleString()}`;
        document.getElementById('pay-cash-amount').value = grandTotal;
        document.getElementById('pay-bank-amount').value = 0;
        document.getElementById('pay-bank-ref').value = '';
        document.getElementById('pay-customer-name').value = this.getCustomerDisplayName();

        this.updatePaymentMethodTabs('cash');
        modal.classList.add('active');
    }

    getCustomerDisplayName() {
        if (!this.selectedCustomerId) return 'Walk-in Cash Customer';
        const customer = window.db.getCustomerById(this.selectedCustomerId);
        return customer ? customer.name : 'Walk-in Customer';
    }

    updatePaymentMethodTabs(method) {
        this.currentPaymentMethod = method; // 'cash' | 'bank' | 'split' | 'credit'

        document.querySelectorAll('.pay-method-tab').forEach(tab => {
            tab.classList.toggle('active', tab.getAttribute('data-method') === method);
        });

        const { grandTotal } = this.calculateTotals();

        const cashGroup = document.getElementById('pay-group-cash');
        const bankGroup = document.getElementById('pay-group-bank');
        const creditGroup = document.getElementById('pay-group-credit');

        if (method === 'cash') {
            if (cashGroup) cashGroup.style.display = 'block';
            if (bankGroup) bankGroup.style.display = 'none';
            if (creditGroup) creditGroup.style.display = 'none';
            document.getElementById('pay-cash-amount').value = grandTotal;
            document.getElementById('pay-bank-amount').value = 0;
        } else if (method === 'bank') {
            if (cashGroup) cashGroup.style.display = 'none';
            if (bankGroup) bankGroup.style.display = 'block';
            if (creditGroup) creditGroup.style.display = 'none';
            document.getElementById('pay-cash-amount').value = 0;
            document.getElementById('pay-bank-amount').value = grandTotal;
        } else if (method === 'split') {
            if (cashGroup) cashGroup.style.display = 'block';
            if (bankGroup) bankGroup.style.display = 'block';
            if (creditGroup) creditGroup.style.display = 'none';
            document.getElementById('pay-cash-amount').value = Math.floor(grandTotal / 2);
            document.getElementById('pay-bank-amount').value = Math.ceil(grandTotal / 2);
        } else if (method === 'credit') {
            if (cashGroup) cashGroup.style.display = 'none';
            if (bankGroup) bankGroup.style.display = 'none';
            if (creditGroup) creditGroup.style.display = 'block';
            document.getElementById('pay-cash-amount').value = 0;
            document.getElementById('pay-bank-amount').value = 0;
            this.renderCreditLimitWarning();
        }

        this.calculateChange();
    }

    renderCreditLimitWarning() {
        const creditGroup = document.getElementById('pay-group-credit');
        if (!creditGroup) return;
        const customer = this.selectedCustomerId ? window.db.getCustomerById(this.selectedCustomerId) : null;
        const { grandTotal } = this.calculateTotals();
        if (!customer) {
            creditGroup.innerHTML = `<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:6px;padding:0.75rem;font-size:0.82rem;color:#991b1b;">⚠️ Please select a registered Credit Customer from the POS dropdown first.</div>`;
            return;
        }
        const limit = Number(customer.creditLimit) || 0;
        const currentBal = Number(customer.currentBalance) || 0;
        const projected = currentBal + grandTotal;
        const exceeds = limit > 0 && projected > limit;
        creditGroup.innerHTML = `
            <div style="background:${exceeds ? '#fef2f2' : '#fffbeb'};border:1px solid ${exceeds ? '#fecaca' : '#fde68a'};border-radius:6px;padding:0.75rem;font-size:0.82rem;color:${exceeds ? '#991b1b' : '#92400e'};">
                <div><strong>${customer.name}</strong> — Credit Limit: <strong>KES ${limit.toLocaleString()}</strong></div>
                <div>Current Debt: KES ${currentBal.toLocaleString()} | After This Sale: <strong>KES ${projected.toLocaleString()}</strong></div>
                ${exceeds ? `<div style="margin-top:4px;font-weight:700;">⛔ Exceeds credit limit by KES ${(projected - limit).toLocaleString()} (Manager/Admin PIN required to override).</div>` : ''}
            </div>
        `;
    }

    calculateChange() {
        const { grandTotal } = this.calculateTotals();
        const cashTendered = Number(document.getElementById('pay-cash-amount').value) || 0;
        const bankPaid = Number(document.getElementById('pay-bank-amount').value) || 0;
        const totalPaid = cashTendered + bankPaid;

        const changeEl = document.getElementById('pay-change-due');
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        if (this.currentPaymentMethod === 'credit') {
            if (changeEl) {
                changeEl.textContent = 'Billed to Credit Account';
                changeEl.style.color = '#d97706';
            }
            return;
        }

        const change = totalPaid - grandTotal;
        if (changeEl) {
            if (change >= 0) {
                changeEl.textContent = `${curr} ${change.toLocaleString()}`;
                changeEl.style.color = '#059669';
            } else {
                changeEl.textContent = `UNDERPAID by ${curr} ${Math.abs(change).toLocaleString()}`;
                changeEl.style.color = '#ef4444';
            }
        }
    }

    processSale() {
        if (this.isProcessingSale || this.cart.length === 0) return;

        const stockNeeds = {};
        this.cart.forEach(line => {
            const item = window.db.getItemById(line.itemId);
            if (item) stockNeeds[line.itemId] = (stockNeeds[line.itemId] || 0) + window.db.unitToPieces(item, line.unit, line.qty);
        });
        for (const [itemId, needed] of Object.entries(stockNeeds)) {
            const item = window.db.getItemById(itemId);
            const available = window.db.getItemStockAt(itemId, window.db.getActiveLocationId());
            if (needed > available) {
                window.showToast(`Not enough stock to complete this sale. ${item ? item.name : 'Item'}: ${available} pcs available, ${needed} pcs requested.`, 'error');
                return;
            }
        }

        const { subtotal, discount, discountType, discountInputValue, grandTotal } = this.calculateTotals();
        const method = this.currentPaymentMethod || 'cash';
        const customerName = document.getElementById('pay-customer-name').value.trim() || 'Cash Customer';
        const bankRef = document.getElementById('pay-bank-ref').value.trim();

        let amountCash = 0;
        let amountBank = 0;
        let changeGiven = 0;

        if (method === 'cash') {
            amountCash = Number(document.getElementById('pay-cash-amount').value) || 0;
            if (amountCash < grandTotal) {
                window.showToast(`Tendered cash (${amountCash}) is less than total (${grandTotal})!`, 'error');
                return;
            }
            changeGiven = Math.max(0, amountCash - grandTotal);
        } else if (method === 'bank') {
            amountBank = Number(document.getElementById('pay-bank-amount').value) || 0;
            if (amountBank < grandTotal) {
                window.showToast(`Bank/M-Pesa amount (${amountBank}) is less than total (${grandTotal})!`, 'error');
                return;
            }
        } else if (method === 'split') {
            amountCash = Number(document.getElementById('pay-cash-amount').value) || 0;
            amountBank = Number(document.getElementById('pay-bank-amount').value) || 0;
            if ((amountCash + amountBank) < grandTotal) {
                window.showToast(`Combined payment is less than total!`, 'error');
                return;
            }
            changeGiven = Math.max(0, (amountCash + amountBank) - grandTotal);
        } else if (method === 'credit') {
            if (!this.selectedCustomerId) {
                window.showToast('Please select a credit customer before selling on credit!', 'error');
                return;
            }
            const customer = window.db.getCustomerById(this.selectedCustomerId);
            if (customer && Number(customer.creditLimit) > 0) {
                const projected = (Number(customer.currentBalance) || 0) + grandTotal;
                if (projected > Number(customer.creditLimit)) {
                    const pin = prompt(`Credit limit of KES ${customer.creditLimit.toLocaleString()} would be exceeded (New balance: KES ${projected.toLocaleString()}).\nEnter Manager / Admin PIN to authorize override, or Cancel:`);
                    if (pin === null) return;
                    const authMgr = window.auth.verifyAdminOrManagerPin(pin);
                    if (!authMgr) {
                        window.showToast('Credit sale blocked: Credit limit exceeded and invalid Manager/Admin PIN.', 'error');
                        return;
                    }
                    window.showToast(`Credit limit override authorized by ${authMgr.name}.`, 'info');
                }
            }
        }

        this.isProcessingSale = true;
        try {
            const currentUser = window.auth.getCurrentUser();
            const activeLocId = window.db.getActiveLocationId();
            const activeLoc = window.db.getActiveLocation();
            const now = new Date();
            const dateStr = now.toISOString().split('T')[0];
            const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const txId = window.db.generateReceiptNumber(method === 'credit' ? 'CDT' : 'SLR');

            // Net cash retained by shop after change
            const netCashReceived = method === 'cash'
                ? grandTotal
                : (method === 'split' ? Math.max(0, amountCash - changeGiven) : 0);

            const saleRecord = {
                id: txId,
                locationId: activeLocId,
                locationName: activeLoc ? activeLoc.name : 'Main Shop',
                date: dateStr,
                time: timeStr,
                timestamp: now.getTime(),
                cashierId: currentUser ? currentUser.id : 'usr-1',
                cashierName: currentUser ? currentUser.name : 'Cashier',
                customerId: this.selectedCustomerId,
                customerName: customerName,
                pricingTier: this.pricingTier,
                items: this.cart.map(i => ({ ...i })),
                subtotal: subtotal,
                discountType: discountType,
                discountInputValue: discountInputValue,
                discount: discount,
                grandTotal: grandTotal,
                paymentMethod: method,
                amountPaidCash: netCashReceived,
                cashTendered: amountCash,
                amountPaidBank: method === 'bank' ? grandTotal : amountBank,
                bankReference: bankRef,
                changeGiven: changeGiven,
                status: 'completed'
            };

            const savedSale = window.db.addSale(saleRecord);
            if (this.resumedPendingOrderId) {
                window.db.removePendingOrder(this.resumedPendingOrderId);
                this.resumedPendingOrderId = null;
            }

            this.closePaymentModal();
            // Immediately reset cart and selection so next sale cannot duplicate this sale
            this.resetSaleScreen();
            this.updateOfflineSyncPill();

            if (window.cashBookManager) window.cashBookManager.renderBalances();

            window.showToast(
                savedSale.isOffline
                    ? `Offline Sale queued & saved (#${savedSale.id})!`
                    : `Sale completed successfully! Receipt #${savedSale.id}`,
                'success'
            );

            this.showReceiptModal(savedSale, 'sale');
        } finally {
            this.isProcessingSale = false;
        }
    }

    closePaymentModal() {
        const modal = document.getElementById('payment-modal');
        if (modal) modal.classList.remove('active');
    }

    // ================= Receipt Generator, Printer & WhatsApp Sharing =================
    showReceiptModal(sale, receiptType = 'sale') {
        const modal = document.getElementById('receipt-modal');
        const container = document.getElementById('receipt-preview-content');
        if (!modal || !container) return;

        this.currentReceiptSale = sale;
        this.lastReceiptType = receiptType;
        this._printedReturnHandled = false;

        const html = this.buildReceiptHTML(sale);
        container.innerHTML = html;

        // Show or hide sale-specific delivery note button
        const dnBtn = document.getElementById('btn-receipt-delivery-note');
        if (dnBtn) dnBtn.style.display = receiptType === 'sale' ? 'inline-flex' : 'none';

        const waBtn = document.getElementById('btn-receipt-whatsapp');
        if (waBtn) waBtn.style.display = 'inline-flex';

        modal.classList.add('active');

        const printWrapper = document.getElementById('receipt-print-wrapper');
        if (printWrapper) {
            printWrapper.innerHTML = html;
        }
    }

    buildReceiptHTML(sale) {
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';
        const loc = window.db.getLocationById(sale.locationId);
        const printerName = (loc && loc.printerName) || settings.printerName || '80mm Thermal';

        return `
            <div class="thermal-receipt">
                <div class="receipt-header">
                    <h2>${settings.shopName}</h2>
                    <p>${settings.tagline}</p>
                    <p style="font-weight: 700; color: #1e3a8a;">📍 Branch: ${sale.locationName || 'Main Store'}</p>
                    <p>📍 ${settings.address}</p>
                    <p>📞 Tel: ${settings.phone}</p>
                    ${sale.isOffline ? `<p style="font-weight:800;color:#b45309;">[OFFLINE RECEIPT - ${sale.syncStatus.toUpperCase()}]</p>` : ''}
                </div>

                <div class="receipt-divider"></div>

                <div class="receipt-meta">
                    <div class="receipt-meta-row">
                        <span>Receipt No: <strong>#${sale.id}</strong></span>
                        <span>Tier: <strong>${(sale.pricingTier || 'retail').toUpperCase()}</strong></span>
                    </div>
                    <div class="receipt-meta-row">
                        <span>Date: ${sale.date} ${sale.time}</span>
                        <span>Cashier: ${sale.cashierName}</span>
                    </div>
                    <div class="receipt-meta-row">
                        <span>Customer: <strong>${sale.customerName}</strong></span>
                        <span>Pay: <strong>${sale.paymentMethod.toUpperCase()}</strong></span>
                    </div>
                    ${sale.mpesaVerificationStatus === 'pending_verification' ? `
                        <div class="receipt-meta-row" style="color:#b45309;font-weight:700;">
                            <span>M-Pesa Status: PENDING VERIFICATION (Offline)</span>
                        </div>
                    ` : ''}
                </div>

                <div class="receipt-divider"></div>

                <table class="receipt-table">
                    <thead>
                        <tr>
                            <th style="width: 45%;">Item / Unit</th>
                            <th style="width: 15%; text-align: center;">Qty</th>
                            <th style="width: 20%; text-align: right;">Price</th>
                            <th style="width: 20%; text-align: right;">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${sale.items.map(item => `
                            <tr>
                                <td>
                                    <div class="receipt-item-desc">${item.name}</div>
                                    <div class="receipt-item-sub">Code: ${item.code} [${item.unit.toUpperCase()}]</div>
                                </td>
                                <td style="text-align: center; vertical-align: middle;">${item.qty}</td>
                                <td style="text-align: right; vertical-align: middle;">${item.unitPrice.toLocaleString()}</td>
                                <td style="text-align: right; vertical-align: middle;"><strong>${item.total.toLocaleString()}</strong></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div class="receipt-divider"></div>

                <div class="receipt-totals">
                    <div class="receipt-total-row">
                        <span>Subtotal:</span>
                        <span>${curr} ${sale.subtotal.toLocaleString()}</span>
                    </div>
                    ${sale.discount > 0 ? `
                        <div class="receipt-total-row" style="color: #059669;">
                            <span>Discount${sale.discountType === 'percent' ? ` (${sale.discountInputValue}%)` : ''}:</span>
                            <span>-${curr} ${sale.discount.toLocaleString()}</span>
                        </div>
                    ` : ''}
                    <div class="receipt-total-row grand">
                        <span>GRAND TOTAL:</span>
                        <span>${curr} ${sale.grandTotal.toLocaleString()}</span>
                    </div>
                    <div class="receipt-total-row" style="margin-top: 4px;">
                        <span>Payment Method:</span>
                        <span>${sale.paymentMethod.toUpperCase()}</span>
                    </div>
                    ${sale.amountPaidCash > 0 ? `
                        <div class="receipt-total-row">
                            <span>Cash Paid:</span>
                            <span>${curr} ${(sale.cashTendered || sale.amountPaidCash).toLocaleString()}</span>
                        </div>
                    ` : ''}
                    ${sale.amountPaidBank > 0 ? `
                        <div class="receipt-total-row">
                            <span>Bank / M-Pesa:</span>
                            <span>${curr} ${sale.amountPaidBank.toLocaleString()}${sale.bankReference ? ` (${sale.bankReference})` : ''}</span>
                        </div>
                    ` : ''}
                    ${sale.changeGiven > 0 ? `
                        <div class="receipt-total-row">
                            <span>Change Given:</span>
                            <span>${curr} ${sale.changeGiven.toLocaleString()}</span>
                        </div>
                    ` : ''}
                </div>

                <div class="receipt-double-divider"></div>

                <div class="receipt-barcode">
                    <div style="font-family: monospace; font-size: 10px; letter-spacing: 2px;">*${sale.id}*</div>
                    <div style="font-size: 8px; color: #64748b;">Printer: ${printerName}</div>
                </div>

                <div class="receipt-footer">
                    <p>${settings.receiptFooter}</p>
                    <p style="margin-top: 4px; font-weight: 700;">*** Powered by Bygrace POS System ***</p>
                </div>
            </div>
        `;
    }

    printCurrentReceipt() {
        document.body.classList.remove('printing-report');
        window.print();
        // Automatic return to POS screen after printing sales receipt (fallback for browsers that don't reliably fire afterprint)
        if (this.lastReceiptType === 'sale') {
            setTimeout(() => {
                if (!this._printedReturnHandled) {
                    this._printedReturnHandled = true;
                    this.finishSaleReceiptFlow();
                }
            }, 600);
        }
    }

    finishSaleReceiptFlow() {
        const modal = document.getElementById('receipt-modal');
        if (modal) modal.classList.remove('active');

        this.currentReceiptSale = null;
        this.lastReceiptType = 'other';
        const pw = document.getElementById('receipt-print-wrapper');
        if (pw) pw.innerHTML = '';   // nothing left behind after printing
        this.resetSaleScreen();

        if (window.app && window.auth.can('pos')) {
            window.app.switchTab('pos');
        }
        setTimeout(() => {
            const searchInput = document.getElementById('pos-search-input');
            if (searchInput) searchInput.focus();
        }, 120);
        window.showToast('Ready for next customer sale.', 'info');
    }

    closeReceiptModal() {
        const modal = document.getElementById('receipt-modal');
        if (modal) modal.classList.remove('active');
        if (this.lastReceiptType === 'sale') {
            this.finishSaleReceiptFlow();
        }
    }

    createDeliveryNoteFromCurrentReceipt() {
        if (!this.currentReceiptSale || !window.proformaManager) return;
        this.closeReceiptModal();
        window.proformaManager.showDeliveryNoteModal(this.currentReceiptSale.id);
    }

    shareReceiptWhatsApp() {
        const previewEl = document.getElementById('receipt-preview-content');
        let text = '';
        if (this.currentReceiptSale) {
            const s = this.currentReceiptSale;
            const settings = window.db.getSettings();
            const curr = settings.currency || 'KES';
            const lines = s.items.map(i => `• ${i.name} (${i.qty} ${i.unit.toUpperCase()}) - ${curr} ${i.total.toLocaleString()}`).join('\n');
            text = `*${settings.shopName}*\nBranch: ${s.locationName}\nReceipt: #${s.id}\nDate: ${s.date} ${s.time}\nCustomer: ${s.customerName}\n\n${lines}\n\n*TOTAL: ${curr} ${s.grandTotal.toLocaleString()}*\nPayment: ${s.paymentMethod.toUpperCase()}\nThank you for shopping with Bygrace Electronics!`;
        } else if (previewEl) {
            text = previewEl.innerText.trim();
        }
        if (!text) return;

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).catch(() => {});
        }
        const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
        window.showToast('Receipt formatted for WhatsApp and copied to clipboard!', 'success');
    }
}

window.posTerminal = new POSTerminal();
