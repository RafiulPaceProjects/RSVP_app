import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { User } from 'firebase/auth';
import type { EmailChangeRequest, Guest, UnknownSignupRequest } from '@/types/firebase';

type AuthLikeUser = Pick<User, 'uid' | 'email' | 'getIdToken'>;

async function installAdminSession(page: Page) {
  await page.addInitScript(() => {
    const adminUser = {
      uid: 'admin-1',
      email: 'admin@example.com',
      getIdToken: async () => 'token',
    } as AuthLikeUser as User;

    window.__TEST_OVERRIDES__ = {
      onUserChanged: (callback: (user: User | null) => void) => {
        callback(adminUser);
        return () => {};
      },
      getAdminAccess: async () => ({
        allowed: true,
        adminDocId: 'admin-1',
        adminUser: {
          id: 'admin-1',
          email: 'admin@example.com',
          normalizedEmail: 'admin@example.com',
          role: 'admin',
          isActive: true,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        normalizedEmail: 'admin@example.com',
        reason: null,
      }),
      getCurrentUser: () => ({ uid: 'admin-1' }),
    };
  });
}

test.describe('Admin – Login page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/login');
    await page.waitForLoadState('networkidle');
  });

  test('renders Tinds branding and heading', async ({ page }) => {
    await expect(page.getByText('Tinds').first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Admin access' })).toBeVisible({ timeout: 10000 });
  });

  test('shows email-link sign-in button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /Send sign-in link/ })).toBeVisible({ timeout: 10000 });
  });
});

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
      await expect(page).toHaveURL(/\/admin\/login/, { timeout: 6000 });
    });
  }
});

test.describe('Admin – Dashboard', () => {
  test('renders dashboard stats and next-action links for an authenticated admin', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        getDashboardStats: async () => ({
          totalGuests: 120,
          totalRSVPs: 90,
          yesCount: 70,
          noCount: 20,
          pendingUnknownSignups: 3,
          pendingEmailChanges: 2,
        }),
      };
    });

    await page.goto('/admin/dashboard');

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByText('120')).toBeVisible();
    await expect(page.getByText('75% response rate')).toBeVisible();
    await expect(page.getByText('Needs review')).toHaveCount(2);
    await expect(page.getByRole('link', { name: /Work the review queue/i }).first()).toHaveAttribute('href', '/admin/unknown-signups');
    await expect(page.getByText('admin@example.com')).toBeVisible();
  });

  test('shows a retryable error when admin access lookup fails', async ({ page }) => {
    await page.addInitScript(() => {
      const adminUser = {
        uid: 'admin-1',
        email: 'admin@example.com',
        getIdToken: async () => 'token',
      } as AuthLikeUser as User;

      window.__TEST_OVERRIDES__ = {
        onUserChanged: (callback: (user: User | null) => void) => {
          callback(adminUser);
          return () => {};
        },
        getAdminAccess: async () => ({
          allowed: false,
          adminDocId: null,
          adminUser: null,
          normalizedEmail: 'admin@example.com',
          reason: 'lookup-failed',
        }),
      };
    });

    await page.goto('/admin/dashboard');

    await expect(page.getByText(/could not verify admin access right now/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  });
});

test.describe('Admin – Unknown signups', () => {
  test('loads pending and reviewed requests and can approve a request', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      const state: {
        requests: UnknownSignupRequest[];
        approvedCalls: Array<{ requestId: string; adminUid: string }>;
        deniedIds: string[];
      } = {
        requests: [
          {
            id: 'req-pending',
            fullName: 'Jamie Guest',
            email: 'jamie@example.com',
            status: 'pending',
            createdAt: '2026-03-20T12:00:00.000Z',
          },
          {
            id: 'req-reviewed',
            fullName: 'Taylor Guest',
            email: 'taylor@example.com',
            status: 'approved',
            createdAt: '2026-03-18T12:00:00.000Z',
            reviewedAt: '2026-03-19T12:00:00.000Z',
          },
        ],
        approvedCalls: [] as Array<{ requestId: string; adminUid: string }>,
        deniedIds: [] as string[],
      };

      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        listUnknownSignupRequests: async () => state.requests,
        approveUnknownSignup: async (requestId: string, adminUid: string) => {
          state.approvedCalls.push({ requestId, adminUid });
          state.requests = state.requests.map((request) =>
            request.id === requestId
              ? { ...request, status: 'approved', reviewedAt: '2026-03-21T12:00:00.000Z' }
              : request
          );
        },
        denyRequest: async (_collectionName: string, requestId: string) => {
          state.deniedIds.push(requestId);
        },
      };
      (window as Window & { __UNKNOWN_SIGNUP_STATE__?: typeof state }).__UNKNOWN_SIGNUP_STATE__ = state;
    });

    await page.goto('/admin/unknown-signups');

    await expect(page.getByRole('heading', { name: 'Invitation Review Requests' })).toBeVisible();
    await expect(page.getByText('1 waiting for review')).toBeVisible();
    await expect(page.getByText('Jamie Guest', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Taylor Guest', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Approve' }).click();
    await page.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.getByText('0 waiting for review')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'approved', exact: true })).toHaveCount(2);

    const approvedCalls = await page.evaluate(
      () => (window as Window & {
        __UNKNOWN_SIGNUP_STATE__?: { approvedCalls: Array<{ requestId: string; adminUid: string }> };
      }).__UNKNOWN_SIGNUP_STATE__?.approvedCalls
    );
    expect(approvedCalls).toEqual([{ requestId: 'req-pending', adminUid: 'admin-1' }]);
  });
});

