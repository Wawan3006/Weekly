// ============================================================================
// useOnlineStatus.js — tiny reactive online/offline + sync-state indicator
// helper, rendered as the "Sync Status" pill required by Section 3 & 18.
// ============================================================================
import { getSyncState, onSyncStateChange, getPendingCount, syncNow } from '../services/sync.js';

const LABELS = {
  online: 'Online', offline: 'Offline', syncing: 'Syncing…',
  synced: 'Synced', sync_error: 'Sync Error',
};

export function renderSyncPill(container) {
  async function render() {
    const state = getSyncState();
    const pending = await getPendingCount();
    container.innerHTML = '';
    const pill = document.createElement('span');
    pill.className = `sync-pill sync-${state}`;
    pill.innerHTML = `<span class="dot"></span> ${LABELS[state] || state}${pending ? ` (${pending} pending)` : ''}`;
    pill.style.cursor = 'pointer';
    pill.title = 'Tap to sync now';
    pill.onclick = () => syncNow().then(render);
    container.appendChild(pill);
  }
  render();
  onSyncStateChange(render);
  return render;
}
