// ============================================================================
// app.js — application entry point + hash-based router.
//
// Why hash-routing + plain ES modules (no framework/bundler):
//  * Netlify serves this as a static SPA; hash routes need no server-side
//    rewrite rules to work offline (the app shell is cached by the service
//    worker, and the router itself decides what to render for any #/path,
//    so a returning offline user landing on any deep link still works).
//  * No npm/build toolchain dependency risk — the whole frontend runs from
//    plain <script type="module"> files, which keeps GitHub → Netlify CI/CD
//    (Section 25) simple: `node build.js` only verifies files exist.
// ============================================================================
import { DB } from './services/db.js';
import { restoreSession, getCurrentUser } from './services/auth.js';
import { initSyncEngine } from './services/sync.js';
import { renderHeader, renderBottomNav } from './components/ui.js';
import { toast } from './utils/utils.js';

import { renderLoginPage } from './pages/loginPage.js';
import { renderHomePage } from './pages/homePage.js';
import { renderWeeklyReportPage } from './pages/weeklyReportPage.js';
import { renderActivitiesPage } from './pages/activitiesPage.js';
import { renderFarmersPage } from './pages/farmersPage.js';
import { renderTrainingPage } from './pages/trainingPage.js';
import { renderSuppliersPage } from './pages/suppliersPage.js';
import { renderMapPage } from './pages/mapPage.js';
import { renderReportsPage } from './pages/reportsPage.js';
import { renderManagerDashboardPage } from './pages/managerDashboardPage.js';
import { renderAdminPage } from './pages/adminPage.js';
import { renderProfilePage } from './pages/profilePage.js';

const appRoot = document.getElementById('app');

function navigate(hash) {
  if (window.location.hash === hash) { route(); return; }
  window.location.hash = hash;
}

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const queryParams = Object.fromEntries(new URLSearchParams(queryPart || ''));
  return { segments, queryParams };
}

async function route() {
  const user = getCurrentUser();
  const { segments, queryParams } = parseHash();
  const page = segments[0] || 'home';

  if (!user) {
    renderLoginPage(appRoot, async () => { window.location.hash = '#/home'; route(); });
    return;
  }

  appRoot.innerHTML = `
    ${renderHeader(page, user)}
    <main class="app-main" id="mainContent"></main>
    ${renderBottomNav(page)}
  `;
  document.querySelector('#syncPillHeader') && (await import('./hooks/useOnlineStatus.js')).renderSyncPill(document.querySelector('#syncPillHeader'));

  const main = document.getElementById('mainContent');

  try {
    switch (page) {
      case 'home':
        if (user.Role === 'manager' || user.Role === 'admin') {
          await renderManagerDashboardPage(main);
        } else {
          await renderHomePage(main, navigate);
        }
        break;
      case 'weekly-report':
        await renderWeeklyReportPage(main, navigate, queryParams);
        break;
      case 'activity':
        // #/activity/new or #/activity/new/{type}
        await renderActivitiesPage(main, navigate, { mode: segments[1], type: segments[2] });
        break;
      case 'activities':
        await renderActivitiesPage(main, navigate, {});
        break;
      case 'farmers':
        await renderFarmersPage(main);
        break;
      case 'training':
        await renderTrainingPage(main, navigate);
        break;
      case 'suppliers':
        await renderSuppliersPage(main);
        break;
      case 'map':
        await renderMapPage(main);
        break;
      case 'reports':
        await renderReportsPage(main);
        break;
      case 'admin':
        if (user.Role !== 'admin') { main.innerHTML = '<div class="card">Access denied.</div>'; break; }
        await renderAdminPage(main);
        break;
      case 'profile':
        await renderProfilePage(main, navigate);
        break;
      default:
        main.innerHTML = '<div class="card">Page not found.</div>';
    }
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="card"><p class="muted">Something went wrong loading this page.</p><pre style="white-space:pre-wrap;font-size:0.75rem;">${e.message}</pre></div>`;
  }
}

async function bootstrap() {
  await DB.open();
  await restoreSession();
  initSyncEngine();

  window.addEventListener('hashchange', route);
  if (!window.location.hash) window.location.hash = '#/home';

  document.getElementById('bootLoader')?.remove();
  await route();

  if (!navigator.onLine) toast('You are offline — the app will continue to work and sync automatically once connectivity returns.', 'info', 4500);
}

bootstrap();
