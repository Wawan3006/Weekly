// ============================================================================
// homePage.js — Home Dashboard (Section 3).
// ============================================================================
import { getCurrentUser } from '../services/auth.js';
import { getSelectedWeek, setSelectedWeek, shiftWeek, isCurrentWeek } from '../hooks/useWeek.js';
import { getActivitiesForWeek, getPhotosForActivity } from '../services/activityStore.js';
import { getReportForWeek } from '../services/reportStore.js';
import { DB } from '../services/db.js';
import { weekLabel, ACTIVITY_TYPE_LABELS } from '../utils/utils.js';
import { statusBadge } from '../components/ui.js';
import { renderSyncPill } from '../hooks/useOnlineStatus.js';

export async function renderHomePage(container, navigate) {
  const user = getCurrentUser();
  let week = await getSelectedWeek();

  async function renderDashboard() {
    const activities = user.Role === 'agronomist'
      ? await getActivitiesForWeek(user.UserID, week)
      : await DB.getAll('activities').then((all) => all.filter((a) => a.WeekNumber === week.weekNumber && a.WeekYear === week.weekYear));
    const report = user.Role === 'agronomist' ? await getReportForWeek(user.UserID, week) : null;

    const farmerVisits = activities.filter((a) => a.ActivityType === 'farmer_visit').length;
    const trainings = activities.filter((a) => a.ActivityType === 'farmer_training').length;
    const supplierVisits = activities.filter((a) => a.ActivityType === 'supplier_visit').length;
    const draftActivities = activities.filter((a) => a.Status === 'draft').length;

    let photoCount = 0;
    for (const a of activities) photoCount += (await getPhotosForActivity(a.ActivityID)).length;
    const locations = new Set(activities.map((a) => a.Location).filter(Boolean)).size;

    const allTrainings = await DB.getAll('trainings');
    const trainingParticipants = activities
      .filter((a) => a.ActivityType === 'farmer_training')
      .reduce((sum, a) => {
        const t = allTrainings.find((x) => x.ActivityID === a.ActivityID);
        return sum + (t ? t.ParticipantCount || 0 : 0);
      }, 0);

    const farmersContacted = new Set(
      (await DB.getAll('farmerVisits')).filter((v) => activities.some((a) => a.ActivityID === v.ActivityID)).map((v) => v.FarmerID)
    ).size;

    const allReports = user.Role === 'agronomist' ? await DB.getAll('weeklyReports').then((all) => all.filter((r) => r.AgronomistID === user.UserID)) : [];
    const submittedCount = allReports.filter((r) => ['submitted', 'under_review', 'approved'].includes(r.Status)).length;

    container.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h3 class="mb-0">👋 ${user.Name}</h3>
            <div class="muted">${user.Role.charAt(0).toUpperCase() + user.Role.slice(1)} · ${user.Region || ''}</div>
          </div>
          <div id="syncPillHome"></div>
        </div>
        <div class="flex-between mt-2">
          <button class="btn btn-outline btn-sm" id="prevWeekBtn">◀ Prev</button>
          <div class="text-center">
            <div style="font-weight:800;">${weekLabel(week.weekNumber, week.startDate, week.endDate)}</div>
            ${report ? statusBadge(report.Status) : statusBadge('draft')}
          </div>
          <button class="btn btn-outline btn-sm" id="nextWeekBtn" ${isCurrentWeek(week) ? 'disabled' : ''}>Next ▶</button>
        </div>
      </div>

      <div class="card">
        <h3>This Week at a Glance</h3>
        <div class="stat-grid">
          <div class="stat-tile"><div class="stat-value">${activities.length}</div><div class="stat-label">Activities</div></div>
          <div class="stat-tile"><div class="stat-value">${farmerVisits}</div><div class="stat-label">Farmer Visits</div></div>
          <div class="stat-tile"><div class="stat-value">${trainings}</div><div class="stat-label">Training Sessions</div></div>
          <div class="stat-tile"><div class="stat-value">${supplierVisits}</div><div class="stat-label">Supplier Visits</div></div>
          <div class="stat-tile"><div class="stat-value">${farmersContacted}</div><div class="stat-label">Farmers Contacted</div></div>
          <div class="stat-tile"><div class="stat-value">${trainingParticipants}</div><div class="stat-label">Training Participants</div></div>
          <div class="stat-tile"><div class="stat-value">${photoCount}</div><div class="stat-label">Photos</div></div>
          <div class="stat-tile"><div class="stat-value">${locations}</div><div class="stat-label">Locations</div></div>
        </div>
        <div class="flex-between mt-2" style="font-size:0.8rem;">
          <span class="muted">Draft activities: ${draftActivities}</span>
          <span class="muted">Submitted reports (all time): ${submittedCount}</span>
        </div>
      </div>

      <div class="section-title">Quick Actions</div>
      <div class="action-grid">
        <button class="action-btn primary" data-nav="#/activity/new"><span class="action-icon">➕</span>New Activity</button>
        <button class="action-btn" data-nav="#/weekly-report"><span class="action-icon">📋</span>My Weekly Report</button>
        <button class="action-btn" data-nav="#/activity/new/farmer_visit"><span class="action-icon">👨‍🌾</span>Farmer Visit</button>
        <button class="action-btn" data-nav="#/activity/new/farmer_training"><span class="action-icon">📚</span>Training</button>
        <button class="action-btn" data-nav="#/activity/new/supplier_visit"><span class="action-icon">🚚</span>Supplier Visit</button>
        <button class="action-btn" data-nav="#/reports"><span class="action-icon">🗂️</span>Previous Reports</button>
        <button class="action-btn" data-nav="#/map"><span class="action-icon">🗺️</span>Map</button>
        <button class="action-btn accent" data-nav="#/weekly-report?submit=1"><span class="action-icon">📤</span>Submit Weekly Report</button>
        <button class="action-btn" data-nav="#/profile"><span class="action-icon">🔄</span>Sync Status</button>
      </div>
    `;

    renderSyncPill(container.querySelector('#syncPillHome'));

    container.querySelector('#prevWeekBtn').addEventListener('click', async () => {
      week = shiftWeek(week, -1);
      await setSelectedWeek(week);
      renderDashboard();
    });
    container.querySelector('#nextWeekBtn').addEventListener('click', async () => {
      week = shiftWeek(week, 1);
      await setSelectedWeek(week);
      renderDashboard();
    });
    container.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.getAttribute('data-nav')));
    });
  }

  await renderDashboard();
}
