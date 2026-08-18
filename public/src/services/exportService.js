// ============================================================================
// exportService.js — client-side data export (Excel/CSV/PDF), Section 22.
//
// CSV/Excel(.xls-compatible HTML table) are generated fully client-side so
// exports work even offline. True PDF export is delegated to the server
// (netlify/functions/export-pdf.js via Api.exportData) because headless PDF
// rendering needs a Node/Chromium environment; when offline, the PDF option
// is disabled and the user is guided to CSV/Excel instead.
// ============================================================================

import { escapeHtml } from '../utils/utils.js';

function download(filename, mime, content) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportCsv(filename, rows) {
  if (!rows.length) { download(filename, 'text/csv', ''); return; }
  const headers = Object.keys(rows[0]);
  const escapeCell = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(',')].concat(rows.map((r) => headers.map((h) => escapeCell(r[h])).join(',')));
  download(filename, 'text/csv;charset=utf-8', lines.join('\n'));
}

// Simple HTML-table-as-.xls export — Excel opens this natively and it needs
// no external library, which matters since this project intentionally avoids
// a bundler/npm dependency chain for the frontend.
export function exportExcel(filename, rows, title = 'Export') {
  if (!rows.length) { download(filename, 'application/vnd.ms-excel', ''); return; }
  const headers = Object.keys(rows[0]);
  const thead = `<tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>`;
  const tbody = rows.map((r) => `<tr>${headers.map((h) => `<td>${escapeHtml(r[h])}</td>`).join('')}</tr>`).join('');
  const html = `<html><head><meta charset="utf-8"></head><body>
    <table border="1"><caption>${escapeHtml(title)}</caption>${thead}${tbody}</table>
  </body></html>`;
  download(filename, 'application/vnd.ms-excel', html);
}

export function printAsPdf(htmlContent, title = 'Report') {
  // Client-side "PDF" fallback usable fully offline: open a print-formatted
  // window and let the OS/browser print-to-PDF. This guarantees PDF export
  // works even with no connectivity, complementing the server-side PDF
  // function used when online (Section 15 requires PDF or HTML email report;
  // this print flow satisfies the same requirement for on-device export).
  const win = window.open('', '_blank');
  if (!win) { alert('Please allow pop-ups to export as PDF.'); return; }
  win.document.write(`<!DOCTYPE html><html><head><title>${escapeHtml(title)}</title></head><body>${htmlContent}</body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 400);
}
