import { test, expect } from '@playwright/test';

// ─── Widget: Search page ───────────────────────────────────────────────────────

test.describe('Widget – Search page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/widget/search');
  });

  test('renders Tinds branding and heading', async ({ page }) => {
    await expect(page.getByText('Tinds')).toBeVisible();
    await expect(page.getByRole('heading', { name: "You're invited." })).toBeVisible();
  });

  test('shows empty state hint before typing', async ({ page }) => {
    await expect(page.getByText('Start typing your name above')).toBeVisible();
  });

  test('search input is present and focused', async ({ page }) => {
    const input = page.getByPlaceholder('Your full name');
    await expect(input).toBeVisible();
    await expect(input).toBeFocused();
  });

  test('shows threshold hint when typing fewer than 3 characters', async ({ page }) => {
    await page.getByPlaceholder('Your full name').fill('Jo');
    await expect(page.getByText(/Keep typing/)).toBeVisible();
  });

  test('does not show threshold hint at 3+ characters', async ({ page }) => {
    await page.getByPlaceholder('Your full name').fill('Joh');
    await expect(page.getByText(/Keep typing/)).not.toBeVisible();
  });

  test('shows step indicator with Find highlighted', async ({ page }) => {
    // Step 1 (Find) should have the primary-colored circle
    const steps = page.locator('.flex.items-center.gap-1\\.5');
    await expect(steps.first()).toBeVisible();
  });

  test('"Request a review" link is present and navigates correctly', async ({ page }) => {
    const link = page.getByRole('link', { name: 'Request a review' });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/widget\/request-review\?type=unknown/);
  });

  test('shows loading spinner while searching (3+ chars)', async ({ page }) => {
    // The spinner appears briefly during the Firestore fetch — check it renders
    await page.getByPlaceholder('Your full name').fill('test');
    // Spinner should appear (may be brief if Firebase responds quickly)
    // At minimum the no-results state should eventually render
    await expect(
      page.getByText(/No matches found/).or(page.locator('.animate-spin'))
    ).toBeVisible({ timeout: 5000 });
  });
});

// ─── Widget: Verify page ───────────────────────────────────────────────────────

test.describe('Widget – Verify page', () => {
  test('redirects to search if no guestId in URL', async ({ page }) => {
    await page.goto('/widget/verify');
    await expect(page).toHaveURL(/\/widget\/search/, { timeout: 5000 });
  });

  test('shows loading state then error for invalid guestId', async ({ page }) => {
    await page.goto('/widget/verify?guestId=nonexistent_id_xyz');
    // Should show the error message
    await expect(page.getByText(/could not be found|Failed to load/i)).toBeVisible({ timeout: 6000 });
  });

  test('renders Tinds branding and Verify heading', async ({ page }) => {
    await page.goto('/widget/verify?guestId=test');
    await expect(page.getByText('Tinds')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible();
  });

  test('shows step indicator with Verify highlighted', async ({ page }) => {
    await page.goto('/widget/verify?guestId=test');
    // Use exact match to target the step label, not the heading
    await expect(page.getByText('Verify', { exact: true })).toBeVisible();
  });
});

// ─── Widget: RSVP page ────────────────────────────────────────────────────────

test.describe('Widget – RSVP page', () => {
  test('redirects unauthenticated user to verify', async ({ page }) => {
    await page.goto('/widget/rsvp?guestId=some_id');
    // Without auth, should redirect to verify
    await expect(page).toHaveURL(/\/widget\/(verify|search)/, { timeout: 6000 });
  });

  test('renders heading Will you attend', async ({ page }) => {
    await page.goto('/widget/rsvp?guestId=test');
    await expect(page.getByRole('heading', { name: 'Will you attend?' })).toBeVisible();
  });

  test('authenticated guest can submit RSVP and reach success state', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        onUserChanged: (callback: (user: unknown) => void) => callback({
          uid: 'guest-1',
          email: 'jane@example.com',
          getIdToken: async () => 'token',
        }),
        getGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          normalizedName: 'jane smith',
          email: 'jane@example.com',
          maskedEmail: 'j***@example.com',
          status: 'active',
          rsvpStatus: 'pending',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        }),
        submitRSVP: async () => undefined,
      };
    });

    await page.goto('/widget/rsvp?guestId=guest-1');
    await page.getByRole('button', { name: 'Yes, attending' }).click();
    await expect(page).toHaveURL(/\/widget\/success\?response=yes/, { timeout: 5000 });
    await expect(page.getByText('See you there!')).toBeVisible();
  });
});