test.describe('Admin – Email change requests', () => {
  test('loads requests and can deny a pending change', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      const state: {
        requests: EmailChangeRequest[];
        approvedIds: string[];
        deniedCalls: Array<{ requestId: string; adminUid: string }>;
      } = {
        requests: [
          {
            id: 'change-pending',
            guestId: 'guest-1',
            fullName: 'Jane Smith',
            currentEmail: 'jane@example.com',
            requestedEmail: 'jane.new@example.com',
            status: 'pending',
            createdAt: '2026-03-20T12:00:00.000Z',
          },
          {
            id: 'change-reviewed',
            guestId: 'guest-2',
            fullName: 'John Doe',
            currentEmail: 'john@example.com',
            requestedEmail: 'john.new@example.com',
            status: 'approved',
            createdAt: '2026-03-18T12:00:00.000Z',
            reviewedAt: '2026-03-19T12:00:00.000Z',
          },
        ],
        approvedIds: [] as string[],
        deniedCalls: [] as Array<{ requestId: string; adminUid: string }>,
      };

      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        listEmailChangeRequests: async () => state.requests,
        approveEmailChange: async (requestId: string) => {
          state.approvedIds.push(requestId);
        },
        denyRequest: async (_collectionName: string, requestId: string, adminUid: string) => {
          state.deniedCalls.push({ requestId, adminUid });
          state.requests = state.requests.map((request) =>
            request.id === requestId
              ? { ...request, status: 'denied', reviewedAt: '2026-03-21T12:00:00.000Z' }
              : request
          );
        },
      };
      (window as Window & { __EMAIL_CHANGE_STATE__?: typeof state }).__EMAIL_CHANGE_STATE__ = state;
    });

    await page.goto('/admin/email-change-requests');

    await expect(page.getByRole('heading', { name: 'Email Update Requests' })).toBeVisible();
    await expect(page.getByText('1 waiting for review')).toBeVisible();
    await expect(page.getByText('jane.new@example.com', { exact: true }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Deny' }).click();
    await page.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.getByText('0 waiting for review')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'denied', exact: true })).toBeVisible();

    const deniedCalls = await page.evaluate(
      () => (window as Window & {
        __EMAIL_CHANGE_STATE__?: { deniedCalls: Array<{ requestId: string; adminUid: string }> };
      }).__EMAIL_CHANGE_STATE__?.deniedCalls
    );
    expect(deniedCalls).toEqual([{ requestId: 'change-pending', adminUid: 'admin-1' }]);
  });
});

