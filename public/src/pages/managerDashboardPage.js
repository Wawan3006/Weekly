// ============================================================================
// managerDashboardPage.js — Manager Dashboard (Section 20).
// ============================================================================
import { getCurrentUser } from '../services/auth.js';
import { getReportsForUser } from '../services/reportStore.js';
import { getAllActivitiesForUser } from '../services/activityStore.js';
import { DB } from '../services/db.js';
import { groupBy } from '../utils/utils.js';

export async function renderManagerDashboardPage(container) {
  const user = getCurrentUser();
  const reports = await getReportsForUser(user);
  const activities = await getAllActivitiesForUser(user);
  const [farmerVisits, trainings, actionPlans] = await Promise.all([DB.getAll('farmerVisits'), DB.getAll('trainings'), DB.getAll('actionPlans')]);

  const submitted = reports.filter((r) => r.Status === 'submitted').length;
  const pending = reports.filter((r) => r.Status === 'draft' || r.Status === 'in_progress').length;
  const approved = reports.filter((r) => r.Status === 'approved').length;
  const returned = reports.filter((r) => r.Status === 'returned_for_revision').length;

  const farmerVisitCount = activities.filter((a) => a.ActivityType === 'farmer_visit').length;
  const farmVisitCount = activities.filter((a) => a.ActivityType === 'farm_plot_visit').length;
  const trainingCount = activities.filter((a) => a.ActivityType === 'farmer_training').length;
  const supplierCount = activities.filter((a) => a.ActivityType === 'supplier_visit').length;

  const farmersVisited = new Set(farmerVisits.map((v) => v.FarmerID)).size;
  const totalParticipants = trainings.reduce((s, t) => s + (t.ParticipantCount || 0), 0);

  const byProvince = groupBy(activities.filter((a) => a.Location), (a) => a.Location.split(',').pop().trim());
  const provinceRows = Object.entries(byProvince).sort((a, b) => b[1].length - a[1].length).slice(0, 8);

  const openActions = actionPlans.filter((a) => a.Status === 'open');
  const highPriority = openActions.filter((a) => a.Priority === 'high' || a.Priority === 'critical');
  const overdue = openActions.filter((a) => a.DueDate && new Date(a.DueDate) < new Date());

  container.innerHTML = `
    <div class="section-title">Weekly Reporting</div>
    <div class="card"><div class="stat-grid">
      <div class="stat-tile"><div class="stat-value">${submitted}</div><div class="stat-label">Submitted</div></div>
      <div class="stat-tile"><div class="stat-value">${pending}</div><div class="stat-label">Pending</div></div>
      <div class="stat-tile"><div class="stat-value">${approved}</div><div class="stat-label">Approved</div></div>
      <div class="stat-tile"><div class="stat-value">${returned}</div><div class="stat-label">Needs Revision</div></div>
    </div></div>

    <div class="section-title">Field Activities</div>
    <div class="card"><div class="stat-grid">
      <div class="stat-tile"><div class="stat-value">${farmerVisitCount}</div><div class="stat-label">Farmer Visits</div></div>
      <div class="stat-tile"><div class="stat-value">${farmVisitCount}</div><div class="stat-label">Farm Visits</div></div>
      <div class="stat-tile"><div class="stat-value">${trainingCount}</div><div class="stat-label">Training Sessions</div></div>
      <div class="stat-tile"><div class="stat-value">${supplierCount}</div><div class="stat-label">Supplier Visits</div></div>
    </div></div>

    <div class="section-title">Farmer Engagement</div>
    <div class="card"><div class="stat-grid">
      <div class="stat-tile"><div class="stat-value">${farmersVisited}</div><div class="stat-label">Farmers Visited</div></div>
      <div class="stat-tile"><div class="stat-value">${totalParticipants}</div><div class="stat-label">Training Participants</div></div>
    </div></div>

    <div class="section-title">Geographic Coverage</div>
    <div class="card">
      ${provinceRows.length ? `<table><thead><tr><th>Location</th><th>Activities</th></tr></thead><tbody>${provinceRows.map(([loc, arr]) => `<tr><td>${loc}</td><td>${arr.length}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No geographic data yet.</p>'}
    </div>

    <div class="section-title">Issues</div>
    <div class="card"><div class="stat-grid">
      <div class="stat-tile"><div class="stat-value">${openActions.length}</div><div class="stat-label">Open Action Items</div></div>
      <div class="stat-tile"><div class="stat-value">${highPriority.length}</div><div class="stat-label">High Priority</div></div>
      <div class="stat-tile"><div class="stat-value">${overdue.length}</div><div class="stat-label">Overdue</div></div>
    </div></div>
  `;
}
