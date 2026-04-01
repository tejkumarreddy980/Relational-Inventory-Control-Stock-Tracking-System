/* api.js — Centralized fetch helper with JWT auth */
const API_BASE = (window.location.protocol === 'file:' || !window.location.host) ? 'http://localhost:3000/api' : '/api';

const api = {
  _token() {
    return localStorage.getItem('inv_token') || '';
  },

  _headers() {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this._token()}`
    };
  },

  async _request(method, endpoint, body = null) {
    const opts = { method, headers: this._headers() };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(`${API_BASE}${endpoint}`, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) {
        localStorage.removeItem('inv_token');
        localStorage.removeItem('inv_user');
        window.location.href = 'index.html';
        return;
      }
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  },

  get(endpoint)         { return this._request('GET', endpoint); },
  post(endpoint, body)  { return this._request('POST', endpoint, body); },
  put(endpoint, body)   { return this._request('PUT', endpoint, body); },
  delete(endpoint)      { return this._request('DELETE', endpoint); },
};

window.api = api;
