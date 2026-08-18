// ============================================================================
// utils.js — small shared helpers used across the app.
// ============================================================================

export function uid(prefix = 'ID') {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function nowIso() {
  return new Date().toISOString();
}

export function fmtDate(d, opts = {}) {
  if (!d) return '';
  const date = (d instanceof Date) ? d : new Date(d);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', ...opts });
}

export function fmtDateTime(d) {
  if (!d) return '';
  const date = (d instanceof Date) ? d : new Date(d);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function toDateInputValue(d) {
  const date = (d instanceof Date) ? d : new Date(d);
  if (isNaN(date.getTime())) return '';
  const off = date.getTimezoneOffset();
  const local = new Date(date.getTime() - off * 60000);
  return local.toISOString().slice(0, 10);
}

// ISO 8601 week number (Mon–Sun weeks), matching the "Week 33" style used in
// the spec.
export function isoWeekInfo(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const weekNumber = 1 + Math.round(((d - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);

  const monday = new Date(date);
  const dow = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - dow);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  return {
    weekNumber,
    weekYear: d.getUTCFullYear(),
    startDate: monday,
    endDate: sunday,
  };
}

export function weekLabel(weekNumber, startDate, endDate) {
  const sameMonth = startDate.getMonth() === endDate.getMonth();
  const startStr = startDate.toLocaleDateString('en-GB', { day: 'numeric', month: sameMonth ? undefined : 'short' });
  const endStr = endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return `Week ${weekNumber} · ${startStr}–${endStr}`;
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function qs(sel, root = document) { return root.querySelector(sel); }
export function qsa(sel, root = document) { return Array.from(root.querySelectorAll(sel)); }

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([k, v]) => {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, v);
  });
  (Array.isArray(children) ? children : [children]).forEach((c) => {
    if (c === null || c === undefined) return;
    node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  });
  return node;
}

let toastHost = null;
export function toast(message, type = 'info', duration = 3200) {
  if (!toastHost) {
    toastHost = document.getElementById('toastHost');
    if (!toastHost) {
      toastHost = document.createElement('div');
      toastHost.id = 'toastHost';
      document.body.appendChild(toastHost);
    }
  }
  const node = el('div', { class: `toast ${type}` }, message);
  toastHost.appendChild(node);
  setTimeout(() => node.remove(), duration);
}

export function debounce(fn, ms = 300) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export function groupBy(arr, keyFn) {
  return arr.reduce((acc, item) => {
    const k = keyFn(item);
    (acc[k] = acc[k] || []).push(item);
    return acc;
  }, {});
}

export function sortByDateDesc(arr, key = 'ActivityDate') {
  return [...arr].sort((a, b) => new Date(b[key]) - new Date(a[key]));
}

export const ACTIVITY_TYPE_LABELS = {
  farmer_visit: 'Farmer Visit',
  farmer_training: 'Farmer Training',
  supplier_visit: 'Supplier Visit',
  farm_plot_visit: 'Farm/Plot Visit',
  internal_meeting: 'Internal Meeting',
  field_inspection: 'Field Inspection',
  crop_monitoring: 'Crop Monitoring',
  certification_activity: 'Certification Activity',
  sustainability_activity: 'Sustainability Activity',
  other: 'Other',
};

export const ACTIVITY_TYPE_ICONS = {
  farmer_visit: '👨‍🌾',
  farmer_training: '📚',
  supplier_visit: '🚚',
  farm_plot_visit: '🌾',
  internal_meeting: '🗒️',
  field_inspection: '🔍',
  crop_monitoring: '🌱',
  certification_activity: '📜',
  sustainability_activity: '♻️',
  other: '📌',
};

export const REPORT_STATUS_LABELS = {
  draft: 'Draft',
  in_progress: 'In Progress',
  submitted: 'Submitted',
  under_review: 'Under Review',
  approved: 'Approved',
  returned_for_revision: 'Returned for Revision',
};

export const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' };

export const PHOTO_CATEGORIES = [
  'Farmer Visit', 'Farm', 'Coffee Trees', 'Flowering', 'Fruit Set', 'Cherries',
  'Pest', 'Disease', 'Training', 'Attendance', 'Supplier', 'Soil', 'Other',
];

export const TRAINING_TOPICS = [
  'Good Agricultural Practices', 'Coffee Harvesting', 'Post-Harvest Handling',
  'Fertilizer Management', 'Integrated Pest Management', 'Pesticide Safety',
  'Soil Conservation', 'Water Conservation', 'Shade Management', 'Sustainability',
  '4C Code of Conduct', 'Rainforest Alliance', 'EUDR', 'Traceability',
  'Occupational Health and Safety', 'Other',
];
