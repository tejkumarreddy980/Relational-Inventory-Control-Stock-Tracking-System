/* app.js — Sidebar navigation + shared UI utilities */

// ── Toast notifications ─────────────────────────────
function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || ''}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3800);
}

// ── Confirm dialog ──────────────────────────────────
function confirmDialog(message) {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay open';
    overlay.innerHTML = `
      <div class="modal" style="max-width:380px;">
        <div class="modal-header"><h3>⚠️ Confirm</h3></div>
        <p style="color:var(--text-secondary);margin-bottom:1rem;">${message}</p>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="cancelBtn">Cancel</button>
          <button class="btn btn-danger"    id="confirmBtn">Confirm</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('#cancelBtn').onclick  = () => { overlay.remove(); resolve(false); };
    overlay.querySelector('#confirmBtn').onclick = () => { overlay.remove(); resolve(true); };
  });
}

// ── Currency formatter ──────────────────────────────
function formatCurrency(val) {
  return '₹' + parseFloat(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
}

// ── Date formatter ──────────────────────────────────
function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

// ── Build sidebar & topbar ──────────────────────────
function buildAppShell(pageId, pageTitle) {
  const user = JSON.parse(localStorage.getItem('inv_user') || '{}');
  const initials = (user.full_name || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0,2);

  const navItems = [
    { id: 'dashboard',  icon: '📊', label: 'Dashboard',    href: 'dashboard.html' },
    { id: 'products',   icon: '📦', label: 'Products',      href: 'products.html' },
    { id: 'inventory',  icon: '🔄', label: 'Inventory',     href: 'inventory.html' },
    { id: 'suppliers',  icon: '🏭', label: 'Suppliers',     href: 'suppliers.html' },
    { id: 'orders',     icon: '🛒', label: 'Purchase Orders',href: 'orders.html' },
    { id: 'reports',    icon: '📈', label: 'Reports',       href: 'reports.html' },
  ];

  const navHTML = navItems.map(n => `
    <a href="${n.href}" class="nav-item ${pageId === n.id ? 'active' : ''}">
      <span class="nav-icon">${n.icon}</span>
      <span>${n.label}</span>
    </a>`).join('');

  // Sidebar
  document.getElementById('sidebarSlot').innerHTML = `
    <div class="sidebar-logo">
      <div class="logo-icon">📦</div>
      <div class="logo-text">
        <h2>InvControl</h2>
        <span>Stock Tracking System</span>
      </div>
    </div>
    <nav class="sidebar-nav">
      <div class="nav-section-label">Main Menu</div>
      ${navHTML}
    </nav>
    <div class="sidebar-footer">
      <button class="nav-item btn-danger" onclick="logout()" style="color:var(--danger);background:var(--danger-bg);border:1px solid rgba(255,77,109,0.2);">
        <span class="nav-icon">🚪</span><span>Logout</span>
      </button>
    </div>`;

  // Topbar
  document.getElementById('topbarSlot').innerHTML = `
    <div class="topbar-left">
      <h1>${pageTitle}</h1>
    </div>
    <div class="topbar-right">
      <div class="user-badge">
        <div class="user-avatar">${initials}</div>
        <span>${user.full_name || 'User'}</span>
      </div>
    </div>`;
}

window.showToast     = showToast;
window.confirmDialog = confirmDialog;
window.formatCurrency = formatCurrency;
window.formatDate    = formatDate;
window.buildAppShell = buildAppShell;
