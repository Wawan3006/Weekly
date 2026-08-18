// ============================================================================
// mapPage.js — Map Dashboard (Section 19) with filters by week/agronomist/
// region/activity type.
// ============================================================================
import { getCurrentUser } from '../services/auth.js';
import { getAllActivitiesForUser } from '../services/activityStore.js';
import { renderMap } from '../components/mapView.js';
import { ACTIVITY_TYPE_LABELS } from '../utils/utils.js';
import { DB } from '../services/db.js';

export async function renderMapPage(container) {
  const user = getCurrentUser();
  const allActivities = await getAllActivitiesForUser(user);
  const users = await DB.getAll('users');
  const usersById = Object.fromEntries(users.map((u) => [u.UserID, u.Name]));

  const types = [...new Set(allActivities.map((a) => a.ActivityType))];
  const agronomists = [...new Set(allActivities.map((a) => a.AgronomistID))];

  container.innerHTML = `
    <div class="card">
      <div class="form-row cols-3">
        <div class="form-group mb-0"><label>Activity Type</label>
          <select id="filterType"><option value="">All</option>${types.map((t) => `<option value="${t}">${ACTIVITY_TYPE_LABELS[t] || t}</option>`).join('')}</select>
        </div>
        <div class="form-group mb-0"><label>Agronomist</label>
          <select id="filterAgronomist"><option value="">All</option>${agronomists.map((id) => `<option value="${id}">${usersById[id] || id}</option>`).join('')}</select>
        </div>
        <div class="form-group mb-0"><label>&nbsp;</label><button class="btn btn-outline btn-block" id="clearFiltersBtn">Clear Filters</button></div>
      </div>
    </div>
    <div class="card">
      <div id="mapContainer"></div>
      <div class="map-legend">
        <span><span class="legend-dot" style="background:#2e5b34;"></span>Farmer Visit</span>
        <span><span class="legend-dot" style="background:#1565c0;"></span>Training</span>
        <span><span class="legend-dot" style="background:#b5651d;"></span>Supplier Visit</span>
        <span><span class="legend-dot" style="background:#5a3fb0;"></span>Farm Visit</span>
      </div>
    </div>
  `;

  const mapContainer = container.querySelector('#mapContainer');
  function applyFiltersAndRender() {
    const type = container.querySelector('#filterType').value;
    const agronomist = container.querySelector('#filterAgronomist').value;
    let filtered = allActivities;
    if (type) filtered = filtered.filter((a) => a.ActivityType === type);
    if (agronomist) filtered = filtered.filter((a) => a.AgronomistID === agronomist);
    renderMap(mapContainer, filtered, { usersById });
  }
  applyFiltersAndRender();
  container.querySelector('#filterType').addEventListener('change', applyFiltersAndRender);
  container.querySelector('#filterAgronomist').addEventListener('change', applyFiltersAndRender);
  container.querySelector('#clearFiltersBtn').addEventListener('click', () => {
    container.querySelector('#filterType').value = '';
    container.querySelector('#filterAgronomist').value = '';
    applyFiltersAndRender();
  });
}