test.describe('Admin – Guests', () => {
  test('loads guests and filters them by search query', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      const guests: Guest[] = [
        {
          id: 'guest-1',
          fullName: 'Jane Smith',
          normalizedName: 'jane smith',
          email: 'jane@example.com',
          maskedEmail: 'j***@example.com',
          status: 'active',
          rsvpStatus: 'pending',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'guest-2',
          fullName: 'John Doe',
          normalizedName: 'john doe',
          email: 'john@example.com',
          maskedEmail: 'j***@example.com',
          status: 'active',
          rsvpStatus: 'yes',
          createdAt: '2026-01-02T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
        },
        {
          id: 'guest-3',
          fullName: 'Old Guest',
          normalizedName: 'old guest',
          email: 'old@example.com',
          maskedEmail: 'o***@example.com',
          status: 'removed',
          rsvpStatus: 'no',
          createdAt: '2026-01-03T00:00:00.000Z',
          updatedAt: '2026-01-03T00:00:00.000Z',
        },
      ];

      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        listAllGuests: async () => guests,
      };
    });

    await page.goto('/admin/guests');

    await expect(page.getByRole('heading', { name: 'Guests' })).toBeVisible();
    await expect(page.getByText('2 active invitations')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Jane Smith', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'John Doe', exact: true })).toBeVisible();

    await page.getByPlaceholder('Search by name or email…').fill('john');
    await expect(page.getByRole('cell', { name: 'John Doe', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Jane Smith', exact: true })).toHaveCount(0);
  });

  test('opens the add form and adds a guest successfully', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      const state: { guests: Guest[] } = {
        guests: [
          {
            id: 'guest-1',
            fullName: 'Jane Smith',
            normalizedName: 'jane smith',
            email: 'jane@example.com',
            maskedEmail: 'j***@example.com',
            status: 'active',
            rsvpStatus: 'pending',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      };

      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        listAllGuests: async () => state.guests,
        addGuest: async (fullName: string, email: string) => {
          state.guests = [
            ...state.guests,
            {
              id: 'guest-2',
              fullName,
              normalizedName: fullName.toLowerCase(),
              email,
              maskedEmail: 'n***@example.com',
              status: 'active',
              rsvpStatus: 'pending',
              createdAt: '2026-01-05T00:00:00.000Z',
              updatedAt: '2026-01-05T00:00:00.000Z',
            },
          ];
          return 'guest-2';
        },
      };
    });

    await page.goto('/admin/guests');
    await page.getByRole('button', { name: '+ Add invitation' }).click();
    await expect(page.getByText('Add a guest manually')).toBeVisible();
    await page.getByPlaceholder('Full name').fill('New Guest');
    await page.getByPlaceholder('Email address').fill('new@example.com');
    await page.getByRole('button', { name: 'Add guest', exact: true }).click();

    await expect(page.getByRole('cell', { name: 'New Guest', exact: true })).toBeVisible();
    await expect(page.getByText('2 active invitations')).toBeVisible();
    await expect(page.getByPlaceholder('Full name')).not.toBeVisible();
  });

  test('shows an add error when guest creation fails', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        listAllGuests: async () => [],
        addGuest: async () => {
          throw new Error('Guest already exists.');
        },
      };
    });

    await page.goto('/admin/guests');
    await page.getByRole('button', { name: '+ Add invitation' }).click();
    await page.getByPlaceholder('Full name').fill('Jane Smith');
    await page.getByPlaceholder('Email address').fill('jane@example.com');
    await page.getByRole('button', { name: 'Add guest', exact: true }).click();

    await expect(page.getByText('Guest already exists.')).toBeVisible();
    await expect(page.getByText('Add a guest manually')).toBeVisible();
  });

  test('removes a guest after confirmation', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      const state: { guests: Guest[] } = {
        guests: [
          {
            id: 'guest-1',
            fullName: 'Jane Smith',
            normalizedName: 'jane smith',
            email: 'jane@example.com',
            maskedEmail: 'j***@example.com',
            status: 'active',
            rsvpStatus: 'pending',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'guest-2',
            fullName: 'John Doe',
            normalizedName: 'john doe',
            email: 'john@example.com',
            maskedEmail: 'j***@example.com',
            status: 'active',
            rsvpStatus: 'yes',
            createdAt: '2026-01-02T00:00:00.000Z',
            updatedAt: '2026-01-02T00:00:00.000Z',
          },
        ],
      };

      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        listAllGuests: async () => state.guests,
        removeGuest: async (id: string) => {
          state.guests = state.guests.map((guest) =>
            guest.id === id ? { ...guest, status: 'removed' } : guest
          );
        },
      };
    });

    await page.goto('/admin/guests');
    const johnDoeRow = page.getByRole('row', { name: /John Doe/ });
    await johnDoeRow.getByRole('button', { name: 'Hide' }).click();
    await johnDoeRow.getByRole('button', { name: 'Confirm' }).click();

    await expect(page.getByText('1 active invitations')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'removed', exact: true })).toBeVisible();
  });

  test('shows an action error when guest removal fails', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        listAllGuests: async () => [
          {
            id: 'guest-1',
            fullName: 'Jane Smith',
            normalizedName: 'jane smith',
            email: 'jane@example.com',
            maskedEmail: 'j***@example.com',
            status: 'active',
            rsvpStatus: 'pending',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        removeGuest: async () => {
          throw new Error('Failed to remove guest.');
        },
      };
    });

    await page.goto('/admin/guests');
    const janeSmithRow = page.getByRole('row', { name: /Jane Smith/ });
    await janeSmithRow.getByRole('button', { name: 'Hide' }).click();
    await janeSmithRow.getByRole('button', { name: 'Confirm' }).click();

    await expect(page.getByText('Failed to remove guest.')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Jane Smith', exact: true })).toBeVisible();
  });
});

