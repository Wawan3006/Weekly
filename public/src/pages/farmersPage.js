// ============================================================================
// farmersPage.js — Farmer database browser + search (Section 17 Farmers,
// Section 21 Search and Filtering).
// ============================================================================
import { DB } from '../services/db.js';
import { SEED_FARMERS } from '../data-seed.js';
import { emptyState } from '../components/ui.js';
import { debounce, escapeHtml } from '../utils/utils.js';

export async function renderFarmersPage(container) {
  let farmers = await DB.getAll('farmers');
  if (!farmers.length) { farmers = SEED_FARMERS; await Promise.all(farmers.map((f) => DB.put('farmers', f))); }

  function renderList(list) {
    return list.length ? list.map((f) => `
      <div class="list-item">
        <div style="font-size:1.4rem;">👨‍🌾</div>
        <div class="li-main">
          <div class="li-title">${escapeHtml(f.FarmerName)} ${f.FarmerCode ? `(${escapeHtml(f.FarmerCode)})` : ''}</div>
          <div class="li-sub">${escapeHtml(f.Village || '')}, ${escapeHtml(f.Regency || '')} · ${escapeHtml(f.FarmerGroup || 'No group')} · ${f.FarmArea || '—'} ha</div>
        </div>
      </div>`).join('') : emptyState('👨‍🌾', 'No farmers found.');
  }

  container.innerHTML = `
    <div class="card">
      <input type="text" id="farmerSearch" placeholder="Search farmers by name, village, group…" />
    </div>
    <div class="card" id="farmerList">${renderList(farmers)}</div>
  `;

  const search = container.querySelector('#farmerSearch');
  const listHost = container.querySelector('#farmerList');
  search.addEventListener('input', debounce(() => {
    const q = search.value.toLowerCase();
    const filtered = farmers.filter((f) =>
      [f.FarmerName, f.Village, f.Regency, f.FarmerGroup].filter(Boolean).some((v) => v.toLowerCase().includes(q))
    );
    listHost.innerHTML = renderList(filtered);
  }, 200));
}
