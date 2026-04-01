/* suppliers.js */
document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;
  buildAppShell('suppliers', 'Suppliers');
  await loadSuppliers();
  document.getElementById('addSupplierBtn').addEventListener('click', () => openSupModal());
  document.getElementById('supplierForm').addEventListener('submit', saveSupplier);
});

async function loadSuppliers() {
  try {
    const suppliers = await api.get('/suppliers');
    const tbody = document.getElementById('supplierTable');
    if (!suppliers.length) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">🏭</div><p>No suppliers added yet</p></div></td></tr>`;
      return;
    }
    tbody.innerHTML = suppliers.map((s, i) => `
      <tr>
        <td style="color:var(--text-muted);">${i+1}</td>
        <td class="td-primary">${s.name}</td>
        <td>${s.contact || '—'}</td>
        <td>${s.phone  || '—'}</td>
        <td style="color:var(--info);">${s.email   || '—'}</td>
        <td style="max-width:200px;font-size:.82rem;color:var(--text-muted);">${s.address || '—'}</td>
        <td>
          <div style="display:flex;gap:.4rem;">
            <button class="btn btn-sm btn-secondary" onclick="editSupplier(${s.id})">✏️</button>
            <button class="btn btn-sm btn-danger"    onclick="deleteSupplier(${s.id},'${s.name.replace(/'/g,"\\'")}')">🗑️</button>
          </div>
        </td>
      </tr>`).join('');
  } catch (e) { showToast(e.message, 'error'); }
}

function openSupModal(sup = null) {
  document.getElementById('supModalTitle').textContent = sup ? 'Edit Supplier' : 'Add Supplier';
  document.getElementById('supId').value      = sup?.id || '';
  document.getElementById('supName').value    = sup?.name || '';
  document.getElementById('supContact').value = sup?.contact || '';
  document.getElementById('supPhone').value   = sup?.phone || '';
  document.getElementById('supEmail').value   = sup?.email || '';
  document.getElementById('supAddress').value = sup?.address || '';
  document.getElementById('supplierModal').classList.add('open');
}

function closeSupModal() {
  document.getElementById('supplierModal').classList.remove('open');
}

async function editSupplier(id) {
  try {
    const s = await api.get(`/suppliers/${id}`);
    openSupModal(s);
  } catch (e) { showToast(e.message, 'error'); }
}

async function deleteSupplier(id, name) {
  const ok = await confirmDialog(`Delete supplier "<strong>${name}</strong>"?`);
  if (!ok) return;
  try {
    await api.delete(`/suppliers/${id}`);
    showToast('Supplier deleted');
    await loadSuppliers();
  } catch (e) { showToast(e.message, 'error'); }
}

async function saveSupplier(e) {
  e.preventDefault();
  const id = document.getElementById('supId').value;
  const payload = {
    name:    document.getElementById('supName').value.trim(),
    contact: document.getElementById('supContact').value.trim(),
    phone:   document.getElementById('supPhone').value.trim(),
    email:   document.getElementById('supEmail').value.trim(),
    address: document.getElementById('supAddress').value.trim(),
  };
  try {
    if (id) { await api.put(`/suppliers/${id}`, payload); showToast('Supplier updated'); }
    else    { await api.post('/suppliers', payload);       showToast('Supplier added'); }
    closeSupModal();
    await loadSuppliers();
  } catch (e) { showToast(e.message, 'error'); }
}

window.closeSupModal   = closeSupModal;
window.editSupplier    = editSupplier;
window.deleteSupplier  = deleteSupplier;
