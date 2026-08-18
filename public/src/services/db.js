// ============================================================================
// db.js — IndexedDB offline-first local storage layer.
//
// Stores:
//   session        — current logged-in user + auth token
//   users          — cached user directory (for manager/admin views, offline)
//   weeklyReports  — WeeklyReports rows (local + synced), keyed by ReportID
//   activities     — Activities rows (local + synced), keyed by ActivityID.
//                     Each row carries `_syncStatus`: 'synced' | 'pending' | 'syncing' | 'error'
//   farmerVisits, farmPlots, trainings, trainingParticipants, supplierVisits,
//   actionPlans    — detail rows keyed by their own ID, linked via ActivityID/ReportID
//   photos         — photo blobs (as dataURL) + metadata, keyed by PhotoID
//   farmers, suppliers — master data caches
//   meta           — small key/value config cache (categories, regions, etc.)
//   outbox         — queue of pending sync operations, processed by sync.js
//   syncHistory    — log of sync runs for the Sync Status screen
//   auditLog       — local audit trail
// ============================================================================

const DB_NAME = 'AgronomistWeeklyReportDB';
const DB_VERSION = 1;
let _db = null;

function open() {
  return new Promise((resolve, reject) => {
    if (_db) return resolve(_db);
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      const stores = [
        ['session', 'key'],
        ['users', 'UserID'],
        ['weeklyReports', 'ReportID'],
        ['activities', 'ActivityID'],
        ['farmerVisits', 'VisitID'],
        ['farmPlots', 'PlotID'],
        ['trainings', 'TrainingID'],
        ['trainingParticipants', 'ParticipantID'],
        ['supplierVisits', 'SupplierVisitID'],
        ['actionPlans', 'ActionID'],
        ['photos', 'PhotoID'],
        ['farmers', 'FarmerID'],
        ['suppliers', 'SupplierID'],
        ['meta', 'key'],
        ['outbox', 'id'],
        ['syncHistory', 'id'],
        ['auditLog', 'id'],
      ];
      stores.forEach(([name, keyPath]) => {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath });
      });
    };
    req.onsuccess = (e) => { _db = e.target.result; resolve(_db); };
    req.onerror = (e) => reject(e.target.error);
  });
}

function tx(storeName, mode = 'readonly') {
  return open().then((db) => db.transaction(storeName, mode).objectStore(storeName));
}

export function put(storeName, value) {
  return tx(storeName, 'readwrite').then((store) => new Promise((resolve, reject) => {
    const r = store.put(value);
    r.onsuccess = () => resolve(value);
    r.onerror = (e) => reject(e.target.error);
  }));
}

export function bulkPut(storeName, values) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(storeName, 'readwrite');
    const store = t.objectStore(storeName);
    (values || []).forEach((v) => store.put(v));
    t.oncomplete = () => resolve((values || []).length);
    t.onerror = (e) => reject(e.target.error);
  }));
}

export function get(storeName, key) {
  return tx(storeName).then((store) => new Promise((resolve, reject) => {
    const r = store.get(key);
    r.onsuccess = () => resolve(r.result || null);
    r.onerror = (e) => reject(e.target.error);
  }));
}

export function getAll(storeName) {
  return tx(storeName).then((store) => new Promise((resolve, reject) => {
    const r = store.getAll();
    r.onsuccess = () => resolve(r.result || []);
    r.onerror = (e) => reject(e.target.error);
  }));
}

export function del(storeName, key) {
  return tx(storeName, 'readwrite').then((store) => new Promise((resolve, reject) => {
    const r = store.delete(key);
    r.onsuccess = () => resolve(true);
    r.onerror = (e) => reject(e.target.error);
  }));
}

export function clearStore(storeName) {
  return tx(storeName, 'readwrite').then((store) => new Promise((resolve, reject) => {
    const r = store.clear();
    r.onsuccess = () => resolve(true);
    r.onerror = (e) => reject(e.target.error);
  }));
}

export function count(storeName) {
  return tx(storeName).then((store) => new Promise((resolve, reject) => {
    const r = store.count();
    r.onsuccess = () => resolve(r.result || 0);
    r.onerror = (e) => reject(e.target.error);
  }));
}

export async function getMeta(key, fallback = null) {
  const rec = await get('meta', key);
  return rec ? rec.value : fallback;
}
export async function setMeta(key, value) {
  return put('meta', { key, value });
}

export async function logAudit(user, action, entity, entityId, details = '') {
  const rec = {
    id: `AUD_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    ts: new Date().toISOString(),
    user: user ? `${user.Name} (${user.Role})` : 'system',
    action, entity, entityId, details,
  };
  return put('auditLog', rec);
}

// ---- Outbox helpers (queue of pending create/update operations for sync.js) ----
export async function enqueueOutbox(entry) {
  const rec = {
    id: `OUT_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    attempts: 0,
    ...entry, // { entity, op, payload }
  };
  return put('outbox', rec);
}
export async function getOutbox() { return getAll('outbox'); }
export async function removeFromOutbox(id) { return del('outbox', id); }

export async function addSyncHistory(entry) { return put('syncHistory', entry); }
export async function getSyncHistory(limit = 30) {
  const rows = await getAll('syncHistory');
  return rows.sort((a, b) => (b.ts || '').localeCompare(a.ts || '')).slice(0, limit);
}

export const DB = {
  open, put, bulkPut, get, getAll, del, clearStore, count,
  getMeta, setMeta, logAudit,
  enqueueOutbox, getOutbox, removeFromOutbox,
  addSyncHistory, getSyncHistory,
};
