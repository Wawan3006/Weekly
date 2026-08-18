// ============================================================================
// reportsPage.js — Previous Reports (agronomist) / Report review queue
// (manager). Approve/Reject + comments (Section 2 Manager capabilities,
// Section 27 "Manager Review → Approve / Return for Revision → Archive").
// ============================================================================
import { getCurrentUser } from '../services/auth.js';
import { getReportsForUser, reviewReport } from '../services/reportStore.js';
import { statusBadge } from '../components/ui.js';
import { fmtDate, weekLabel, toast, sortByDateDesc } from '../utils/utils.js';
import { emptyState } from '../components/ui.js';
import { exportCsv } from '../services/exportService.js';

export async function renderReportsPage(container) {
  const user = getCurrentUser();
  const reports = (await getReportsForUser(user)).sort((a, b) => b.WeekYear - a.WeekYear || b.WeekNumber - a.WeekNumber);
  const isReviewer = user.Role === 'manager' || user.Role === 'admin';

  container.innerHTML = `
    <div class="flex-between">
      <h3 class="mb-0">${isReviewer ? 'Report Review Queue' : 'Previous Reports'}</h3>
      <button class="btn btn-outline btn-sm" id="exportBtn">⬇️ Export CSV</button>
    </div>
    <div class="card mt-4">
      ${reports.length ? reports.map((r) => `
        <div class="list-item" data-id="${r.ReportID}">
          <div style="font-size:1.4rem;">📋</div>
          <div class="li-main">
            <div class="li-title">${weekLabel(r.WeekNumber, new Date(r.StartDate), new Date(r.EndDate))}</div>
            <div class="li-sub">${r.AgronomistName || ''} · ${r.RegionName || ''} ${r.SubmittedDate ? '· Submitted ' + fmtDate(r.SubmittedDate) : ''}</div>
          </div>
          ${statusBadge(r.Status)}
        </div>`).join('') : emptyState('🗂️', 'No reports yet.')}
    </div>
    <div id="reviewPanel"></div>
  `;

  container.querySelector('#exportBtn').addEventListener('click', () => {
    exportCsv('weekly_reports.csv', reports.map((r) => ({
      Week: r.WeekNumber, Year: r.WeekYear, Agronomist: r.AgronomistName, Region: r.RegionName,
      Status: r.Status, SubmittedDate: r.SubmittedDate || '', ApprovedDate: r.ApprovedDate || '',
    })));
  });

  if (isReviewer) {
    container.querySelectorAll('.list-item').forEach((item) => {
      item.addEventListener('click', () => {
        const report = reports.find((r) => r.ReportID === item.getAttribute('data-id'));
        renderReviewPanel(report);
      });
    });
  }

  function renderReviewPanel(report) {
    const panel = container.querySelector('#reviewPanel');
    if (!['submitted', 'under_review'].includes(report.Status)) {
      panel.innerHTML = `<div class="card"><p class="muted">Report status is "${report.Status}" — no review action needed.</p>${report.ManagerComments ? `<p><b>Previous comments:</b> ${report.ManagerComments}</p>` : ''}</div>`;
      return;
    }
    panel.innerHTML = `
      <div class="card">
        <h4>Review: ${weekLabel(report.WeekNumber, new Date(report.StartDate), new Date(report.EndDate))} — ${report.AgronomistName}</h4>
        <div class="form-group"><label>Comments</label><textarea id="reviewComment"></textarea></div>
        <div class="btn-row">
          <button class="btn btn-primary" id="approveBtn">✅ Approve</button>
          <button class="btn btn-danger" id="returnBtn">↩️ Return for Revision</button>
        </div>
      </div>`;
    panel.querySelector('#approveBtn').addEventListener('click', async () => {
      await reviewReport(report.ReportID, 'approve', panel.querySelector('#reviewComment').value);
      toast('Report approved.', 'success');
      panel.innerHTML = '';
    });
    panel.querySelector('#returnBtn').addEventListener('click', async () => {
      await reviewReport(report.ReportID, 'return', panel.querySelector('#reviewComment').value);
      toast('Report returned for revision.', 'info');
      panel.innerHTML = '';
    });
  }
}