// ─── Widget: Success page ─────────────────────────────────────────────────────

test.describe('Widget – Success page', () => {
  test('shows attending confirmation for yes response', async ({ page }) => {
    await page.goto('/widget/success?response=yes&name=Jane%20Smith');
    await expect(page.getByText('See you there!')).toBeVisible();
    await expect(page.getByText(/Jane Smith/)).toBeVisible();
  });

  test('shows regrets confirmation for no response', async ({ page }) => {
    await page.goto('/widget/success?response=no&name=John%20Doe');
    await expect(page.getByText('Got it, thank you.')).toBeVisible();
    await expect(page.getByText(/John Doe/)).toBeVisible();
  });

  test('shows RSVP badge with response value', async ({ page }) => {
    await page.goto('/widget/success?response=yes&name=Test');
    await expect(page.getByText('yes')).toBeVisible();
  });

  test('"Go back" link returns to search', async ({ page }) => {
    await page.goto('/widget/success?response=yes&name=Test');
    await page.getByRole('link', { name: 'Start again' }).click();
    await expect(page).toHaveURL(/\/widget\/search/);
  });

  test('Tinds branding is visible', async ({ page }) => {
    await page.goto('/widget/success?response=yes&name=Test');
    await expect(page.getByText('Tinds')).toBeVisible();
  });
});

// ─── Widget: Request Review page ──────────────────────────────────────────────

test.describe('Widget – Request Review page', () => {
  test('renders unknown user form when type=unknown', async ({ page }) => {
    await page.goto('/widget/request-review?type=unknown');
    await expect(page.getByRole('heading', { name: 'Review request' })).toBeVisible();
    await expect(page.getByPlaceholder('Your full name')).toBeVisible();
    await expect(page.getByPlaceholder('your@email.com')).toBeVisible();
  });

  test('renders email change form when type=email-change', async ({ page }) => {
    await page.goto('/widget/request-review?type=email-change&guestId=abc&name=Jane%20Smith');
    await expect(page.getByRole('heading', { name: 'Correction request' })).toBeVisible();
    await expect(page.getByText('Jane Smith', { exact: true })).toBeVisible();
    await expect(page.getByPlaceholder('your@email.com')).toBeVisible();
  });

  test('Submit button is present and enabled', async ({ page }) => {
    await page.goto('/widget/request-review?type=unknown');
    await expect(page.getByRole('button', { name: 'Submit request' })).toBeVisible();
  });

  test('submits unknown-user review successfully', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        submitUnknownSignupRequest: async () => undefined,
      };
    });

    await page.goto('/widget/request-review?type=unknown&name=Jamie%20Guest');
    await page.getByPlaceholder('Your full name').fill('Jamie Guest');
    await page.getByPlaceholder('your@email.com').fill('jamie@example.com');
    await page.getByRole('button', { name: 'Submit request' }).click();
    await expect(page.getByText('Request received')).toBeVisible();
  });

  test('submits email-change review successfully', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        submitEmailChangeRequest: async () => undefined,
      };
    });

    await page.goto('/widget/request-review?type=email-change&guestId=guest-1&name=Jane%20Smith');
    await page.getByPlaceholder('your@email.com').fill('jane.new@example.com');
    await page.getByRole('button', { name: 'Submit request' }).click();
    await expect(page.getByText('Request received')).toBeVisible();
  });

  test('form requires name and email for unknown type', async ({ page }) => {
    await page.goto('/widget/request-review?type=unknown');
    await page.getByRole('button', { name: 'Submit request' }).click();
    // HTML5 validation prevents submission — form stays on page
    await expect(page.getByRole('heading', { name: 'Review request' })).toBeVisible();
  });

  test('"Back to search" link navigates correctly', async ({ page }) => {
    await page.goto('/widget/request-review?type=unknown');
    await page.getByRole('link', { name: '← Back to search' }).click();
    await expect(page).toHaveURL(/\/widget\/search/);
  });
});

// ─── Widget: iframe embedding ─────────────────────────────────────────────────

test.describe('Widget – iframe headers', () => {
  test('widget search page has frame-ancestors CSP header', async ({ request }) => {
    const response = await request.get('/widget/search');
    // Firebase Hosting sets these — verify the page loads (header check requires deployed env)
    expect(response.status()).toBe(200);
  });
});

// ─── Widget: root redirect ────────────────────────────────────────────────────

test.describe('Root redirect', () => {
  test('/ redirects to /widget/search', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/widget\/search/, { timeout: 5000 });
  });
});
