/* reports.js */
document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;
  buildAppShell('reports', 'Reports');
  await Promise.all([loadCategoryBreakdown(), loadLowStockReport(), loadValuationReport()]);
});

async function loadCategoryBreakdown() {
  try {
    const data = await api.get('/dashboard/category-breakdown');
    const el   = document.getElementById('catReport');
    const maxQty = Math.max(...data.map(r => r.total_qty || 0), 1);

    el.innerHTML = data.map(r => {
      const pct = Math.round(((r.total_qty || 0) / maxQty) * 100);
      const value = (r.total_qty || 0);
      return `
        <div style="margin-bottom:.25rem;">
          <div style="display:flex;justify-content:space-between;margin-bottom:.3rem;">
            <span style="font-size:.87rem;font-weight:500;">${r.name}</span>
            <span style="font-size:.8rem;color:var(--text-muted);">${r.product_count} products · ${value} units</span>
          </div>
          <div style="background:rgba(255,255,255,0.06);border-radius:4px;height:8px;overflow:hidden;">
            <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,var(--accent),var(--accent-light));border-radius:4px;transition:width .6s ease;"></div>
          </div>
        </div>`;
    }).join('');
  } catch (e) { showToast(e.message, 'error'); }
}

async function loadLowStockReport() {
  try {
    const data = await api.get('/inventory/low-stock');
    document.getElementById('lowCount').textContent = `${data.length} items`;
    const tbody = document.getElementById('lowStockTable');
    if (!data.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:1.5rem;color:var(--success);">✅ All products are above reorder level</td></tr>`;
      return;
    }
    tbody.innerHTML = data.map(p => {
      const required = Math.max(0, p.reorder_level - p.quantity + 1);
      return `
        <tr>
          <td class="td-mono">${p.sku}</td>
          <td class="td-primary">${p.name}</td>
          <td><strong style="color:${p.quantity===0?'var(--danger)':'var(--warning)'}">${p.quantity}</strong></td>
          <td>${p.reorder_level}</td>
          <td><span class="badge badge-danger">+${required} needed</span></td>
        </tr>`;
    }).join('');
  } catch (e) { showToast(e.message, 'error'); }
}

async function loadValuationReport() {
  try {
    const products = await api.get('/products');
    let grandTotal = 0;
    const tbody = document.getElementById('valuationTable');
    const rows  = products.map(p => {
      const lineVal = p.quantity * p.unit_price;
      grandTotal += lineVal;
      const isLow = p.quantity <= p.reorder_level;
      const statusBadge = p.quantity === 0
        ? `<span class="badge badge-danger">Out of Stock</span>`
        : isLow
          ? `<span class="badge badge-warning">Low Stock</span>`
          : `<span class="badge badge-success">OK</span>`;
      return `
        <tr>
          <td class="td-mono">${p.sku}</td>
          <td class="td-primary">${p.name}</td>
          <td>${p.category_name || '—'}</td>
          <td>${p.quantity}</td>
          <td style="color:var(--text-muted);">${p.unit}</td>
          <td>${formatCurrency(p.unit_price)}</td>
          <td><strong style="color:var(--success);">${formatCurrency(lineVal)}</strong></td>
          <td>${statusBadge}</td>
        </tr>`;
    });

    // Totals row
    rows.push(`<tr style="border-top:2px solid var(--glass-border);">
      <td colspan="6" style="text-align:right;font-weight:700;padding:1rem;">Grand Total</td>
      <td colspan="2"><strong style="color:var(--success);font-size:1.05rem;">${formatCurrency(grandTotal)}</strong></td>
    </tr>`);

    tbody.innerHTML = rows.join('');
    document.getElementById('totalVal').textContent = formatCurrency(grandTotal);
  } catch (e) { showToast(e.message, 'error'); }
}
