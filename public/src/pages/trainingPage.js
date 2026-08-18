// ============================================================================
// trainingPage.js — quick access to record/review training activities.
// ============================================================================
import { getCurrentUser } from '../services/auth.js';
import { DB } from '../services/db.js';
import { fmtDate, escapeHtml } from '../utils/utils.js';
import { emptyState } from '../components/ui.js';

export async function renderTrainingPage(container, navigate) {
  const user = getCurrentUser();
  const [activities, trainings] = await Promise.all([DB.getAll('activities'), DB.getAll('trainings')]);
  const mine = activities.filter((a) => a.ActivityType === 'farmer_training' && (user.Role !== 'agronomist' || a.AgronomistID === user.UserID));

  container.innerHTML = `
    <div class="flex-between">
      <h3 class="mb-0">Training Sessions</h3>
      <button class="btn btn-primary btn-sm" id="newTrainingBtn">➕ New Training</button>
    </div>
    <div class="card mt-4">
      ${mine.length ? mine.map((a) => {
        const t = trainings.find((x) => x.ActivityID === a.ActivityID) || {};
        return `<div class="list-item">
          <div style="font-size:1.4rem;">📚</div>
          <div class="li-main">
            <div class="li-title">${escapeHtml((t.Topics || []).join(', ') || 'Training')} — ${escapeHtml(a.Location || '')}</div>
            <div class="li-sub">${fmtDate(a.ActivityDate)} · ${t.ParticipantCount || 0} participants (${t.MaleParticipants || 0}M / ${t.FemaleParticipants || 0}F)</div>
          </div>
        </div>`;
      }).join('') : emptyState('📚', 'No training sessions recorded yet.')}
    </div>
  `;
  container.querySelector('#newTrainingBtn').addEventListener('click', () => navigate('#/activity/new/farmer_training'));
}
