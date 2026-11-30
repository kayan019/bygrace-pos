/**
 * Bygrace Electronics Shop - Damaged, Faulty Stock & Stock Adjustments
 * Records unsellable / damaged / faulty / expired items separately in Quarantine.
 * Enforces mandatory reasons for every stock increase or decrease.
 */

class DamagedStockManager {
    constructor() {
        this._eventsBound = false;
    }

    init() {
        if (!this.checkAccess()) return;
        this.renderDamagedTable();
        this.bindEvents();
    }

    checkAccess() {
        const hasAccess = window.auth.can('damaged');
        const content = document.getElementById('damaged-content');
        const deniedBox = document.getElementById('damaged-access-denied');

        if (!hasAccess) {
            if (content) content.style.display = 'none';
            if (deniedBox) deniedBox.style.display = 'flex';
            return false;
        }
        if (content) content.style.display = 'block';
        if (deniedBox) deniedBox.style.display = 'none';
        return true;
    }

    renderDamagedTable() {
        const tbody = document.getElementById('damaged-table-body');
        if (!tbody) return;

        const list = window.db.getDamagedStock();
        const settings = window.db.getSettings();
        const curr = settings.currency || 'KES';

        const totalLoss = list.reduce((sum, d) => sum + (Number(d.totalLoss) || 0), 0);
        const quarantinedCount = list.filter(d => d.status === 'quarantined').length;
        const countEl = document.getElementById('damaged-total-count');
        const lossEl = document.getElementById('damaged-total-loss');

        if (countEl) countEl.textContent = `${quarantinedCount} Active (${list.length} Total)`;
        if (lossEl) lossEl.textContent = `${curr} ${totalLoss.toLocaleString()}`;

        if (list.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; padding: 2.5rem; color: #94a3b8;">
                        <div style="font-size: 2rem; margin-bottom: 0.5rem;">🛡️</div>
                        <p style="font-weight: 600;">No Damaged or Faulty Stock Recorded</p>
                        <small>Click "Log Damaged / Expired Item" to record unsellable stock into quarantine.</small>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = list.map(d => {
            let statusBadge = '<span class="badge badge-warning">QUARANTINED</span>';
            if (d.status === 'restocked') statusBadge = '<span class="badge badge-success">REPAIRED / RESTOCKED</span>';
            else if (d.status === 'written_off') statusBadge = '<span class="badge badge-danger">DISPOSED / WRITTEN OFF</span>';

            return `
                <tr>
                    <td>
                        <span style="font-family: monospace; font-weight: 700; color: #dc2626;">#${d.id}</span>
                        <div style="font-size: 0.72rem; color: #64748b;">${d.date} ${d.time}</div>
                    </td>
                    <td>
                        <div style="font-weight: 700;">${d.itemName}</div>
                        <div style="font-size: 0.72rem; color: #64748b;">Code: <code>${d.itemCode}</code> | 📍 ${d.locationName || 'Main Store'}</div>
                    </td>
                    <td>
                        <strong>${d.qty} ${d.unit.toUpperCase()}</strong>
                    </td>
                    <td>
                        <span class="badge badge-danger">${d.reasonType}</span>
                    </td>
                    <td>
                        <div style="font-size: 0.78rem; max-width: 230px;">${d.explanation}</div>
                        ${d.resolutionNotes ? `<div style="font-size:0.7rem;color:#059669;">Resolution: ${d.resolutionNotes}</div>` : ''}
                    </td>
                    <td>
                        <strong style="color: #dc2626;">-${curr} ${(Number(d.totalLoss) || 0).toLocaleString()}</strong>
                    </td>
                    <td>
                        ${statusBadge}
                    </td>
                    <td>
                        <small style="color: #475569;display:block;">${d.recordedBy}</small>
                        ${d.status === 'quarantined' ? `
                            <div style="display:flex;gap:0.25rem;margin-top:4px;">
                                <button class="btn btn-outline btn-sm" onclick="damagedStockManager.resolveQuarantine('${d.id}', 'restocked')" title="Repaired -> Return to Sellable Stock">♻️ Repair</button>
                                <button class="btn btn-outline btn-sm" style="color:#dc2626;" onclick="damagedStockManager.resolveQuarantine('${d.id}', 'written_off')" title="Write Off Permanently">🗑️ Dispose</button>
                            </div>
                        ` : ''}
                    </td>
                </tr>
            `;
        }).join('');
    }

    resolveQuarantine(id, status) {
        const msg = status === 'restocked'
            ? 'Reason/note for returning repaired item to sellable inventory:'
            : 'Mandatory write-off / disposal authorization reason:';
        const note = prompt(msg);
        if (!note || !note.trim()) {
            window.showToast('Action cancelled: reason is required.', 'warning');
            return;
        }
        const user = window.auth.getCurrentUser();
        window.db.updateDamagedStockStatus(id, status, note.trim(), user);
        window.showToast(status === 'restocked' ? 'Item repaired and restored to inventory!' : 'Item written off and disposed.', 'success');
        this.renderDamagedTable();
        if (window.stockManager) {
            window.stockManager.renderInventoryTable();
            window.stockManager.renderAuditsTable();
        }
        if (window.posTerminal) window.posTerminal.renderCatalog();
    }

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        const addBtn = document.getElementById('btn-add-damaged');
        if (addBtn) {
            addBtn.addEventListener('click', () => this.showDamagedModal());
        }

        const form = document.getElementById('damaged-form');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveDamagedFromForm();
            });
        }

        const adjustBtn = document.getElementById('btn-quick-adjust-stock');
        if (adjustBtn) {
            adjustBtn.addEventListener('click', () => this.showAdjustModal());
        }

        const adjustForm = document.getElementById('adjustment-form');
        if (adjustForm) {
            adjustForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveAdjustmentFromForm();
            });
        }
    }

    showDamagedModal() {
        const modal = document.getElementById('damaged-modal');
        if (!modal) return;

        const itemSelect = document.getElementById('dmg-item-select');
        const locSelect = document.getElementById('dmg-location-select');
        const items = window.db.getItems();
        const locations = window.db.getLocations();
        const activeLocId = window.db.getActiveLocationId();

        locSelect.innerHTML = locations.map(l => `
            <option value="${l.id}" ${l.id === activeLocId ? 'selected' : ''}>${l.name}</option>
        `).join('');

        itemSelect.innerHTML = '<option value="">-- Choose Electronic Item --</option>' + items.map(i => `
            <option value="${i.id}">[${i.code}] ${i.name}</option>
        `).join('');

        document.getElementById('dmg-qty').value = 1;
        document.getElementById('dmg-explanation').value = '';

        modal.classList.add('active');
    }

    saveDamagedFromForm() {
        const itemId = document.getElementById('dmg-item-select').value;
        const locationId = document.getElementById('dmg-location-select').value;
        const unit = document.getElementById('dmg-unit').value;
        const qty = Number(document.getElementById('dmg-qty').value) || 0;
        const reasonType = document.getElementById('dmg-reason-type').value;
        const explanation = document.getElementById('dmg-explanation').value.trim();

        if (!itemId || qty <= 0 || !explanation) {
            window.showToast('Please select an item, valid quantity, and mandatory explanation.', 'warning');
            return;
        }

        const item = window.db.getItemById(itemId);
        if (!item) return;

        const currentStock = window.db.getItemStockAt(item.id, locationId);
        const pieces = window.db.unitToPieces(item, unit, qty);

        if (pieces > currentStock) {
            window.showToast(`Cannot log ${pieces} pieces as damaged. Only ${currentStock} pieces exist at this location!`, 'error');
            return;
        }

        const currentUser = window.auth.getCurrentUser();
        const entry = {
            locationId: locationId,
            locationName: window.db.getLocationName(locationId),
            itemId: item.id,
            itemCode: item.code,
            itemName: item.name,
            unit: unit,
            qty: qty,
            reasonType: reasonType,
            explanation: explanation,
            recordedBy: currentUser ? currentUser.name : 'Supervisor'
        };

        try {
            window.db.addDamagedStock(entry);
            window.showToast(`Damaged stock logged! ${pieces} pieces removed from sellable stock and placed in quarantine.`, 'success');
            this.closeDamagedModal();
            this.renderDamagedTable();

            if (window.stockManager) {
                window.stockManager.renderInventoryTable();
                window.stockManager.renderAuditsTable();
            }
            if (window.posTerminal) window.posTerminal.renderCatalog();
        } catch (err) {
            window.showToast(err.message, 'error');
        }
    }

    closeDamagedModal() {
        const modal = document.getElementById('damaged-modal');
        if (modal) modal.classList.remove('active');
    }

    // ================= Mandatory Stock Adjustment Modal =================
    showAdjustModal() {
        const modal = document.getElementById('adjustment-modal');
        if (!modal) return;

        const itemSelect = document.getElementById('adj-item-select');
        const locSelect = document.getElementById('adj-location-select');
        const items = window.db.getItems();
        const locations = window.db.getLocations();
        const activeLocId = window.db.getActiveLocationId();

        locSelect.innerHTML = locations.map(l => `
            <option value="${l.id}" ${l.id === activeLocId ? 'selected' : ''}>${l.name}</option>
        `).join('');

        itemSelect.innerHTML = '<option value="">-- Choose Electronic Item --</option>' + items.map(i => `
            <option value="${i.id}">[${i.code}] ${i.name}</option>
        `).join('');

        document.getElementById('adj-qty').value = 1;
        document.getElementById('adj-explanation').value = '';

        modal.classList.add('active');
    }

    saveAdjustmentFromForm() {
        const itemId = document.getElementById('adj-item-select').value;
        const locationId = document.getElementById('adj-location-select').value;
        const direction = document.getElementById('adj-direction').value;
        const unit = document.getElementById('adj-unit').value;
        const qty = Number(document.getElementById('adj-qty').value) || 0;
        const reasonType = document.getElementById('adj-reason-type').value;
        const explanation = document.getElementById('adj-explanation').value.trim();

        if (!itemId || qty <= 0 || !reasonType || !explanation) {
            window.showToast('Mandatory: select item, quantity, adjustment reason category, and detailed explanation.', 'warning');
            return;
        }

        const item = window.db.getItemById(itemId);
        if (!item) return;

        const pieces = window.db.unitToPieces(item, unit, qty);
        const delta = direction === 'increase' ? pieces : -pieces;

        const currentUser = window.auth.getCurrentUser();
        try {
            window.db.addStockAdjustment(item.id, locationId, delta, reasonType, explanation, currentUser);
            window.showToast(`Stock adjusted by ${delta > 0 ? '+' : ''}${delta} pieces with recorded reason!`, 'success');
            this.closeAdjustModal();

            if (window.stockManager) {
                window.stockManager.renderInventoryTable();
                window.stockManager.renderAuditsTable();
            }
            if (window.posTerminal) window.posTerminal.renderCatalog();
        } catch (e) {
            window.showToast(e.message, 'error');
        }
    }

    closeAdjustModal() {
        const modal = document.getElementById('adjustment-modal');
        if (modal) modal.classList.remove('active');
    }
}

window.damagedStockManager = new DamagedStockManager();
