// ============================================================================
// send-report-email.js — POST /api/send-report-email { reportId }
//
// Section 15/16 requirement: secure server-side email automation. SMTP
// credentials (SMTP_HOST/PORT/USER/PASS) are read ONLY from Netlify
// Environment Variables here — they are never present in any frontend file.
//
// Flow:
//  1. Load the report + its activities + detail records from the DB.
//  2. Rebuild the same narrative summary structure used by the frontend
//     preview (kept in sync by mirroring reportGenerator.js logic in
//     _reportNarrative.js) so the emailed report matches what the
//     agronomist previewed.
//  3. Resolve recipients from EmailRecipients (configurable by Administrator)
//     with a fallback to DEFAULT_MANAGER_EMAIL / DEFAULT_CC_EMAILS env vars.
//  4. Send via nodemailer (SMTP) with the HTML report as the email body.
//  5. Log the result to EmailLog and update WeeklyReports.EmailStatus.
// ============================================================================
const nodemailer = require('nodemailer');
const { query, jsonResponse, notConfiguredResponse } = require('./_db');
const { requireAuth } = require('./_auth');
const { buildNarrativeAndHtml } = require('./_reportNarrative');

function getTransport() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

async function resolveRecipients(regionId) {
  const result = await query(
    `SELECT * FROM EmailRecipients WHERE Active = TRUE AND (RegionID = $1 OR RegionID IS NULL)`,
    [regionId || null]
  );
  const to = result.rows.filter((r) => r.recipientrole === 'TO').map((r) => r.email);
  const cc = result.rows.filter((r) => r.recipientrole === 'CC').map((r) => r.email);
  const bcc = result.rows.filter((r) => r.recipientrole === 'BCC').map((r) => r.email);

  return {
    to: to.length ? to : (process.env.DEFAULT_MANAGER_EMAIL ? [process.env.DEFAULT_MANAGER_EMAIL] : []),
    cc: cc.length ? cc : (process.env.DEFAULT_CC_EMAILS ? process.env.DEFAULT_CC_EMAILS.split(',').map((s) => s.trim()) : []),
    bcc,
  };
}

exports.handler = async (event) => {
  let session;
  try { session = requireAuth(event); } catch (e) { return jsonResponse(e.statusCode || 401, { error: e.message }); }
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const { reportId } = JSON.parse(event.body || '{}');
    if (!reportId) return jsonResponse(400, { error: 'reportId is required.' });

    const { report, html, summaryCounts } = await buildNarrativeAndHtml(reportId);
    if (!report) return jsonResponse(404, { error: 'Report not found.' });

    const recipients = await resolveRecipients(report.regionid);
    if (!recipients.to.length) {
      return jsonResponse(422, { error: 'No email recipients configured. An Administrator must configure EmailRecipients or DEFAULT_MANAGER_EMAIL.' });
    }

    const subject = `Agronomist Weekly Report – Week ${report.weeknumber} – ${report.agronomistname || ''} – ${report.regionname || ''}`;
    const bodyIntro = `
      <p>Dear Manager,</p>
      <p>Please find below the Agronomist Weekly Report for Week ${report.weeknumber} covering
      ${new Date(report.startdate).toLocaleDateString()} – ${new Date(report.enddate).toLocaleDateString()}.</p>
      <p><b>Key activities:</b></p>
      <ul>
        <li>Farmer visits: ${summaryCounts.farmerVisits}</li>
        <li>Training sessions: ${summaryCounts.trainings}</li>
        <li>Supplier visits: ${summaryCounts.supplierVisits}</li>
        <li>Farmers contacted: ${summaryCounts.farmersContacted}</li>
      </ul>
    `;
    const bodyOutro = `<p>Regards,<br/>${report.agronomistname || ''}</p><hr/>`;
    const fullHtml = bodyIntro + bodyOutro + html;

    const transport = getTransport();
    if (!transport) {
      // SMTP not configured yet — do not fail hard; report stays queued so
      // sync.js retries once an admin finishes configuring SMTP env vars.
      await query(`UPDATE WeeklyReports SET EmailStatus = 'not_sent' WHERE ReportID = $1`, [reportId]);
      return jsonResponse(503, { error: 'SMTP is not configured on the server yet (set SMTP_HOST/SMTP_USER/SMTP_PASS in Netlify environment variables).' });
    }

    try {
      await transport.sendMail({
        from: process.env.EMAIL_FROM || process.env.SMTP_USER,
        to: recipients.to.join(', '),
        cc: recipients.cc.join(', '),
        bcc: recipients.bcc.join(', '),
        subject,
        html: fullHtml,
      });
      await query(
        `INSERT INTO EmailLog (ReportID, ToAddresses, CcAddresses, Subject, Status) VALUES ($1,$2,$3,$4,'sent')`,
        [reportId, recipients.to.join(', '), recipients.cc.join(', '), subject]
      );
      await query(`UPDATE WeeklyReports SET EmailStatus = 'sent', EmailSentAt = now() WHERE ReportID = $1`, [reportId]);
      return jsonResponse(200, { ok: true, sentTo: recipients.to, cc: recipients.cc });
    } catch (sendErr) {
      await query(
        `INSERT INTO EmailLog (ReportID, ToAddresses, CcAddresses, Subject, Status, ErrorMessage) VALUES ($1,$2,$3,$4,'failed',$5)`,
        [reportId, recipients.to.join(', '), recipients.cc.join(', '), subject, sendErr.message]
      );
      await query(`UPDATE WeeklyReports SET EmailStatus = 'failed' WHERE ReportID = $1`, [reportId]);
      console.error('send-report-email SMTP error', sendErr);
      return jsonResponse(502, { error: 'Email could not be sent: ' + sendErr.message });
    }
  } catch (e) {
    if (e.notConfigured) return notConfiguredResponse();
    console.error('send-report-email error', e);
    return jsonResponse(500, { error: 'Failed to send report email.' });
  }
};
