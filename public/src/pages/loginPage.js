// ============================================================================
// loginPage.js — Login screen (start of the Section 27 workflow).
// ============================================================================
import { login } from '../services/auth.js';
import { toast } from '../utils/utils.js';
import { DEMO_USERS } from '../data-seed.js';

export function renderLoginPage(root, onLoggedIn) {
  root.innerHTML = `
    <div class="login-wrap">
      <div class="login-card">
        <div class="login-logo">🌱</div>
        <div class="login-title">Agronomist Weekly Report</div>
        <div class="login-sub">Field data collection &amp; automated weekly reporting</div>
        <form id="loginForm">
          <div class="form-group">
            <label>Email</label>
            <input type="email" name="email" required placeholder="you@example.com" />
          </div>
          <div class="form-group">
            <label>Password</label>
            <input type="password" name="password" required placeholder="••••••••" />
          </div>
          <button type="submit" class="btn btn-primary btn-block">Sign In</button>
        </form>
        <div class="demo-users">
          Demo accounts (offline-capable):
          ${DEMO_USERS.map((u) => `<button type="button" class="demo-user-btn" data-email="${u.Email}" data-pass="${u.password}">${u.Name} — ${u.Role}</button>`).join('')}
        </div>
      </div>
    </div>
  `;

  const form = root.querySelector('#loginForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const email = fd.get('email');
    const password = fd.get('password');
    const result = await login(email, password);
    if (result.ok) {
      toast(`Welcome, ${result.user.Name}${result.demoMode ? ' (offline demo mode)' : ''}.`, 'success');
      onLoggedIn(result.user);
    } else {
      toast(result.error || 'Login failed.', 'error');
    }
  });

  root.querySelectorAll('.demo-user-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      form.querySelector('[name="email"]').value = btn.getAttribute('data-email');
      form.querySelector('[name="password"]').value = btn.getAttribute('data-pass');
    });
  });
}
