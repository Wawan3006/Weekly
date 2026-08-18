// ============================================================================
// profilePage.js — Profile + Sync Status detail screen (Section 18).
// ============================================================================
import { getCurrentUser, logout } from '../services/auth.js';
import { DB } from '../services/db.js';
import { getSyncState, syncNow, getPendingCount } from '../services/sync.js';
import { fmtDateTime, toast } from '../utils/utils.js';
import { renderSyncPill } from '../hooks/useOnlineStatus.js';

export async function renderProfilePage(container, navigate) {
  const user = getCurrentUser();
  const history = await DB.getSyncHistory(10);
  const pending = await getPendingCount();

  container.innerHTML = `
    <div class="card text-center">
      <div style="font-size:2.4rem;">👤</div>
      <h3 class="mb-0">${user.Name}</h3>
      <div class="muted">${user.Email}</div>
      <div class="muted">${user.Role.charAt(0).toUpperCase() + user.Role.slice(1)} · ${user.Region || ''}</div>
    </div>

    <div class="section-title">Sync Status</div>
    <div class="card">
      <div id="syncPillProfile" class="mb-0"></div>
      <p class="mt-2 muted">${pending} item(s) waiting to sync.</p>
      <button class="btn btn-primary btn-sm" id="syncNowBtn">🔄 Sync Now</button>
      <div class="mt-4">
        <h4>Recent Sync History</h4>
        ${history.length ? `<table><thead><tr><th>Time</th><th>Succeeded</th><th>Failed</th></tr></thead><tbody>
          ${history.map((h) => `<tr><td>${fmtDateTime(h.ts)}</td><td>${h.succeeded}</td><td>${h.failed}</td></tr>`).join('')}
        </tbody></table>` : '<p class="muted">No sync runs yet.</p>'}
      </div>
    </div>

    <div class="card">
      <button class="btn btn-outline btn-block" id="logoutBtn">🚪 Log Out</button>
    </div>
  `;

  renderSyncPill(container.querySelector('#syncPillProfile'));

  container.querySelector('#syncNowBtn').addEventListener('click', async () => {
    const result = await syncNow();
    if (result.reason === 'offline') toast('Cannot sync while offline.', 'error');
    else toast(`Sync complete: ${result.succeeded} succeeded, ${result.failed} failed.`, result.failed ? 'error' : 'success');
    renderProfilePage(container, navigate);
  });

  container.querySelector('#logoutBtn').addEventListener('click', async () => {
    await logout();
    navigate('#/login');
    window.location.reload();
  });
}
