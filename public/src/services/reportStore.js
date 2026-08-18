// ============================================================================
// reportStore.js — WeeklyReports persistence (Section 4, 12, 14) and the
// Submit → Generate → Email → Archive workflow (Section 27).
// ============================================================================
import { DB } from './db.js';
import { uid, nowIso } from '../utils/utils.js';
import { getCurrentUser } from './auth.js';
import { Api } from './api.js';

export async function getOrCreateWeeklyReport(week) {
  const user = getCurrentUser();
  const all = await DB.getAll('weeklyReports');
  let report = all.find((r) => r.AgronomistID === user.UserID && r.WeekNumber === week.weekNumber && r.WeekYear === week.weekYear);
  if (report) return report;

  report = {
    ReportID: uid('RPT'),
    WeekNumber: week.weekNumber,
    WeekYear: week.weekYear,
    StartDate: week.startDate.toISOString(),
    EndDate: week.endDate.toISOString(),
    AgronomistID: user.UserID,
    AgronomistName: user.Name,
    RegionID: user.RegionID,
    RegionName: user.Region,
    Status: 'draft',
    NextWeekPlan: '',
    CreatedAt: nowIso(),
    UpdatedAt: nowIso(),
    _syncStatus: 'pending',
  };
  await DB.put('weeklyReports', report);
  await DB.enqueueOutbox({ entity: 'report', op: 'create', payload: report });
  return report;
}

export async function getReportForWeek(agronomistId, week) {
  const all = await DB.getAll('weeklyReports');
  return all.find((r) => r.AgronomistID === agronomistId && r.WeekNumber === week.weekNumber && r.WeekYear === week.weekYear) || null;
}

export async function updateReportFields(reportId, fields) {
  const report = await DB.get('weeklyReports', reportId);
  if (!report) return null;
  const updated = { ...report, ...fields, UpdatedAt: nowIso(), _syncStatus: 'pending' };
  await DB.put('weeklyReports', updated);
  await DB.enqueueOutbox({ entity: 'report', op: 'update', payload: updated });
  return updated;
}

export async function getReportsForUser(user) {
  const all = await DB.getAll('weeklyReports');
  if (user.Role === 'agronomist') return all.filter((r) => r.AgronomistID === user.UserID);
  if (user.Role === 'manager') return all.filter((r) => !user.RegionID || r.RegionID === user.RegionID);
  return all;
}

// ---- Submit workflow (Section 15 & 27) ----
// 1. Validate 2. Generate 3. Change status to Submitted 4. Try email now (if
//    online) — otherwise queue it; sync.js will retry submitReport which
//    triggers server-side email generation once connectivity returns.
export async function validateReportForSubmission(report, activities) {
  const errors = [];
  if (!activities.length) errors.push('Add at least one activity before submitting the weekly report.');
  const missingGps = activities.filter((a) => a.RequiresGPS !== false && !a.Latitude && ['farmer_visit', 'farm_plot_visit', 'supplier_visit', 'farmer_training', 'field_inspection', 'crop_monitoring', 'certification_activity'].includes(a.ActivityType));
  if (missingGps.length) errors.push(`${missingGps.length} activity(ies) are missing required GPS coordinates.`);
  return errors;
}

export async function submitReport(reportId) {
  const user = getCurrentUser();
  const updated = await updateReportFields(reportId, {
    Status: 'submitted',
    SubmittedDate: nowIso(),
    EmailStatus: 'not_sent',
  });
  await DB.logAudit(user, 'submit_report', 'WeeklyReport', reportId);
  await DB.enqueueOutbox({ entity: 'submitReport', op: 'create', payload: { reportId } });

  // Best-effort immediate email attempt when online; sync.js retries
  // submitReport (which triggers server-side email) if this is offline.
  try {
    await Api.sendReportEmail(reportId);
    await updateReportFields(reportId, { EmailStatus: 'sent', EmailSentAt: nowIso() });
  } catch (e) {
    // Leave EmailStatus as not_sent; outbox retry (submitReport) will
    // re-attempt sending once online, per Section 18 "do not lose data".
  }
  return updated;
}

export async function reviewReport(reportId, decision, comment) {
  const user = getCurrentUser();
  const fields = decision === 'approve'
    ? { Status: 'approved', ApprovedDate: nowIso(), ManagerComments: comment, ReviewedBy: user.UserID }
    : { Status: 'returned_for_revision', ReturnedDate: nowIso(), ManagerComments: comment, ReviewedBy: user.UserID };
  const updated = await updateReportFields(reportId, fields);
  await DB.logAudit(user, `review_report_${decision}`, 'WeeklyReport', reportId, comment || '');
  return updated;
}
