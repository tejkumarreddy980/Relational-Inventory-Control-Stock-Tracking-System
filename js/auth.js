/* auth.js — login / logout / auth guard */

function initAuth() {
  const form = document.getElementById('loginForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type=submit]');
    const errEl = document.getElementById('loginError');
    errEl.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Signing in…';

    try {
      const apiHost = (window.location.protocol === 'file:' || !window.location.host) ? 'http://localhost:3000' : '';
      const response = await fetch(`${apiHost}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: document.getElementById('username').value.trim(),
          password: document.getElementById('password').value
        })
      });

      const data = await response.json().catch(() => ({}));

      if (data.token) {
        localStorage.setItem('inv_token', data.token);
        localStorage.setItem('inv_user', JSON.stringify(data.user));
        window.location.href = 'dashboard.html';
      } else {
        errEl.textContent = data.error || 'Login failed';
        btn.disabled = false;
        btn.textContent = 'Sign In';
      }
    } catch (err) {
      console.error(err);
      errEl.textContent = 'Cannot reach backend server at http://localhost:3000. Is Node.js running?';
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
  });
}

function requireAuth() {
  const token = localStorage.getItem('inv_token');
  if (!token) {
    window.location.href = 'index.html';
    return null;
  }
  try {
    // Decode JWT payload (no verify, just parse for display)
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (payload.exp * 1000 < Date.now()) {
      localStorage.removeItem('inv_token');
      localStorage.removeItem('inv_user');
      window.location.href = 'index.html';
      return null;
    }
    return payload;
  } catch {
    return JSON.parse(localStorage.getItem('inv_user') || 'null');
  }
}

function logout() {
  localStorage.removeItem('inv_token');
  localStorage.removeItem('inv_user');
  window.location.href = 'index.html';
}

window.initAuth    = initAuth;
window.requireAuth = requireAuth;
window.logout      = logout;
