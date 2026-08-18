// ============================================================================
// sync.js — offline-first synchronization engine.
//
// Every write in this app (activity save, farmer visit, training, supplier
// visit, photo, report submit) is written to IndexedDB FIRST (so it is never
// lost even with zero connectivity), then queued in the `outbox` store. This
// module drains the outbox whenever the browser reports `online`, on an
// interval, and on demand (Sync Status button).
//
// Sync states surfaced to the UI: online | offline | syncing | synced | sync_error
// ============================================================================

import { DB } from './db.js';
import { Api } from './api.js';

const listeners = new Set();
let state = navigator.onLine ? 'online' : 'offline';
let syncing = false;

export function onSyncStateChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function setState(next) {
  state = next;
  listeners.forEach((fn) => { try { fn(state); } catch (_) {} });
}

export function getSyncState() { return state; }

export async function getPendingCount() {
  const outbox = await DB.getOutbox();
  return outbox.length;
}

async function processOne(entry) {
  const { entity, op, payload } = entry;
  switch (entity) {
    case 'activity': return Api.upsertActivity(payload);
    case 'report': return Api.upsertReport(payload);
    case 'farmer': return Api.upsertFarmer(payload);
    case 'supplier': return Api.upsertSupplier(payload);
    case 'photo': return Api.uploadPhoto(payload);
    case 'submitReport': return Api.submitReport(payload.reportId);
    default: throw new Error(`Unknown outbox entity: ${entity}`);
  }
}

export async function syncNow() {
  if (syncing) return { ok: false, reason: 'already-syncing' };
  if (!navigator.onLine) {
    setState('offline');
    return { ok: false, reason: 'offline' };
  }
  syncing = true;
  setState('syncing');
  const outbox = await DB.getOutbox();
  let succeeded = 0;
  let failed = 0;

  for (const entry of outbox) {
    try {
      await processOne(entry);
      await DB.removeFromOutbox(entry.id);
      succeeded++;
    } catch (e) {
      failed++;
      entry.attempts = (entry.attempts || 0) + 1;
      entry.lastError = e.message;
      await DB.put('outbox', entry);
      // Network-level failures (offline mid-sync) should stop the run rather
      // than burn through retries; server validation errors should not block
      // other queued items.
      if (e.offline) break;
    }
  }

  await DB.addSyncHistory({
    id: `SYNC_${Date.now()}`,
    ts: new Date().toISOString(),
    succeeded, failed, totalAttempted: outbox.length,
  });

  syncing = false;
  const remaining = await getPendingCount();
  if (failed > 0 && remaining > 0) setState('sync_error');
  else setState('synced');
  return { ok: failed === 0, succeeded, failed };
}

export function initSyncEngine() {
  window.addEventListener('online', () => { setState('online'); syncNow(); });
  window.addEventListener('offline', () => setState('offline'));
  // Periodic background retry every 60s while online and items are queued.
  setInterval(async () => {
    if (navigator.onLine) {
      const pending = await getPendingCount();
      if (pending > 0) syncNow();
    }
  }, 60000);
}