test.describe('Admin – RSVPs', () => {
  test('loads merged response and pending rows', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        listAllGuests: async () => [
          {
            id: 'guest-1',
            fullName: 'Jane Smith',
            normalizedName: 'jane smith',
            email: 'jane@example.com',
            maskedEmail: 'j***@example.com',
            status: 'active',
            rsvpStatus: 'pending',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'guest-2',
            fullName: 'John Doe',
            normalizedName: 'john doe',
            email: 'john@example.com',
            maskedEmail: 'j***@example.com',
            status: 'active',
            rsvpStatus: 'yes',
            createdAt: '2026-01-02T00:00:00.000Z',
            updatedAt: '2026-01-02T00:00:00.000Z',
          },
        ],
        listAllRSVPs: async () => [
          {
            id: 'rsvp-1',
            guestId: 'guest-2',
            fullName: 'John Doe',
            email: 'john@example.com',
            response: 'yes',
            submittedAt: '2026-02-01T00:00:00.000Z',
          },
        ],
      };
    });

    await page.goto('/admin/rsvps');

    await expect(page.getByRole('heading', { name: 'RSVPs' })).toBeVisible();
    await expect(page.getByText('1 recorded responses, 1 still pending')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'John Doe', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Jane Smith', exact: true })).toBeVisible();
  });

  test('filters rows by all, yes, no, and pending', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        listAllGuests: async () => [
          {
            id: 'guest-1',
            fullName: 'Jane Smith',
            normalizedName: 'jane smith',
            email: 'jane@example.com',
            maskedEmail: 'j***@example.com',
            status: 'active',
            rsvpStatus: 'pending',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'guest-2',
            fullName: 'John Doe',
            normalizedName: 'john doe',
            email: 'john@example.com',
            maskedEmail: 'j***@example.com',
            status: 'active',
            rsvpStatus: 'yes',
            createdAt: '2026-01-02T00:00:00.000Z',
            updatedAt: '2026-01-02T00:00:00.000Z',
          },
          {
            id: 'guest-3',
            fullName: 'Taylor Guest',
            normalizedName: 'taylor guest',
            email: 'taylor@example.com',
            maskedEmail: 't***@example.com',
            status: 'active',
            rsvpStatus: 'no',
            createdAt: '2026-01-03T00:00:00.000Z',
            updatedAt: '2026-01-03T00:00:00.000Z',
          },
        ],
        listAllRSVPs: async () => [
          {
            id: 'rsvp-1',
            guestId: 'guest-2',
            fullName: 'John Doe',
            email: 'john@example.com',
            response: 'yes',
            submittedAt: '2026-02-01T00:00:00.000Z',
          },
          {
            id: 'rsvp-2',
            guestId: 'guest-3',
            fullName: 'Taylor Guest',
            email: 'taylor@example.com',
            response: 'no',
            submittedAt: '2026-02-02T00:00:00.000Z',
          },
        ],
      };
    });

    await page.goto('/admin/rsvps');
    await page.getByRole('button', { name: 'yes' }).click();
    await expect(page.getByRole('cell', { name: 'John Doe', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Taylor Guest', exact: true })).toHaveCount(0);
    await expect(page.getByRole('cell', { name: 'Jane Smith', exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'no' }).click();
    await expect(page.getByRole('cell', { name: 'Taylor Guest', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'John Doe', exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'pending' }).click();
    await expect(page.getByRole('cell', { name: 'Jane Smith', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'John Doe', exact: true })).toHaveCount(0);
  });

  test('searches across names and emails', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        listAllGuests: async () => [
          {
            id: 'guest-1',
            fullName: 'Jane Smith',
            normalizedName: 'jane smith',
            email: 'jane@example.com',
            maskedEmail: 'j***@example.com',
            status: 'active',
            rsvpStatus: 'pending',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        listAllRSVPs: async () => [
          {
            id: 'rsvp-1',
            guestId: 'guest-2',
            fullName: 'John Doe',
            email: 'john@example.com',
            response: 'yes',
            submittedAt: '2026-02-01T00:00:00.000Z',
          },
        ],
      };
    });

    await page.goto('/admin/rsvps');
    await page.getByPlaceholder('Search by name or email…').fill('jane@');
    await expect(page.getByRole('cell', { name: 'Jane Smith', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'John Doe', exact: true })).toHaveCount(0);
  });
});

