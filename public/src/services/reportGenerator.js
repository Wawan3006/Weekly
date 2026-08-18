// ============================================================================
// reportGenerator.js — builds the Weekly Narrative Report (Section 13) and the
// full Weekly Report Template (Section 14) from a week's Activities + detail
// records. Runs entirely client-side so report preview works offline; the
// same structure is reused server-side for the emailed HTML report
// (see netlify/functions/send-report-email.js which expects this same shape).
// ============================================================================

import { ACTIVITY_TYPE_LABELS, fmtDate, escapeHtml, groupBy } from '../utils/utils.js';

function countBy(activities, type) {
  return activities.filter((a) => a.ActivityType === type).length;
}

function uniqueLocations(activities) {
  return [...new Set(activities.map((a) => a.Location).filter(Boolean))];
}

// ---- 1. Executive Summary --------------------------------------------------
function buildExecutiveSummary(ctx) {
  const { activities, farmerVisits, trainings, supplierVisits, week } = ctx;
  const farmersContacted = new Set(farmerVisits.map((v) => v.FarmerID).filter(Boolean)).size
    || farmerVisits.length;
  const trainingParticipants = trainings.reduce((sum, t) => sum + (t.ParticipantCount || 0), 0);
  const parts = [];
  parts.push(
    `During Week ${week.weekNumber} (${fmtDate(week.startDate)}–${fmtDate(week.endDate)}), ` +
    `${activities.length} field activities were recorded, comprising ${countBy(activities, 'farmer_visit')} farmer visits, ` +
    `${countBy(activities, 'farm_plot_visit')} farm/plot visits, ${countBy(activities, 'farmer_training')} training session(s), ` +
    `and ${countBy(activities, 'supplier_visit')} supplier visit(s).`
  );
  if (farmersContacted) parts.push(`A total of ${farmersContacted} farmers were contacted directly this week.`);
  if (trainingParticipants) parts.push(`${trainingParticipants} participants attended training sessions.`);
  const locations = uniqueLocations(activities);
  if (locations.length) parts.push(`Activities covered ${locations.length} location(s): ${locations.slice(0, 6).join(', ')}${locations.length > 6 ? ', and others' : ''}.`);
  return parts.join(' ');
}

// ---- 2. Farmer Visits summary ----------------------------------------------
function buildFarmerVisitsSummary(ctx) {
  const { activities, farmerVisits, farmersById } = ctx;
  const visitActivities = activities.filter((a) => a.ActivityType === 'farmer_visit');
  if (!visitActivities.length) return { text: 'No farmer visits were recorded this week.', rows: [] };

  const locations = uniqueLocations(visitActivities);
  const issues = farmerVisits.map((v) => v.PestObservation || v.DiseaseObservation).filter(Boolean);
  const recs = activities.filter((a) => a.ActivityType === 'farmer_visit' && a.Recommendation).map((a) => a.Recommendation);

  const text = [
    `${visitActivities.length} farmer visit(s) were conducted across ${locations.length} location(s) (${locations.slice(0, 5).join(', ')}${locations.length > 5 ? '…' : ''}).`,
    issues.length ? `Key farmer issues observed: ${issues.slice(0, 3).join('; ')}.` : 'No significant pest/disease issues were reported.',
    recs.length ? `Recommendations provided: ${recs.slice(0, 3).join('; ')}.` : '',
  ].filter(Boolean).join(' ');

  const rows = visitActivities.map((a) => {
    const visit = farmerVisits.find((v) => v.ActivityID === a.ActivityID) || {};
    const farmer = farmersById[visit.FarmerID] || {};
    return {
      date: a.ActivityDate, farmer: farmer.FarmerName || '—', location: a.Location || '—',
      cropCondition: visit.CropCondition || '—', findings: a.Findings || '—',
    };
  });
  return { text, rows };
}

