// ============================================================================
// api.js — thin client for the Netlify Functions backend (see
// netlify/functions/*.js). Every call goes through /api/* which netlify.toml
// redirects to /.netlify/functions/*. No secrets ever live in this file or
// anywhere in frontend code — auth uses a bearer session token only.
//
// All calls degrade gracefully: if the network is unavailable, callers should
// catch the rejected promise and fall back to local (IndexedDB) state — see
// sync.js for how queued writes are retried once connectivity returns.
// ============================================================================

import { DB } from './db.js';

const BASE = '/api';

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const session = await DB.get('session', 'current');
    if (session && session.token) headers.Authorization = `Bearer ${session.token}`;
  }
  const resp = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await resp.json(); } catch (_) { /* no body */ }
  if (!resp.ok) {
    const err = new Error((data && data.error) || `Request failed (${resp.status})`);
    err.status = resp.status;
    err.offline = !!(data && data.offline);
    throw err;
  }
  return data;
}

export const Api = {
  login: (email, password) => request('/login', { method: 'POST', body: { email, password }, auth: false }),

  getBootstrap: () => request('/bootstrap'),

  listReports: (params = {}) => request(`/reports?${new URLSearchParams(params)}`),
  getReport: (reportId) => request(`/reports/${reportId}`),
  upsertReport: (report) => request('/reports', { method: 'POST', body: report }),
  submitReport: (reportId) => request(`/reports/${reportId}/submit`, { method: 'POST' }),
  reviewReport: (reportId, decision, comment) =>
    request(`/reports/${reportId}/review`, { method: 'POST', body: { decision, comment } }),

  listActivities: (params = {}) => request(`/activities?${new URLSearchParams(params)}`),
  upsertActivity: (activity) => request('/activities', { method: 'POST', body: activity }),

  upsertFarmer: (farmer) => request('/farmers', { method: 'POST', body: farmer }),
  listFarmers: () => request('/farmers'),

  upsertSupplier: (supplier) => request('/suppliers', { method: 'POST', body: supplier }),
  listSuppliers: () => request('/suppliers'),

  uploadPhoto: (photo) => request('/photos', { method: 'POST', body: photo }),

  sendReportEmail: (reportId) => request('/send-report-email', { method: 'POST', body: { reportId } }),

  exportData: (type, params = {}) => request(`/export/${type}?${new URLSearchParams(params)}`),

  adminSaveConfig: (config) => request('/admin/config', { method: 'POST', body: config }),
};