test.describe('Admin – Import / Export', () => {
  test('shows an error for invalid file types', async ({ page }) => {
    await installAdminSession(page);
    await page.goto('/admin/import-export');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'guests.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not a csv'),
    });

    await expect(page.getByText('Please upload a CSV file.')).toBeVisible();
  });

  test('shows an error when required CSV headers are missing', async ({ page }) => {
    await installAdminSession(page);
    await page.goto('/admin/import-export');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'guests.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('name,address\nJane,jane@example.com'),
    });

    await expect(page.getByText('CSV must have columns: full_name, email')).toBeVisible();
  });

  test('renders the import summary after a successful CSV import', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        importGuests: async () => ({
          created: 2,
          skipped: 1,
          errors: [],
        }),
      };
    });

    await page.goto('/admin/import-export');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'guests.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('full_name,email\nJane Smith,jane@example.com\nJohn Doe,john@example.com'),
    });

    await expect(page.getByText('Created')).toBeVisible();
    await expect(page.getByText('Skipped', { exact: true })).toBeVisible();
    await expect(page.getByText('Errors')).toBeVisible();
    await expect(page.getByText('2')).toBeVisible();
    await expect(page.getByText('1')).toBeVisible();
  });

  test('renders row errors returned by import processing', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        importGuests: async () => ({
          created: 1,
          skipped: 0,
          errors: [{ row: 3, reason: 'Invalid email: "bad-email"' }],
        }),
      };
    });

    await page.goto('/admin/import-export');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'guests.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('full_name,email\nJane Smith,jane@example.com\nBad Guest,bad-email'),
    });

    await expect(page.getByText('Invalid rows:')).toBeVisible();
    await expect(page.getByText('Row 3: Invalid email: "bad-email"')).toBeVisible();
  });

  test('parses quoted CSV values before handing rows to import processing', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      let capturedRows: Array<{ full_name: string; email: string }> = [];

      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        importGuests: async (rows) => {
          capturedRows = rows;
          (window as Window & { __CAPTURED_IMPORT_ROWS__?: typeof capturedRows }).__CAPTURED_IMPORT_ROWS__ = capturedRows;
          return {
            created: rows.length,
            skipped: 0,
            errors: [],
          };
        },
      };

      (window as Window & { __CAPTURED_IMPORT_ROWS__?: typeof capturedRows }).__CAPTURED_IMPORT_ROWS__ = capturedRows;
    });

    await page.goto('/admin/import-export');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'guests.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('full_name,email\n"Smith, Jane",jane@example.com'),
    });

    const rows = await page.evaluate(() => (window as Window & {
      __CAPTURED_IMPORT_ROWS__?: Array<{ full_name: string; email: string }>;
    }).__CAPTURED_IMPORT_ROWS__);

    expect(rows).toEqual([
      {
        full_name: 'Smith, Jane',
        email: 'jane@example.com',
      },
    ]);
  });

  test('exports guest and RSVP CSV files when export buttons are clicked', async ({ page }) => {
    await installAdminSession(page);
    await page.addInitScript(() => {
      const downloads: Array<{ download: string; href: string }> = [];
      const originalClick = HTMLAnchorElement.prototype.click;

      window.__TEST_OVERRIDES__ = {
        ...window.__TEST_OVERRIDES__,
        exportGuestsCSV: async () => 'full_name,email\nJane Smith,jane@example.com',
        exportRSVPsCSV: async () => 'full_name,email,response\nJane Smith,jane@example.com,yes',
      };

      URL.createObjectURL = () => 'blob:test-download';
      URL.revokeObjectURL = () => {};
      HTMLAnchorElement.prototype.click = function click() {
        downloads.push({ download: this.download, href: this.href });
      };

      (window as Window & { __EXPORT_DOWNLOADS__?: typeof downloads }).__EXPORT_DOWNLOADS__ = downloads;
      (window as Window & { __RESTORE_CLICK__?: typeof originalClick }).__RESTORE_CLICK__ = originalClick;
    });

    await page.goto('/admin/import-export');
    await page.getByRole('button', { name: 'Export guest list' }).click();
    await page.getByRole('button', { name: 'Export RSVPs' }).click();
    await expect(page.getByText('RSVP export downloaded.')).toBeVisible();

    const downloads = await page.evaluate(
      () => (window as Window & { __EXPORT_DOWNLOADS__?: Array<{ download: string; href: string }> }).__EXPORT_DOWNLOADS__
    );

    expect(downloads?.[0]?.download).toMatch(/^tinds-guests-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(downloads?.[1]?.download).toMatch(/^tinds-rsvps-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(downloads?.every((item) => item.href === 'blob:test-download')).toBe(true);
  });
});
