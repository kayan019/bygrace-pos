class RequestsManager {
    init() { this.bindEvents(); this.render(); }

    canReview() {
        const user = window.auth.getCurrentUser();
        return !!(user && (user.role === 'admin' || user.role === 'manager'));
    }

    render() {
        const tbody = document.getElementById('approval-requests-body');
        if (!tbody) return;
        if (!this.canReview()) { tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:2rem;color:#64748b;">Requests are restricted to managers and administrators.</td></tr>'; return; }
        const rows = window.db.getApprovalRequests();
        if (!rows.length) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:2rem;color:#94a3b8;">No requests to display.</td></tr>';
            return;
        }
        tbody.innerHTML = rows.map(r => {
            const isStock = r.type === 'stock_count';
            const isSaved = r.type === 'saved_item_return';
            const details = isStock
                ? `<strong>${r.itemName} (${r.itemCode})</strong><div>${r.locationName} · System ${r.systemStockPieces} pcs → Counted ${r.countedPieces} pcs (${Number(r.variancePieces) > 0 ? '+' : ''}${r.variancePieces} pcs)</div><small>${r.countBreakdown || ''}</small>`
                : `<strong>${r.itemName} (${r.itemCode})</strong><div>${r.qty} ${(r.unit || 'pcs').toUpperCase()} · ${r.locationName || 'Location'} · Receipt ${r.receiptId || '-'}</div><small>Refund / credit: KES ${(Number(r.refundAmount) || 0).toLocaleString()}</small>`;
            const status = r.status === 'pending' ? '<span class="badge badge-warning">Pending</span>' : r.status === 'approved' ? '<span class="badge badge-success">Approved</span>' : '<span class="badge badge-danger">Declined</span>';
            const action = this.canReview() && r.status === 'pending'
                ? `<button class="btn btn-primary btn-sm" onclick="requestsManager.review('${r.id}','approved')">Approve</button> <button class="btn btn-outline btn-sm" onclick="requestsManager.review('${r.id}','declined')">Decline</button>`
                : (r.reviewedBy ? `<small>${r.reviewedBy} · ${new Date(r.reviewedAt).toLocaleString()}</small>` : '—');
            const typeLabel = isStock ? 'Physical stock count' : (isSaved ? 'Saved credit item return' : 'Customer return');
            return `<tr><td><code>${r.id}</code><div><small>${new Date(r.createdAt).toLocaleString()}</small></div></td><td><span class="badge badge-info">${typeLabel}</span>${isSaved ? `<div><strong>${r.customerName || ''}</strong></div>` : ''}<div style="font-size:.8rem;margin-top:.35rem;">${details}</div></td><td>${r.reason || '—'}</td><td>${r.createdByName}</td><td>${status}${r.reviewNotes ? `<div style="font-size:.75rem;color:#64748b;margin-top:.25rem;">${r.reviewNotes}</div>` : ''}</td><td>${action}</td></tr>`;
        }).join('');
    }

    review(id, decision) {
        if (!this.canReview()) { window.showToast('Only a manager or administrator can review requests.', 'error'); return; }
        this.pendingReview = { id, decision };
        const title = document.getElementById('request-confirm-title');
        const message = document.getElementById('request-confirm-message');
        const note = document.getElementById('request-review-note');
        if (title) title.textContent = decision === 'approved' ? 'Approve this request?' : 'Decline this request?';
        if (message) message.textContent = decision === 'approved' ? 'Are you sure you want to approve this request? The stock, return and balance records will be updated.' : 'Are you sure you want to decline this request? Enter a reason below.';
        if (note) note.value = '';
        document.getElementById('request-confirm-modal').classList.add('active');
    }

    confirmReview() {
        if (!this.pendingReview || !this.canReview()) return;
        const { id, decision } = this.pendingReview;
        const notes = document.getElementById('request-review-note').value.trim();
        if (decision === 'declined' && !notes) { window.showToast('Enter a reason before declining.', 'warning'); return; }
        try {
            window.db.resolveApprovalRequest(id, decision, notes);
            document.getElementById('request-confirm-modal').classList.remove('active');
            this.pendingReview = null;
            window.showToast(`Request ${decision}.`, 'success');
            this.render();
            if (window.stockManager) { window.stockManager.renderInventoryTable(); window.stockManager.renderAuditsTable(); }
            if (window.posTerminal) window.posTerminal.renderCatalog();
            if (window.returnsManager) window.returnsManager.renderReturnsTable();
            if (window.creditManager) window.creditManager.renderCustomerList();
        } catch (error) { window.showToast(error.message, 'error'); }
    }

    bindEvents() {
        if (this.bound) return;
        this.bound = true;
        document.getElementById('request-confirm-yes').addEventListener('click', () => this.confirmReview());
        document.getElementById('request-confirm-no').addEventListener('click', () => {
            document.getElementById('request-confirm-modal').classList.remove('active');
            this.pendingReview = null;
        });
    }
}
window.requestsManager = new RequestsManager();
