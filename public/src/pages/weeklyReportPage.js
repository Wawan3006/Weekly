// ============================================================================
// weeklyReportPage.js — Weekly Report Dashboard (Section 12) + Narrative
// (Section 13) + Template preview (Section 14) + Submit workflow (Section 15
// & 27): Review → Generate → Preview → Submit → Email → Archive.
// ============================================================================
import { getCurrentUser } from '../services/auth.js';
import { getSelectedWeek } from '../hooks/useWeek.js';
import { getActivitiesForWeek } from '../services/activityStore.js';
import { getOrCreateWeeklyReport, updateReportFields, submitReport, validateReportForSubmission } from '../services/reportStore.js';
import { DB } from '../services/db.js';
import { generateWeeklyNarrative, buildTimeline, renderReportHtml } from '../services/reportGenerator.js';
import { printAsPdf } from '../services/exportService.js';
import { ACTIVITY_TYPE_LABELS, ACTIVITY_TYPE_ICONS, fmtDate, weekLabel, uid, toast } from '../utils/utils.js';
import { statusBadge } from '../components/ui.js';

export async function renderWeeklyReportPage(container, navigate, queryParams = {}) {
  const user = getCurrentUser();
  const week = await getSelectedWeek();
  const report = await getOrCreateWeeklyReport(week);
  const activities = await getActivitiesForWeek(user.UserID, week);

  const [farmerVisits, trainings, supplierVisits, farmPlots, farmers, suppliers] = await Promise.all([
    DB.getAll('farmerVisits'), DB.getAll('trainings'), DB.getAll('supplierVisits'),
    DB.getAll('farmPlots'), DB.getAll('farmers'), DB.getAll('suppliers'),
  ]);
  const activityIds = new Set(activities.map((a) => a.ActivityID));
  const ctxFarmerVisits = farmerVisits.filter((v) => activityIds.has(v.ActivityID));
  const ctxTrainings = trainings.filter((t) => activityIds.has(t.ActivityID));
  const ctxSupplierVisits = supplierVisits.filter((s) => activityIds.has(s.ActivityID));
  const ctxFarmPlots = farmPlots.filter((p) => activityIds.has(p.ActivityID));
  const farmersById = Object.fromEntries(farmers.map((f) => [f.FarmerID, f]));
  const suppliersById = Object.fromEntries(suppliers.map((s) => [s.SupplierID, s]));

  const ctx = { activities, farmerVisits: ctxFarmerVisits, trainings: ctxTrainings, supplierVisits: ctxSupplierVisits, farmPlots: ctxFarmPlots, farmersById, suppliersById, week };
  const narrative = generateWeeklyNarrative(ctx);
  const timeline = buildTimeline(activities);
  const actionPlans = await DB.getAll('actionPlans').then((all) => all.filter((a) => a.ReportID === report.ReportID));

  const isLocked = ['submitted', 'under_review', 'approved'].includes(report.Status);

  container.innerHTML = `
    <div class="card">
      <div class="card-title-row">
        <h3 class="mb-0">${weekLabel(week.weekNumber, week.startDate, week.endDate)}</h3>
        ${statusBadge(report.Status)}
      </div>
      <div class="stat-grid">
        <div class="stat-tile"><div class="stat-value">${activities.filter((a) => a.ActivityType === 'farmer_visit').length}</div><div class="stat-label">Farmer Visits</div></div>
        <div class="stat-tile"><div class="stat-value">${activities.filter((a) => a.ActivityType === 'farm_plot_visit').length}</div><div class="stat-label">Farm/Plot Visits</div></div>
        <div class="stat-tile"><div class="stat-value">${activities.filter((a) => a.ActivityType === 'farmer_training').length}</div><div class="stat-label">Training Sessions</div></div>
        <div class="stat-tile"><div class="stat-value">${activities.filter((a) => a.ActivityType === 'supplier_visit').length}</div><div class="stat-label">Supplier Visits</div></div>
      </div>
      ${isLocked ? '<p class="muted mt-2">This report has been submitted and can no longer be edited.</p>' : ''}
    </div>

    <div class="section-title">Activity Timeline</div>
    <div class="card">
      ${timeline.length ? timeline.map((d) => `
        <div class="timeline-day">
          <h4>${d.day}</h4>
          ${d.activities.map((a) => `
            <div class="timeline-item">
              <div class="ti-icon">${ACTIVITY_TYPE_ICONS[a.ActivityType] || '📌'}</div>
              <div class="ti-body">
                <div class="ti-title">${ACTIVITY_TYPE_LABELS[a.ActivityType] || a.ActivityType} — ${a.Location || ''}</div>
                <div class="ti-sub">${a.Findings ? a.Findings.slice(0, 100) : (a.Description || '').slice(0, 100)}</div>
              </div>
            </div>`).join('')}
        </div>`).join('') : '<p class="muted">No activities recorded yet this week.</p>'}
    </div>

    <div class="section-title">Weekly Narrative Report (auto-generated)</div>
    <div class="card">
      <h4>Executive Summary</h4>
      <p>${narrative.executiveSummary}</p>
      <h4>Farmer Visits</h4>
      <p>${narrative.farmerVisits.text}</p>
      <h4>Farmer Training</h4>
      <p>${narrative.training.text}</p>
      <h4>Supplier Visits</h4>
      <p>${narrative.supplierVisits.text}</p>
      <h4>Crop Condition</h4>
      <p>${narrative.cropCondition}</p>
      <h4>Sustainability / Certification</h4>
      <p>${narrative.sustainability}</p>
      <h4>Key Issues</h4>
      ${narrative.keyIssues.length ? `<ul>${narrative.keyIssues.map((i) => `<li>${i}</li>`).join('')}</ul>` : '<p class="muted">No high-priority issues.</p>'}
    </div>

    <div class="section-title">Action Plan</div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Action</th><th>Responsible</th><th>Due</th><th>Priority</th><th>Status</th><th></th></tr></thead>
          <tbody id="actionPlanBody">
            ${actionPlans.map((a) => `<tr><td>${a.Action}</td><td>${a.ResponsiblePerson || '—'}</td><td>${fmtDate(a.DueDate)}</td><td>${a.Priority}</td><td>${a.Status}</td><td></td></tr>`).join('')}
          </tbody>
        </table>
      </div>
      ${!isLocked ? `
      <form id="actionPlanForm" class="form-row cols-3 mt-4">
        <input type="text" name="Action" placeholder="Action" required />
        <input type="text" name="ResponsiblePerson" placeholder="Responsible person" />
        <input type="date" name="DueDate" />
        <select name="Priority"><option value="low">Low</option><option value="medium" selected>Medium</option><option value="high">High</option><option value="critical">Critical</option></select>
        <button type="submit" class="btn btn-secondary">➕ Add Action Item</button>
      </form>` : ''}
    </div>

    <div class="section-title">Plan for Next Week</div>
    <div class="card">
      <textarea id="nextWeekPlan" ${isLocked ? 'disabled' : ''} placeholder="Enter planned activities for next week…">${report.NextWeekPlan || ''}</textarea>
      ${!isLocked ? '<button class="btn btn-secondary btn-sm mt-2" id="saveNextWeekBtn">Save</button>' : ''}
    </div>

    <div class="section-title">Submit</div>
    <div class="card">
      <div class="btn-row">
        <button class="btn btn-outline" id="previewBtn">👁️ Preview Report</button>
        <button class="btn btn-outline" id="exportPdfBtn">⬇️ Export PDF</button>
        ${!isLocked ? '<button class="btn btn-primary" id="submitBtn">📤 Submit Weekly Report</button>' : ''}
      </div>
      <div id="emailStatus" class="mt-2 muted">${report.EmailStatus ? `Email status: ${report.EmailStatus}` : ''}</div>
    </div>
  `;

  const reportForHtml = { ...report, AgronomistName: user.Name, RegionName: user.Region, NextWeekPlan: report.NextWeekPlan };
  const fullHtml = () => renderReportHtml(reportForHtml, ctx, narrative, actionPlans);

  container.querySelector('#previewBtn').addEventListener('click', () => {
    const win = window.open('', '_blank');
    win.document.write(fullHtml());
    win.document.close();
  });

  container.querySelector('#exportPdfBtn').addEventListener('click', () => {
    printAsPdf(fullHtml(), `Weekly Report Week ${week.weekNumber}`);
  });

  if (!isLocked) {
    container.querySelector('#actionPlanForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const values = Object.fromEntries(fd.entries());
      await DB.put('actionPlans', { ActionID: uid('ACTPLAN'), ReportID: report.ReportID, Status: 'open', ...values });
      toast('Action item added.', 'success');
      renderWeeklyReportPage(container, navigate, queryParams);
    });

    container.querySelector('#saveNextWeekBtn')?.addEventListener('click', async () => {
      const text = container.querySelector('#nextWeekPlan').value;
      await updateReportFields(report.ReportID, { NextWeekPlan: text });
      toast('Next week plan saved.', 'success');
    });

    container.querySelector('#submitBtn')?.addEventListener('click', async () => {
      const errors = await validateReportForSubmission(report, activities);
      if (errors.length) { toast(errors.join(' '), 'error', 5000); return; }
      if (!confirm('Submit this weekly report? Once submitted it cannot be edited.')) return;
      await submitReport(report.ReportID);
      toast('Weekly report submitted. Email dispatch queued.', 'success');
      renderWeeklyReportPage(container, navigate, queryParams);
    });
  }

  if (queryParams.submit === '1' && !isLocked) {
    container.querySelector('#submitBtn')?.scrollIntoView({ behavior: 'smooth' });
  }
}
