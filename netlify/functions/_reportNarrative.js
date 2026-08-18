// ============================================================================
// _reportNarrative.js — server-side weekly narrative + HTML report builder.
// Mirrors public/src/services/reportGenerator.js structure/section headings
// exactly (Section 13 & 14 of the spec) so the emailed report always matches
// what the agronomist saw in the in-app preview. Kept as a small dependency-
// free module (no shared code with the frontend bundle, since Netlify
// Functions and the browser are different runtimes) — if you change the
// report structure in one place, mirror the change here too.
// ============================================================================
const { query } = require('./_db');

function esc(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function fmtDate(d) {
  if (!d) return '';
  const date = new Date(d);
  return isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

async function buildNarrativeAndHtml(reportId) {
  const reportResult = await query('SELECT * FROM WeeklyReports WHERE ReportID = $1', [reportId]);
  const report = reportResult.rows[0];
  if (!report) return { report: null };

  const activitiesResult = await query('SELECT * FROM Activities WHERE ReportID = $1 ORDER BY ActivityDate', [reportId]);
  const activities = activitiesResult.rows;
  const activityIds = activities.map((a) => a.activityid);

  const [farmerVisits, trainings, supplierVisits, actionPlans] = await Promise.all([
    activityIds.length ? query('SELECT * FROM FarmerVisits WHERE ActivityID = ANY($1)', [activityIds]) : { rows: [] },
    activityIds.length ? query('SELECT * FROM Trainings WHERE ActivityID = ANY($1)', [activityIds]) : { rows: [] },
    activityIds.length ? query('SELECT * FROM SupplierVisits WHERE ActivityID = ANY($1)', [activityIds]) : { rows: [] },
    query('SELECT * FROM ActionPlans WHERE ReportID = $1', [reportId]),
  ]);

  const farmersContacted = new Set(farmerVisits.rows.map((v) => v.farmerid).filter(Boolean)).size || farmerVisits.rows.length;
  const trainingParticipants = trainings.rows.reduce((s, t) => s + (t.participantcount || 0), 0);
  const summaryCounts = {
    farmerVisits: activities.filter((a) => a.activitytype === 'farmer_visit').length,
    trainings: activities.filter((a) => a.activitytype === 'farmer_training').length,
    supplierVisits: activities.filter((a) => a.activitytype === 'supplier_visit').length,
    farmersContacted,
    trainingParticipants,
  };

  const activityRows = activities.map((a) => `
    <tr><td>${fmtDate(a.activitydate)}</td><td>${esc(a.activitytype)}</td><td>${esc(a.location)}</td><td>${esc(a.findings || a.description)}</td><td>${esc(a.actionrequired)}</td></tr>
  `).join('');

  const trainingRows = trainings.rows.map((t) => {
    const a = activities.find((x) => x.activityid === t.activityid) || {};
    return `<tr><td>${fmtDate(a.activitydate)}</td><td>${esc((t.topics || []).join(', '))}</td><td>${esc(a.location)}</td><td>${t.participantcount || 0}</td><td>${esc(t.keyfindings)}</td></tr>`;
  }).join('');

  const supplierRows = supplierVisits.rows.map((s) => {
    const a = activities.find((x) => x.activityid === s.activityid) || {};
    return `<tr><td>${fmtDate(a.activitydate)}</td><td>${esc(s.purpose)}</td><td>${esc(s.qualityobservations)}</td><td>${esc(s.actionrequired)}</td></tr>`;
  }).join('');

  const actionRows = actionPlans.rows.map((a) => `
    <tr><td>${esc(a.action)}</td><td>${esc(a.responsibleperson)}</td><td>${fmtDate(a.duedate)}</td><td>${esc(a.priority)}</td><td>${esc(a.status)}</td></tr>
  `).join('');

  const keyIssues = activities.filter((a) => a.priority === 'high' || a.priority === 'critical')
    .map((a) => `<li>[${a.priority.toUpperCase()}] ${esc(a.activitytype)} — ${esc(a.location)}: ${esc(a.findings || a.description)}</li>`).join('');

  const executiveSummary = `During Week ${report.weeknumber} (${fmtDate(report.startdate)}–${fmtDate(report.enddate)}), ` +
    `${activities.length} field activities were recorded, comprising ${summaryCounts.farmerVisits} farmer visits, ` +
    `${summaryCounts.trainings} training session(s), and ${summaryCounts.supplierVisits} supplier visit(s). ` +
    `${farmersContacted} farmers were contacted and ${trainingParticipants} training participants were reached.`;

  const html = `
  <div style="font-family: Arial, sans-serif; color:#21301f; max-width:800px; margin:0 auto;">
    <h1 style="color:#2e5b34; margin-bottom:2px;">AGRONOMIST WEEKLY REPORT</h1>
    <p style="margin:0 0 16px 0; color:#5f6f5c;">
      Reporting Week: <b>Week ${report.weeknumber}</b><br/>
      Period: ${fmtDate(report.startdate)} – ${fmtDate(report.enddate)}<br/>
      Agronomist: <b>${esc(report.agronomistname || '')}</b><br/>
      Region: <b>${esc(report.regionname || '')}</b>
    </p>
    <hr/>
    <h2>A. Weekly Summary</h2>
    <p>${esc(executiveSummary)}</p>

    <h2>B. Weekly Activities</h2>
    <table border="1" cellpadding="6" cellspacing="0" width="100%" style="border-collapse:collapse; font-size:13px;">
      <thead><tr><th>Date</th><th>Activity</th><th>Location</th><th>Key Findings</th><th>Action</th></tr></thead>
      <tbody>${activityRows || '<tr><td colspan="5">No activities recorded.</td></tr>'}</tbody>
    </table>

    <h2>D. Farmer Training</h2>
    <table border="1" cellpadding="6" cellspacing="0" width="100%" style="border-collapse:collapse; font-size:13px;">
      <thead><tr><th>Date</th><th>Topic</th><th>Location</th><th>Participants</th><th>Key Findings</th></tr></thead>
      <tbody>${trainingRows || '<tr><td colspan="5">No training conducted.</td></tr>'}</tbody>
    </table>

    <h2>E. Supplier Visits</h2>
    <table border="1" cellpadding="6" cellspacing="0" width="100%" style="border-collapse:collapse; font-size:13px;">
      <thead><tr><th>Date</th><th>Purpose</th><th>Findings</th><th>Action</th></tr></thead>
      <tbody>${supplierRows || '<tr><td colspan="4">No supplier visits.</td></tr>'}</tbody>
    </table>

    <h2>G. Key Issues</h2>
    ${keyIssues ? `<ul>${keyIssues}</ul>` : '<p>No high-priority issues were identified this week.</p>'}

    <h2>H. Action Plan</h2>
    <table border="1" cellpadding="6" cellspacing="0" width="100%" style="border-collapse:collapse; font-size:13px;">
      <thead><tr><th>Action</th><th>Responsible</th><th>Due Date</th><th>Priority</th><th>Status</th></tr></thead>
      <tbody>${actionRows || '<tr><td colspan="5">No action items.</td></tr>'}</tbody>
    </table>

    <h2>I. Next Week Plan</h2>
    <p>${esc(report.nextweekplan || 'Not yet specified.')}</p>
  </div>`;

  return { report, html, summaryCounts };
}

module.exports = { buildNarrativeAndHtml };
