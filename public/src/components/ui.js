// ============================================================================
// ui.js — small reusable UI-building helpers (header, bottom nav, badges).
// Kept framework-free (plain DOM strings) to avoid needing a bundler.
// ============================================================================
import { REPORT_STATUS_LABELS, PRIORITY_LABELS } from '../utils/utils.js';

export function statusBadge(status) {
  const label = REPORT_STATUS_LABELS[status] || status;
  return `<span class="badge badge-${status}">${label}</span>`;
}

export function priorityBadge(priority) {
  const label = PRIORITY_LABELS[priority] || priority;
  return `<span class="badge badge-${priority}">${label}</span>`;
}

const NAV_ITEMS = [
  { key: 'home', icon: '🏠', label: 'Home', href: '#/home' },
  { key: 'weekly-report', icon: '📋', label: 'Report', href: '#/weekly-report' },
  { key: 'activities', icon: '📝', label: 'Activities', href: '#/activities' },
  { key: 'map', icon: '🗺️', label: 'Map', href: '#/map' },
  { key: 'profile', icon: '👤', label: 'Profile', href: '#/profile' },
];

const DESKTOP_NAV_ITEMS = [
  { key: 'home', label: 'Home', href: '#/home' },
  { key: 'weekly-report', label: 'Weekly Report', href: '#/weekly-report' },
  { key: 'activities', label: 'Activities', href: '#/activities' },
  { key: 'farmers', label: 'Farmers', href: '#/farmers' },
  { key: 'training', label: 'Training', href: '#/training' },
  { key: 'suppliers', label: 'Suppliers', href: '#/suppliers' },
  { key: 'map', label: 'Map', href: '#/map' },
  { key: 'reports', label: 'Reports', href: '#/reports' },
  { key: 'admin', label: 'Admin', href: '#/admin' },
  { key: 'profile', label: 'Profile', href: '#/profile' },
];

export function renderHeader(activeKey, user) {
  const desktopLinks = DESKTOP_NAV_ITEMS
    .filter((i) => i.key !== 'reports' || (user && user.Role !== 'agronomist'))
    .filter((i) => i.key !== 'admin' || (user && user.Role === 'admin'))
    .map((i) => `<a href="${i.href}" class="${i.key === activeKey ? 'active' : ''}">${i.label}</a>`)
    .join('');
  return `
    <header class="app-header">
      <div class="title">🌱 Agronomist Weekly Report</div>
      <nav class="desktop-nav">${desktopLinks}</nav>
      <div class="header-actions">
        <div id="syncPillHeader"></div>
        <a href="#/profile" class="icon-btn" title="Profile">👤</a>
      </div>
    </header>`;
}

export function renderBottomNav(activeKey) {
  const links = NAV_ITEMS.map((i) =>
    `<a href="${i.href}" class="${i.key === activeKey ? 'active' : ''}"><span class="nav-icon">${i.icon}</span>${i.label}</a>`
  ).join('');
  return `<nav class="bottom-nav">${links}</nav>`;
}

export function emptyState(icon, text, actionHtml = '') {
  return `<div class="empty-state"><div class="empty-icon">${icon}</div><div>${text}</div>${actionHtml}</div>`;
}
