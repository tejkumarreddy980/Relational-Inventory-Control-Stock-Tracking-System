/* dashboard.js */
document.addEventListener('DOMContentLoaded', async () => {
  const user = requireAuth();
  if (!user) return;
  buildAppShell('dashboard', 'Dashboard');

  try {
    const [stats, recent, lowStock] = await Promise.all([
      api.get('/dashboard/stats'),
      api.get('/dashboard/recent'),
      api.get('/inventory/low-stock')
    ]);

    // Stats
    document.getElementById('s-products').textContent   = stats.total_products;
    document.getElementById('s-value').textContent      = formatCurrency(stats.total_stock_value);
    document.getElementById('s-lowstock').textContent   = stats.low_stock_count;
    document.getElementById('s-orders').textContent     = stats.pending_orders;
    document.getElementById('s-categories').textContent = stats.total_categories;
    document.getElementById('s-suppliers').textContent  = stats.total_suppliers;

    // Recent transactions table
    const tbody = document.getElementById('recentTable');
    if (recent.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--text-muted);">No transactions yet</td></tr>`;
    } else {
      tbody.innerHTML = recent.map(t => `
        <tr>
          <td class="td-mono">${t.sku}</td>
          <td class="td-primary">${t.product_name}</td>
          <td><span class="badge ${t.type==='IN'?'badge-success':'badge-danger'}">${t.type}</span></td>
          <td>${t.quantity}</td>
          <td style="color:var(--text-muted);font-size:.8rem;">${t.reference || '—'}</td>
          <td style="color:var(--text-muted);font-size:.8rem;">${formatDate(t.created_at)}</td>
        </tr>`).join('');
    }

    // Low stock list
    const lowEl = document.getElementById('lowStockList');
    if (lowStock.length === 0) {
      lowEl.innerHTML = `<div class="alert alert-success">✅ All products are well stocked!</div>`;
    } else {
      lowEl.innerHTML = lowStock.map(p => {
        const pct = Math.min(100, Math.round((p.quantity / p.reorder_level) * 100));
        const color = pct <= 0 ? 'var(--danger)' : pct < 50 ? 'var(--warning)' : 'var(--accent)';
        return `
        <div style="background:var(--bg-card-hover);border:1px solid var(--glass-border);border-radius:10px;padding:.85rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.4rem;">
            <span style="font-weight:600;font-size:.87rem;">${p.name}</span>
            <span class="badge badge-danger">${p.quantity} / ${p.reorder_level}</span>
          </div>
          <div style="background:rgba(255,255,255,0.06);border-radius:4px;height:4px;overflow:hidden;">
            <div style="height:100%;width:${pct}%;background:${color};border-radius:4px;"></div>
          </div>
        </div>`;
      }).join('');
    }
  } catch (err) {
    showToast('Failed to load dashboard data: ' + err.message, 'error');
  }
});
