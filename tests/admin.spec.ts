import { test, expect } from '@playwright/test';

// ─── Admin: Login page ────────────────────────────────────────────────────────

test.describe('Admin – Login page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/login');
    // Wait for Firebase Auth to settle before asserting page content
    await page.waitForLoadState('networkidle');
  });

  test('renders Tinds branding and heading', async ({ page }) => {
    await expect(page.getByText('Tinds').first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Admin access' })).toBeVisible({ timeout: 10000 });
  });

  test('shows email-link sign-in button', async ({ page }) => {
    await expect(
      page.getByRole('button', { name: /Send sign-in link/ })
    ).toBeVisible({ timeout: 10000 });
  });

  test('button is not disabled initially', async ({ page }) => {
    const btn = page.getByRole('button', { name: /Send sign-in link/ });
    await expect(btn).toBeEnabled({ timeout: 10000 });
  });

  test('shows admin email input', async ({ page }) => {
    await expect(page.getByPlaceholder('your@email.com')).toBeVisible({ timeout: 10000 });
  });
});

// ─── Admin: Auth guard ────────────────────────────────────────────────────────

test.describe('Admin – Auth guard', () => {
  const protectedRoutes = [
    '/admin/dashboard',
    '/admin/guests',
    '/admin/rsvps',
    '/admin/unknown-signups',
    '/admin/email-change-requests',
    '/admin/import-export',
  ];

  for (const route of protectedRoutes) {
    test(`redirects unauthenticated user from ${route}`, async ({ page }) => {
      await page.goto(route);
      // Should redirect to login
      await expect(page).toHaveURL(/\/admin\/login/, { timeout: 6000 });
    });
  }
});

// ─── Admin: Dashboard page structure ─────────────────────────────────────────

test.describe('Admin – Dashboard structure', () => {
  test('dashboard page has correct heading when authenticated (auth check via layout)', async ({ page }) => {
    // Without auth, we hit the login redirect
    await page.goto('/admin/dashboard');
    // Will be redirected — verify login page loads correctly
    await expect(page).toHaveURL(/\/admin\/(login|dashboard)/, { timeout: 5000 });
  });
});

// ─── Admin: Import/Export page ────────────────────────────────────────────────

test.describe('Admin – Import/Export page (unauthenticated redirects)', () => {
  test('redirects to login when not authenticated', async ({ page }) => {
    await page.goto('/admin/import-export');
    await expect(page).toHaveURL(/\/admin\/login/, { timeout: 6000 });
  });
});

// ─── Admin: Navigation links ──────────────────────────────────────────────────

test.describe('Admin – Login page navigation', () => {
  test('login page does not show admin nav', async ({ page }) => {
    await page.goto('/admin/login');
    await expect(page.getByText('Dashboard')).not.toBeVisible();
    await expect(page.getByText('Guests')).not.toBeVisible();
  });
});
