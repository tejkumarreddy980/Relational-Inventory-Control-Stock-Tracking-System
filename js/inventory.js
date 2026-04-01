/* inventory.js */
let currentPage = 1;
let allProductsForTx = [];

document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;
  buildAppShell('inventory', 'Inventory');
  await loadProducts();
  await loadTransactions();
  bindEvents();
});

async function loadProducts() {
  allProductsForTx = await api.get('/products');
  const sel = document.getElementById('txProduct');
  allProductsForTx.forEach(p => {
    sel.insertAdjacentHTML('beforeend', `<option value="${p.id}" data-qty="${p.quantity}">[${p.sku}] ${p.name} (Stock: ${p.quantity})</option>`);
  });
  sel.addEventListener('change', updateStockInfo);
}

function updateStockInfo() {
  const sel  = document.getElementById('txProduct');
  const opt  = sel.selectedOptions[0];
  const qty  = opt?.dataset.qty;
  const info = document.getElementById('stockInfo');
  if (qty !== undefined && opt.value) {
    info.innerHTML = `Current stock: <strong style="color:${qty<=0?'var(--danger)':'var(--success)'}">${qty} units</strong>`;
  } else {
    info.innerHTML = '';
  }
}

async function loadTransactions(page = 1) {
  currentPage = page;
  try {
    const data = await api.get(`/inventory?page=${page}&limit=15`);
    renderTable(data.data);
    renderPagination(data.total, data.page, data.limit);
    document.getElementById('txCount').textContent = `Total: ${data.total} transactions`;

    // Low stock banner
    const lowStock = await api.get('/inventory/low-stock');
    const banner = document.getElementById('lowStockBanner');
    if (lowStock.length > 0) {
      banner.innerHTML = `<div class="alert alert-warning" style="margin-bottom:1rem;">
        ⚠️ <strong>${lowStock.length} product(s)</strong> are at or below reorder level: 
        ${lowStock.slice(0,3).map(p=>`<em>${p.name}</em>`).join(', ')}${lowStock.length>3?` and ${lowStock.length-3} more`:''}
      </div>`;
    } else banner.innerHTML = '';
  } catch (e) { showToast(e.message, 'error'); }
}

function renderTable(txs) {
  const tbody = document.getElementById('txTable');
  if (!txs.length) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">🔄</div><p>No transactions recorded yet</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML = txs.map(t => `
    <tr>
      <td style="font-size:.8rem;color:var(--text-muted);">${formatDate(t.created_at)}</td>
      <td class="td-mono">${t.sku}</td>
      <td class="td-primary">${t.product_name}</td>
      <td><span class="badge ${t.type==='IN'?'badge-success':'badge-danger'}">${t.type==='IN'?'▲ IN':'▼ OUT'}</span></td>
      <td><strong>${t.quantity}</strong></td>
      <td style="color:var(--text-muted);font-size:.82rem;">${t.reference||'—'}</td>
      <td style="color:var(--text-muted);font-size:.82rem;max-width:160px;overflow:hidden;text-overflow:ellipsis;">${t.notes||'—'}</td>
      <td style="font-size:.8rem;color:var(--text-muted);">${t.performed_by_name||'System'}</td>
    </tr>`).join('');
}

function renderPagination(total, page, limit) {
  const pages = Math.ceil(total / limit);
  const el = document.getElementById('pagination');
  if (pages <= 1) { el.innerHTML = ''; return; }
  let html = '';
  for (let i = 1; i <= pages; i++) {
    html += `<button class="page-btn ${i===page?'active':''}" onclick="loadTransactions(${i})">${i}</button>`;
  }
  html += `<span class="page-info">Page ${page} of ${pages}</span>`;
  el.innerHTML = html;
}

function bindEvents() {
  document.getElementById('btnIn').addEventListener('click', () => openTxModal('IN'));
  document.getElementById('btnOut').addEventListener('click', () => openTxModal('OUT'));
  document.getElementById('txForm').addEventListener('submit', saveTx);
}

function openTxModal(type) {
  document.getElementById('txType').value = type;
  document.getElementById('txModalTitle').textContent = type === 'IN' ? '➕ Record Stock IN' : '➖ Record Stock OUT';
  document.getElementById('txSaveBtn').className = `btn ${type==='IN'?'btn-success':'btn-danger'}`;
  document.getElementById('txProduct').value = '';
  document.getElementById('txQty').value = '';
  document.getElementById('txRef').value = '';
  document.getElementById('txNotes').value = '';
  document.getElementById('stockInfo').innerHTML = '';
  document.getElementById('txModal').classList.add('open');
}

function closeTxModal() {
  document.getElementById('txModal').classList.remove('open');
}

async function saveTx(e) {
  e.preventDefault();
  const type = document.getElementById('txType').value;
  const payload = {
    product_id: parseInt(document.getElementById('txProduct').value),
    quantity:   parseInt(document.getElementById('txQty').value),
    reference:  document.getElementById('txRef').value.trim() || null,
    notes:      document.getElementById('txNotes').value.trim() || null,
  };
  try {
    await api.post(`/inventory/${type.toLowerCase()}`, payload);
    showToast(`Stock ${type} recorded successfully`, 'success');
    closeTxModal();
    // Reload product list so stock counts are fresh
    document.getElementById('txProduct').innerHTML = '<option value="">— Select Product —</option>';
    await loadProducts();
    await loadTransactions(1);
  } catch (e) { showToast(e.message, 'error'); }
}

window.closeTxModal    = closeTxModal;
window.loadTransactions = loadTransactions;
