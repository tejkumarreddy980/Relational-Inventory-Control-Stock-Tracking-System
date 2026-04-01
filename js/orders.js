/* orders.js */
let productsForOrder  = [];
let currentStatusId   = null;
let orderItemCount    = 0;

document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;
  buildAppShell('orders', 'Purchase Orders');
  await loadOrders();
  await loadDropdownData();
  document.getElementById('newOrderBtn').addEventListener('click', openOrderModal);
  document.getElementById('addItemBtn').addEventListener('click', addItemRow);
  document.getElementById('orderForm').addEventListener('submit', createOrder);
});

async function loadOrders() {
  try {
    const orders = await api.get('/orders');
    const tbody  = document.getElementById('ordersTable');
    if (!orders.length) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">🛒</div><p>No purchase orders yet</p></div></td></tr>`;
      return;
    }
    const statusBadge = {
      pending:   'badge-warning',
      approved:  'badge-info',
      received:  'badge-success',
      cancelled: 'badge-danger'
    };
    tbody.innerHTML = orders.map(o => `
      <tr>
        <td class="td-mono">${o.po_number}</td>
        <td class="td-primary">${o.supplier_name || '—'}</td>
        <td><span class="badge ${statusBadge[o.status] || 'badge-muted'}">${o.status.toUpperCase()}</span></td>
        <td>${formatCurrency(o.total_amount)}</td>
        <td style="font-size:.82rem;color:var(--text-muted);">${o.created_by_name || '—'}</td>
        <td style="font-size:.8rem;color:var(--text-muted);">${formatDate(o.created_at)}</td>
        <td>
          <button class="btn btn-sm btn-secondary" onclick="openStatusModal(${o.id},'${o.po_number}','${o.status}')">🔄 Status</button>
        </td>
      </tr>`).join('');
  } catch (e) { showToast(e.message, 'error'); }
}

async function loadDropdownData() {
  const [suppliers, products] = await Promise.all([
    api.get('/suppliers'),
    api.get('/products')
  ]);
  productsForOrder = products;
  const sel = document.getElementById('orderSupplier');
  suppliers.forEach(s => sel.insertAdjacentHTML('beforeend', `<option value="${s.id}">${s.name}</option>`));
}

function openOrderModal() {
  orderItemCount = 0;
  document.getElementById('orderItems').innerHTML = '';
  document.getElementById('orderSupplier').value = '';
  document.getElementById('orderNotes').value    = '';
  document.getElementById('orderTotal').textContent = '₹0.00';
  addItemRow(); // start with one empty row
  document.getElementById('orderModal').classList.add('open');
}

function closeOrderModal() {
  document.getElementById('orderModal').classList.remove('open');
}

function addItemRow() {
  const idx = orderItemCount++;
  const opts = productsForOrder.map(p =>
    `<option value="${p.id}" data-price="${p.unit_price}">[${p.sku}] ${p.name}</option>`
  ).join('');
  const row = document.createElement('div');
  row.id = `item-row-${idx}`;
  row.style.cssText = 'display:grid;grid-template-columns:2fr 1fr 1.2fr auto;gap:.6rem;margin-bottom:.5rem;align-items:center;';
  row.innerHTML = `
    <select class="form-control" id="ip-${idx}" onchange="fillPrice(${idx})" style="height:38px;">
      <option value="">— Select Product —</option>
      ${opts}
    </select>
    <input class="form-control" id="iq-${idx}" type="number" min="1" value="1" placeholder="Qty" oninput="recalcTotal()" style="height:38px;">
    <input class="form-control" id="ipr-${idx}" type="number" min="0" step="0.01" value="0" placeholder="Price" oninput="recalcTotal()" style="height:38px;">
    <button type="button" class="btn btn-danger btn-icon" onclick="removeItemRow(${idx})">✕</button>`;
  document.getElementById('orderItems').appendChild(row);
}

function removeItemRow(idx) {
  document.getElementById(`item-row-${idx}`)?.remove();
  recalcTotal();
}

function fillPrice(idx) {
  const sel = document.getElementById(`ip-${idx}`);
  const opt = sel.selectedOptions[0];
  if (opt?.dataset.price) {
    document.getElementById(`ipr-${idx}`).value = opt.dataset.price;
    recalcTotal();
  }
}

function recalcTotal() {
  let total = 0;
  document.querySelectorAll('[id^="iq-"]').forEach(qEl => {
    const idx = qEl.id.split('-')[1];
    const q   = parseFloat(qEl.value) || 0;
    const p   = parseFloat(document.getElementById(`ipr-${idx}`)?.value) || 0;
    total += q * p;
  });
  document.getElementById('orderTotal').textContent = formatCurrency(total);
}

async function createOrder(e) {
  e.preventDefault();
  const items = [];
  document.querySelectorAll('[id^="ip-"]').forEach(sel => {
    const idx = sel.id.split('-')[1];
    if (!sel.value) return;
    items.push({
      product_id: parseInt(sel.value),
      quantity:   parseInt(document.getElementById(`iq-${idx}`).value) || 0,
      unit_price: parseFloat(document.getElementById(`ipr-${idx}`).value) || 0
    });
  });
  if (!items.length) { showToast('Add at least one product to the order', 'warning'); return; }
  try {
    await api.post('/orders', {
      supplier_id: document.getElementById('orderSupplier').value || null,
      notes:       document.getElementById('orderNotes').value.trim(),
      items
    });
    showToast('Purchase order created! 🎉');
    closeOrderModal();
    await loadOrders();
  } catch (e) { showToast(e.message, 'error'); }
}

function openStatusModal(id, poNum, currentStatus) {
  currentStatusId = id;
  document.getElementById('statusPoNum').textContent = poNum;
  document.getElementById('newStatus').value = currentStatus;
  document.getElementById('statusModal').classList.add('open');
}

function closeStatusModal() {
  document.getElementById('statusModal').classList.remove('open');
}

async function saveStatus() {
  try {
    const status = document.getElementById('newStatus').value;
    await api.put(`/orders/${currentStatusId}/status`, { status });
    showToast(`Order updated to ${status.toUpperCase()}`);
    closeStatusModal();
    await loadOrders();
  } catch (e) { showToast(e.message, 'error'); }
}

window.closeOrderModal  = closeOrderModal;
window.closeStatusModal = closeStatusModal;
window.saveStatus       = saveStatus;
window.openStatusModal  = openStatusModal;
window.addItemRow       = addItemRow;
window.removeItemRow    = removeItemRow;
window.fillPrice        = fillPrice;
window.recalcTotal      = recalcTotal;
