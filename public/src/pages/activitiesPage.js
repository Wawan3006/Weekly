// ============================================================================
// activitiesPage.js — Activity list/review (Section 5) + New Activity flow
// (type picker → dedicated/generic form).
// ============================================================================
import { getCurrentUser } from '../services/auth.js';
import { getSelectedWeek } from '../hooks/useWeek.js';
import { getAllActivitiesForUser, getActivitiesForWeek } from '../services/activityStore.js';
import { renderActivityTypePicker, renderActivityFormFor } from '../forms/activityForm.js';
import { ACTIVITY_TYPE_LABELS, ACTIVITY_TYPE_ICONS, priorityBadge, fmtDate, sortByDateDesc } from '../utils/utils.js';
import { emptyState } from '../components/ui.js';

export async function renderActivitiesPage(container, navigate, params = {}) {
  const user = getCurrentUser();

  if (params.mode === 'new') {
    if (params.type) {
      const week = await getSelectedWeek();
      container.innerHTML = `<div class="card"></div>`;
      const formHost = container.querySelector('.card');
      formHost.innerHTML = '';
      await renderActivityFormFor(params.type, formHost, {
        week,
        onSaved: () => navigate('#/activities'),
      });
      return;
    }
    renderActivityTypePicker(container, {
      onPick: (type) => navigate(`#/activity/new/${type}`),
    });
    return;
  }

  const week = await getSelectedWeek();
  const activities = sortByDateDesc(await getActivitiesForWeek(user.UserID, week));

  container.innerHTML = `
    <div class="flex-between">
      <h3 class="mb-0">Activities — This Week</h3>
      <button class="btn btn-primary btn-sm" id="newActivityBtn">➕ New</button>
    </div>
    <div class="card mt-4">
      ${activities.length ? activities.map((a) => `
        <div class="list-item" data-id="${a.ActivityID}">
          <div style="font-size:1.5rem;">${ACTIVITY_TYPE_ICONS[a.ActivityType] || '📌'}</div>
          <div class="li-main">
            <div class="li-title">${ACTIVITY_TYPE_LABELS[a.ActivityType] || a.ActivityType} — ${a.Location || '—'}</div>
            <div class="li-sub">${fmtDate(a.ActivityDate)} ${a.Priority ? '· ' + priorityBadge(a.Priority) : ''}</div>
          </div>
        </div>`).join('') : emptyState('📝', 'No activities recorded this week yet.', '<button class="btn btn-primary btn-sm mt-2" id="emptyNewBtn">Add your first activity</button>')}
    </div>
  `;

  container.querySelector('#newActivityBtn')?.addEventListener('click', () => navigate('#/activity/new'));
  container.querySelector('#emptyNewBtn')?.addEventListener('click', () => navigate('#/activity/new'));
}
