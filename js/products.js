/* products.js */
let allProducts = [], categories = [], suppliers = [];

document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;
  buildAppShell('products', 'Products');
  await loadDropdowns();
  await loadProducts();
  bindEvents();
});

async function loadDropdowns() {
  [categories, suppliers] = await Promise.all([
    api.get('/categories'),
    api.get('/suppliers')
  ]);

  const catFilter = document.getElementById('catFilter');
  categories.forEach(c => {
    catFilter.insertAdjacentHTML('beforeend', `<option value="${c.id}">${c.name}</option>`);
    document.getElementById('pcat').insertAdjacentHTML('beforeend', `<option value="${c.id}">${c.name}</option>`);
  });
  suppliers.forEach(s => {
    document.getElementById('psup').insertAdjacentHTML('beforeend', `<option value="${s.id}">${s.name}</option>`);
  });
}

async function loadProducts() {
  const search = document.getElementById('searchInput').value.trim();
  const cat    = document.getElementById('catFilter').value;
  let endpoint = '/products';
  const params = [];
  if (search) params.push(`search=${encodeURIComponent(search)}`);
  if (cat)    params.push(`category_id=${cat}`);
  if (params.length) endpoint += '?' + params.join('&');

  try {
    allProducts = await api.get(endpoint);
    renderTable(allProducts);
  } catch (e) { showToast(e.message, 'error'); }
}

function renderTable(products) {
  const tbody = document.getElementById('productTable');
  document.getElementById('productCount').textContent = `${products.length} products`;

  if (!products.length) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">📦</div><p>No products found</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = products.map(p => {
    const isLow = p.quantity <= p.reorder_level;
    const statusBadge = p.quantity === 0
      ? `<span class="badge badge-danger">Out of Stock</span>`
      : isLow
        ? `<span class="badge badge-warning">Low Stock</span>`
        : `<span class="badge badge-success">In Stock</span>`;
    return `
      <tr>
        <td class="td-mono">${p.sku}</td>
        <td class="td-primary">${p.name}</td>
        <td>${p.category_name || '—'}</td>
        <td>${p.supplier_name || '—'}</td>
        <td><strong style="color:${p.quantity===0?'var(--danger)':isLow?'var(--warning)':'var(--success)'}">${p.quantity}</strong> <small style="color:var(--text-muted)">${p.unit}</small></td>
        <td>${formatCurrency(p.unit_price)}</td>
        <td>${statusBadge}</td>
        <td>
          <div style="display:flex;gap:.4rem;">
            <button class="btn btn-sm btn-secondary" onclick="editProduct(${p.id})">✏️</button>
            <button class="btn btn-sm btn-danger"    onclick="deleteProduct(${p.id},'${p.name.replace(/'/g,"\\'")}')">🗑️</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function bindEvents() {
  let searchTimer;
  document.getElementById('searchInput').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadProducts, 350);
  });
  document.getElementById('catFilter').addEventListener('change', loadProducts);

  document.getElementById('addProductBtn').addEventListener('click', () => openModal());
  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('cancelModal').addEventListener('click', closeModal);
  document.getElementById('productModal').addEventListener('click', e => { if (e.target.id === 'productModal') closeModal(); });
  document.getElementById('productForm').addEventListener('submit', saveProduct);
}

function openModal(product = null) {
  document.getElementById('modalTitle').textContent = product ? 'Edit Product' : 'Add Product';
  document.getElementById('productId').value  = product?.id || '';
  document.getElementById('sku').value        = product?.sku || '';
  document.getElementById('pname').value      = product?.name || '';
  document.getElementById('pdesc').value      = product?.description || '';
  document.getElementById('unit').value       = product?.unit || 'pcs';
  document.getElementById('pqty').value       = product?.quantity ?? 0;
  document.getElementById('preorder').value   = product?.reorder_level ?? 10;
  document.getElementById('pprice').value     = product?.unit_price ?? 0;
  document.getElementById('pcat').value       = product?.category_id || '';
  document.getElementById('psup').value       = product?.supplier_id || '';
  document.getElementById('productModal').classList.add('open');
}

function closeModal() {
  document.getElementById('productModal').classList.remove('open');
}

async function editProduct(id) {
  try {
    const p = await api.get(`/products/${id}`);
    openModal(p);
  } catch (e) { showToast(e.message, 'error'); }
}

async function deleteProduct(id, name) {
  const ok = await confirmDialog(`Delete product "<strong>${name}</strong>"? This cannot be undone.`);
  if (!ok) return;
  try {
    await api.delete(`/products/${id}`);
    showToast('Product deleted');
    await loadProducts();
  } catch (e) { showToast(e.message, 'error'); }
}

async function saveProduct(e) {
  e.preventDefault();
  const id = document.getElementById('productId').value;
  const payload = {
    sku:           document.getElementById('sku').value.trim(),
    name:          document.getElementById('pname').value.trim(),
    description:   document.getElementById('pdesc').value.trim(),
    unit:          document.getElementById('unit').value.trim(),
    category_id:   document.getElementById('pcat').value || null,
    supplier_id:   document.getElementById('psup').value || null,
    quantity:      parseInt(document.getElementById('pqty').value) || 0,
    reorder_level: parseInt(document.getElementById('preorder').value) || 10,
    unit_price:    parseFloat(document.getElementById('pprice').value) || 0,
  };
  try {
    if (id) {
      await api.put(`/products/${id}`, payload);
      showToast('Product updated');
    } else {
      await api.post('/products', payload);
      showToast('Product created');
    }
    closeModal();
    await loadProducts();
  } catch (e) { showToast(e.message, 'error'); }
}

window.editProduct   = editProduct;
window.deleteProduct = deleteProduct;