// ---- 3. Farmer Training summary --------------------------------------------
function buildTrainingSummary(ctx) {
  const { activities, trainings } = ctx;
  const trainingActivities = activities.filter((a) => a.ActivityType === 'farmer_training');
  if (!trainingActivities.length) return { text: 'No training sessions were conducted this week.', rows: [] };

  const totalParticipants = trainings.reduce((sum, t) => sum + (t.ParticipantCount || 0), 0);
  const topics = [...new Set(trainings.flatMap((t) => t.Topics || []))];
  const locations = uniqueLocations(trainingActivities);

  const text = [
    `${trainingActivities.length} training session(s) were held, reaching ${totalParticipants} participants across ${locations.length} location(s).`,
    topics.length ? `Topics covered: ${topics.join(', ')}.` : '',
  ].filter(Boolean).join(' ');

  const rows = trainingActivities.map((a) => {
    const t = trainings.find((x) => x.ActivityID === a.ActivityID) || {};
    return {
      date: a.ActivityDate, topic: (t.Topics || []).join(', ') || '—',
      location: a.Location || '—', participants: t.ParticipantCount || 0,
      findings: t.KeyFindings || a.Findings || '—',
    };
  });
  return { text, rows };
}

// ---- 4. Supplier Visits summary --------------------------------------------
function buildSupplierSummary(ctx) {
  const { activities, supplierVisits, suppliersById } = ctx;
  const supplierActivities = activities.filter((a) => a.ActivityType === 'supplier_visit');
  if (!supplierActivities.length) return { text: 'No supplier visits were conducted this week.', rows: [] };

  const issues = supplierVisits.map((s) => s.IssuesIdentified).filter(Boolean);
  const text = [
    `${supplierActivities.length} supplier visit(s) were conducted.`,
    issues.length ? `Issues identified: ${issues.slice(0, 3).join('; ')}.` : 'No significant supply/quality issues were identified.',
  ].join(' ');

  const rows = supplierActivities.map((a) => {
    const sv = supplierVisits.find((x) => x.ActivityID === a.ActivityID) || {};
    const supplier = suppliersById[sv.SupplierID] || {};
    return {
      date: a.ActivityDate, supplier: supplier.SupplierName || '—', purpose: sv.Purpose || '—',
      findings: sv.QualityObservations || a.Findings || '—', action: sv.ActionRequired || a.ActionRequired || '—',
    };
  });
  return { text, rows };
}

// ---- 5. Crop Condition summary ---------------------------------------------
function buildCropConditionSummary(ctx) {
  const { farmerVisits, farmPlots } = ctx;
  const flowering = [...farmerVisits.map((v) => v.Flowering), ...farmPlots.map((p) => p.FloweringPct)].filter(Boolean);
  const fruitSet = [...farmerVisits.map((v) => v.FruitSet), ...farmPlots.map((p) => p.FruitSetPct)].filter(Boolean);
  const pest = farmerVisits.map((v) => v.PestObservation).filter(Boolean);
  const disease = farmerVisits.map((v) => v.DiseaseObservation).filter(Boolean);

  if (!flowering.length && !fruitSet.length && !pest.length && !disease.length) {
    return 'No specific crop condition observations were recorded this week.';
  }
  const parts = [];
  if (flowering.length) parts.push(`Flowering observed at ${flowering.length} location(s).`);
  if (fruitSet.length) parts.push(`Fruit set progress noted at ${fruitSet.length} location(s).`);
  parts.push(pest.length ? `Pest observations reported: ${pest.slice(0, 3).join('; ')}.` : 'No pest issues reported.');
  parts.push(disease.length ? `Disease observations reported: ${disease.slice(0, 3).join('; ')}.` : 'No disease issues reported.');
  return parts.join(' ');
}

