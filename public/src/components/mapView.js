// ============================================================================
// mapView.js — Map Dashboard (Section 19). Uses Leaflet (loaded via CDN in
// index.html). If Leaflet failed to load (e.g. first-ever load with no
// connectivity, before the tile/script has ever been cached), falls back to
// a simple location list so the page never breaks offline.
// ============================================================================
import { ACTIVITY_TYPE_ICONS, ACTIVITY_TYPE_LABELS, fmtDate, escapeHtml } from '../utils/utils.js';

const MARKER_COLORS = {
  farmer_visit: '#2e5b34',
  farmer_training: '#1565c0',
  supplier_visit: '#b5651d',
  farm_plot_visit: '#5a3fb0',
};

function coloredDivIcon(color, icon) {
  return window.L.divIcon({
    html: `<div style="background:${color};width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.4);">${icon}</div>`,
    className: '', iconSize: [28, 28], iconAnchor: [14, 14],
  });
}

export function renderMap(containerEl, activities, lookups = {}) {
  const geoActivities = activities.filter((a) => a.Latitude && a.Longitude);

  if (!window.L) {
    containerEl.innerHTML = geoActivities.length
      ? `<div class="table-wrap"><table><thead><tr><th>Type</th><th>Date</th><th>Location</th><th>Coords</th></tr></thead><tbody>${
          geoActivities.map((a) => `<tr><td>${ACTIVITY_TYPE_ICONS[a.ActivityType] || ''} ${escapeHtml(ACTIVITY_TYPE_LABELS[a.ActivityType] || a.ActivityType)}</td><td>${fmtDate(a.ActivityDate)}</td><td>${escapeHtml(a.Location || '')}</td><td>${a.Latitude.toFixed(4)}, ${a.Longitude.toFixed(4)}</td></tr>`).join('')
        }</tbody></table></div><p class="muted mt-2">Interactive map unavailable offline — showing list view.</p>`
      : '<p class="muted">No activities with GPS coordinates yet.</p>';
    return;
  }

  containerEl.innerHTML = '';
  const map = window.L.map(containerEl, { scrollWheelZoom: true }).setView(
    geoActivities.length ? [geoActivities[0].Latitude, geoActivities[0].Longitude] : [-5.0, 105.0],
    geoActivities.length ? 9 : 6
  );
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18,
  }).addTo(map);

  const bounds = [];
  geoActivities.forEach((a) => {
    const color = MARKER_COLORS[a.ActivityType] || '#5f6f5c';
    const icon = ACTIVITY_TYPE_ICONS[a.ActivityType] || '📍';
    const marker = window.L.marker([a.Latitude, a.Longitude], { icon: coloredDivIcon(color, icon) }).addTo(map);
    const agronomistName = (lookups.usersById && lookups.usersById[a.AgronomistID]) || a.AgronomistName || '—';
    marker.bindPopup(`
      <b>${escapeHtml(ACTIVITY_TYPE_LABELS[a.ActivityType] || a.ActivityType)}</b><br/>
      Agronomist: ${escapeHtml(agronomistName)}<br/>
      Date: ${fmtDate(a.ActivityDate)}<br/>
      Location: ${escapeHtml(a.Location || '—')}<br/>
      ${a.Findings ? `Findings: ${escapeHtml(a.Findings)}` : ''}
    `);
    bounds.push([a.Latitude, a.Longitude]);
  });
  if (bounds.length > 1) map.fitBounds(bounds, { padding: [30, 30] });

  return map;
}