// ---- 6. Sustainability / Certification -------------------------------------
function buildSustainabilitySummary(ctx) {
  const { activities, trainings } = ctx;
  const certActivities = activities.filter((a) => ['certification_activity', 'sustainability_activity'].includes(a.ActivityType));
  const certTopics = trainings.flatMap((t) => t.Topics || []).filter((t) =>
    ['4C Code of Conduct', 'Rainforest Alliance', 'EUDR', 'Traceability', 'Sustainability'].includes(t));
  if (!certActivities.length && !certTopics.length) return 'No certification/sustainability-specific activities were recorded this week.';
  const parts = [];
  if (certActivities.length) parts.push(`${certActivities.length} certification/sustainability activity(ies) were recorded.`);
  if (certTopics.length) parts.push(`Related training topics covered: ${[...new Set(certTopics)].join(', ')}.`);
  return parts.join(' ');
}

// ---- 7. Key Issues ----------------------------------------------------------
function buildKeyIssues(ctx) {
  const { activities } = ctx;
  return activities
    .filter((a) => a.Priority === 'high' || a.Priority === 'critical')
    .map((a) => `[${a.Priority.toUpperCase()}] ${ACTIVITY_TYPE_LABELS[a.ActivityType] || a.ActivityType} — ${a.Location || ''}: ${a.Findings || a.Description || ''}`);
}

export function generateWeeklyNarrative(ctx) {
  const farmerVisitsPart = buildFarmerVisitsSummary(ctx);
  const trainingPart = buildTrainingSummary(ctx);
  const supplierPart = buildSupplierSummary(ctx);

  return {
    executiveSummary: buildExecutiveSummary(ctx),
    farmerVisits: farmerVisitsPart,
    training: trainingPart,
    supplierVisits: supplierPart,
    cropCondition: buildCropConditionSummary(ctx),
    sustainability: buildSustainabilitySummary(ctx),
    keyIssues: buildKeyIssues(ctx),
  };
}

// Build the day-grouped timeline used on the Weekly Report Dashboard (Section 12).
export function buildTimeline(activities) {
  const byDay = groupBy(activities, (a) => fmtDate(a.ActivityDate, { weekday: 'long' }).split(',')[0] || new Date(a.ActivityDate).toLocaleDateString('en-GB', { weekday: 'long' }));
  const order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const dayNameOf = (a) => new Date(a.ActivityDate).toLocaleDateString('en-GB', { weekday: 'long' });
  const grouped = {};
  activities.forEach((a) => {
    const day = dayNameOf(a);
    (grouped[day] = grouped[day] || []).push(a);
  });
  return order.filter((d) => grouped[d]).map((d) => ({ day: d, activities: grouped[d] }));
}

// ---- Full HTML report (used for in-app preview AND as the emailed report
// body, so preview always matches exactly what the manager receives). ----
export function renderReportHtml(report, ctx, narrative, actionPlans = []) {
  const { activities, farmerVisits, trainings, supplierVisits, farmersById, suppliersById, week } = ctx;

  const activityRows = activities.map((a) => `
    <tr>
      <td>${escapeHtml(fmtDate(a.ActivityDate))}</td>
      <td>${escapeHtml(ACTIVITY_TYPE_LABELS[a.ActivityType] || a.ActivityType)}</td>
      <td>${escapeHtml(a.Location || '—')}</td>
      <td>${escapeHtml(a.Findings || a.Description || '—')}</td>
      <td>${escapeHtml(a.ActionRequired || '—')}</td>
    </tr>`).join('');

  const trainingRows = trainings.map((t) => {
    const a = activities.find((x) => x.ActivityID === t.ActivityID) || {};
    return `<tr>
      <td>${escapeHtml(fmtDate(a.ActivityDate))}</td>
      <td>${escapeHtml((t.Topics || []).join(', '))}</td>
      <td>${escapeHtml(a.Location || '—')}</td>
      <td>${t.ParticipantCount || 0}</td>
      <td>${escapeHtml(t.KeyFindings || '—')}</td>
    </tr>`;
  }).join('');

  const supplierRows = supplierVisits.map((s) => {
    const a = activities.find((x) => x.ActivityID === s.ActivityID) || {};
    const supplier = suppliersById[s.SupplierID] || {};
    return `<tr>
      <td>${escapeHtml(fmtDate(a.ActivityDate))}</td>
      <td>${escapeHtml(supplier.SupplierName || '—')}</td>
      <td>${escapeHtml(s.Purpose || '—')}</td>
      <td>${escapeHtml(s.QualityObservations || '—')}</td>
      <td>${escapeHtml(s.ActionRequired || '—')}</td>
    </tr>`;
  }).join('');

  const actionRows = actionPlans.map((a) => `
    <tr>
      <td>${escapeHtml(a.Action)}</td>
      <td>${escapeHtml(a.ResponsiblePerson || '—')}</td>
      <td>${escapeHtml(fmtDate(a.DueDate))}</td>
      <td>${escapeHtml(a.Priority || '—')}</td>
      <td>${escapeHtml(a.Status || 'open')}</td>
    </tr>`).join('');

  const keyIssuesHtml = narrative.keyIssues.length
    ? `<ul>${narrative.keyIssues.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`
    : '<p>No high-priority issues were identified this week.</p>';

  return `
  <div style="font-family: Arial, sans-serif; color:#21301f; max-width:800px; margin:0 auto;">
    <h1 style="color:#2e5b34; margin-bottom:2px;">AGRONOMIST WEEKLY REPORT</h1>
    <p style="margin:0 0 16px 0; color:#5f6f5c;">
      Reporting Week: <b>Week ${week.weekNumber}</b><br/>
      Period: ${fmtDate(week.startDate)} – ${fmtDate(week.endDate)}<br/>
      Agronomist: <b>${escapeHtml(report.AgronomistName || '')}</b><br/>
      Region: <b>${escapeHtml(report.RegionName || '')}</b>
    </p>
    <hr/>
    <h2>A. Weekly Summary</h2>
    <p>${escapeHtml(narrative.executiveSummary)}</p>

    <h2>B. Weekly Activities</h2>
    <table border="1" cellpadding="6" cellspacing="0" width="100%" style="border-collapse:collapse; font-size:13px;">
      <thead><tr><th>Date</th><th>Activity</th><th>Location</th><th>Key Findings</th><th>Action</th></tr></thead>
      <tbody>${activityRows || '<tr><td colspan="5">No activities recorded.</td></tr>'}</tbody>
    </table>

    <h2>C. Farmer Visits</h2>
    <p>${escapeHtml(narrative.farmerVisits.text)}</p>

    <h2>D. Farmer Training</h2>
    <table border="1" cellpadding="6" cellspacing="0" width="100%" style="border-collapse:collapse; font-size:13px;">
      <thead><tr><th>Date</th><th>Topic</th><th>Location</th><th>Participants</th><th>Key Findings</th></tr></thead>
      <tbody>${trainingRows || '<tr><td colspan="5">No training conducted.</td></tr>'}</tbody>
    </table>

    <h2>E. Supplier Visits</h2>
    <table border="1" cellpadding="6" cellspacing="0" width="100%" style="border-collapse:collapse; font-size:13px;">
      <thead><tr><th>Date</th><th>Supplier</th><th>Purpose</th><th>Findings</th><th>Action</th></tr></thead>
      <tbody>${supplierRows || '<tr><td colspan="5">No supplier visits.</td></tr>'}</tbody>
    </table>

    <h2>F. Crop Condition</h2>
    <p>${escapeHtml(narrative.cropCondition)}</p>

    <h2>G. Key Issues</h2>
    ${keyIssuesHtml}

    <h2>H. Action Plan</h2>
    <table border="1" cellpadding="6" cellspacing="0" width="100%" style="border-collapse:collapse; font-size:13px;">
      <thead><tr><th>Action</th><th>Responsible</th><th>Due Date</th><th>Priority</th><th>Status</th></tr></thead>
      <tbody>${actionRows || '<tr><td colspan="5">No action items.</td></tr>'}</tbody>
    </table>

    <h2>I. Next Week Plan</h2>
    <p>${escapeHtml(report.NextWeekPlan || 'Not yet specified.')}</p>

    <h2>J. Photo Documentation</h2>
    <p style="color:#5f6f5c;">Photos are attached / available in the app under each activity.</p>
  </div>`;
}
