import { test, expect } from '@playwright/test';
import type { User } from 'firebase/auth';

type AuthLikeUser = Pick<User, 'uid' | 'email' | 'getIdToken'>;

test.describe.configure({ mode: 'serial' });

test.describe('Widget – Search page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/widget/search');
  });

  test('renders Tinds branding and heading', async ({ page }) => {
    await expect(page.getByText('Tinds')).toBeVisible();
    await expect(page.getByRole('heading', { name: "You're invited." })).toBeVisible();
  });

  test('shows empty state hint before typing', async ({ page }) => {
    await expect(page.getByText('Start by entering the name on your invitation.')).toBeVisible();
  });

  test('search input is present and focused', async ({ page }) => {
    const input = page.getByPlaceholder('Your full name');
    await expect(input).toBeVisible();
    await expect(input).toBeFocused();
  });

  test('shows threshold hint when typing fewer than 3 characters', async ({ page }) => {
    await page.getByPlaceholder('Your full name').fill('Jo');
    await expect(page.getByText('Keep typing. Search starts after 3 characters.')).toBeVisible();
  });

  test('does not show threshold hint at 3+ characters', async ({ page }) => {
    await page.getByPlaceholder('Your full name').fill('Joh');
    await expect(page.getByText('Keep typing. Search starts after 3 characters.')).not.toBeVisible();
  });

  test('"Request a review" link is present and navigates correctly', async ({ page }) => {
    const link = page.getByRole('link', { name: 'Request a manual review' });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/widget\/request-review\?type=unknown/);
  });

  test('shows matching guest results when search succeeds', async ({ page }) => {
    await page.evaluate(() => {
      window.__TEST_OVERRIDES__ = {
        searchGuests: async (query: string) => {
          if (query.toLowerCase().includes('jan')) {
            return [
              {
                id: 'guest-1',
                fullName: 'Jane Smith',
                maskedEmail: 'j***@example.com',
              },
              {
                id: 'guest-2',
                fullName: 'Janet Doe',
                maskedEmail: 'j***@example.com',
              },
            ];
          }
          return [];
        },
      };
    });
    await page.getByPlaceholder('Your full name').fill('Jan');

    await expect(page.getByText('Jane Smith')).toBeVisible();
    await expect(page.getByText('Janet Doe')).toBeVisible();
    await expect(page.getByText('Select').first()).toBeVisible();
  });

  test('navigates to verify after selecting a search result', async ({ page }) => {
    await page.evaluate(() => {
      window.__TEST_OVERRIDES__ = {
        searchGuests: async () => [
          {
            id: 'guest-1',
            fullName: 'Jane Smith',
            maskedEmail: 'j***@example.com',
          },
        ],
      };
    });
    await page.getByPlaceholder('Your full name').fill('Jane');
    await page.getByRole('button', { name: /Jane Smith/i }).click();

    await expect(page).toHaveURL(/\/widget\/verify\?guestId=guest-1/);
  });

  test('shows the no-results state and carries the typed name into request review', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        searchGuests: async () => [],
      };
    });

    await page.goto('/widget/search');
    await page.getByPlaceholder('Your full name').fill('Missing Person');

    await expect(page.getByText("We couldn't find a matching invitation yet.")).toBeVisible();
    await expect(page.getByText(/No invitation matched “Missing Person”\.|No invitation matched "Missing Person"\./)).toBeVisible();

    await page.getByRole('link', { name: 'Ask us to review it' }).click();
    await expect(page).toHaveURL(/\/widget\/request-review\?type=unknown&name=Missing%20Person/);
  });

  test('shows a recoverable error when search fails', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        searchGuests: async () => {
          throw new Error('SEARCH_DOWN');
        },
      };
    });

    await page.goto('/widget/search');
    await page.getByPlaceholder('Your full name').fill('Jane');

    await expect(page.getByText('Search failed. Please check your connection and try again.')).toBeVisible();
  });
});

test.describe('Widget – Verify page', () => {
  test('redirects to search if no guestId in URL', async ({ page }) => {
    await page.goto('/widget/verify');
    await expect(page).toHaveURL(/\/widget\/search/, { timeout: 5000 });
  });

  test('shows loading state then error for invalid guestId', async ({ page }) => {
    await page.goto('/widget/verify?guestId=nonexistent_id_xyz');
    await expect(page.getByText(/could not be found|Failed to load/i)).toBeVisible({ timeout: 6000 });
  });

  test('renders trusted invitation details for a valid guest summary override', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
      };
    });

    await page.goto('/widget/verify?guestId=guest-1');
    await expect(page.getByText('Jane Smith')).toBeVisible();
    await expect(page.locator('p').filter({ hasText: /^j\*\*\*@example\.com$/ }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send verification email' })).toBeDisabled();
  });

  test('can render invitation details from the verification-summary override seam', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        getGuestVerificationSummary: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
          emailHash: 'hash-guest-1',
        }),
      };
    });

    await page.goto('/widget/verify?guestId=guest-1');
    await expect(page.getByText('Jane Smith')).toBeVisible();
    await expect(page.locator('p').filter({ hasText: /^j\*\*\*@example\.com$/ }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send verification email' })).toBeDisabled();
  });

  test('keeps user on verify page when invitation email does not match the masked address', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        verifyGuestInvitationEmail: async () => false,
      };
    });

    await page.goto('/widget/verify?guestId=guest-1');
    await page.getByPlaceholder('your@email.com').fill('wrong@example.com');
    await page.getByRole('button', { name: 'Send verification email' }).click();

    await expect(
      page.getByText('That email does not match the invitation email on file. Request a correction if the invitation email is wrong.')
    ).toBeVisible();
    await expect(page).toHaveURL(/\/widget\/verify\?guestId=guest-1/);
  });

  test('sends a verification email and shows the sent state', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        verifyGuestInvitationEmail: async () => true,
        sendVerificationEmail: async () => undefined,
      };
    });

    await page.goto('/widget/verify?guestId=guest-1');
    await page.getByPlaceholder('your@email.com').fill('jane@example.com');
    await page.getByRole('button', { name: 'Send verification email' }).click();

    await expect(page.getByText('Check your inbox')).toBeVisible();
    await expect(page.getByText('jane@example.com')).toBeVisible();
  });

  test('resends the verification email from the sent state', async ({ page }) => {
    await page.addInitScript(() => {
      const state = { sendCount: 0 };
      window.__TEST_OVERRIDES__ = {
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        verifyGuestInvitationEmail: async () => true,
        sendVerificationEmail: async () => {
          state.sendCount += 1;
        },
      };
      (window as Window & { __VERIFY_SEND_STATE__?: typeof state }).__VERIFY_SEND_STATE__ = state;
    });

    await page.goto('/widget/verify?guestId=guest-1');
    await page.getByPlaceholder('your@email.com').fill('jane@example.com');
    await page.getByRole('button', { name: 'Send verification email' }).click();
    await page.getByRole('button', { name: 'Resend' }).click();

    await expect(page.getByText('Check your inbox')).toBeVisible();
    const sendCount = await page.evaluate(
      () => (window as Window & { __VERIFY_SEND_STATE__?: { sendCount: number } }).__VERIFY_SEND_STATE__?.sendCount
    );
    expect(sendCount).toBe(2);
  });

  test('returns to idle when using a different email from the sent state', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        verifyGuestInvitationEmail: async () => true,
        sendVerificationEmail: async () => undefined,
      };
    });

    await page.goto('/widget/verify?guestId=guest-1');
    await expect(page.getByRole('button', { name: 'Send verification email' })).toBeVisible();
    await page.getByPlaceholder('your@email.com').fill('jane@example.com');
    await page.getByRole('button', { name: 'Send verification email' }).click();
    await page.getByRole('button', { name: 'Use a different email' }).click();

    await expect(page.getByRole('button', { name: 'Send verification email' })).toBeVisible();
    await expect(page.getByText('Check your inbox')).not.toBeVisible();
  });

  test('shows an error when sending the verification email fails', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        verifyGuestInvitationEmail: async () => true,
        sendVerificationEmail: async () => {
          throw new Error('SEND_FAILED');
        },
      };
    });

    await page.goto('/widget/verify?guestId=guest-1');
    await page.getByPlaceholder('your@email.com').fill('jane@example.com');
    await page.getByRole('button', { name: 'Send verification email' }).click();

    await expect(page.getByText('Failed to send the verification email. Please try again.')).toBeVisible();
  });

  test('lets the user retry from the error state when guest data is loaded', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        verifyGuestInvitationEmail: async () => true,
        sendVerificationEmail: async () => {
          throw new Error('SEND_FAILED');
        },
      };
    });

  await page.goto('/widget/verify?guestId=guest-1');
  await page.getByPlaceholder('your@email.com').fill('jane@example.com');
  await page.getByRole('button', { name: 'Send verification email' }).click();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();

  await expect(page.getByRole('button', { name: 'Send verification email' })).toBeVisible();
});

  test('takes the user back to search from the error state', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        verifyGuestInvitationEmail: async () => true,
        sendVerificationEmail: async () => {
          throw new Error('SEND_FAILED');
        },
      };
    });

    await page.goto('/widget/verify?guestId=guest-1');
    await page.getByPlaceholder('your@email.com').fill('jane@example.com');
    await page.getByRole('button', { name: 'Send verification email' }).click();
    await page.getByRole('button', { name: 'Back to search' }).click();

    await expect(page).toHaveURL(/\/widget\/search/);
  });

  test('supports manual email confirmation when verification is opened on another device', async ({ page }) => {
    await page.addInitScript(() => {
      const verifiedUser = {
        uid: 'guest-1',
        email: 'jane@example.com',
        getIdToken: async () => 'token',
      } as AuthLikeUser as User;

      window.__TEST_OVERRIDES__ = {
        isVerificationLink: () => true,
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        verifyGuestInvitationEmail: async () => true,
        completeEmailVerification: async () => {
          throw new Error('EMAIL_NOT_FOUND');
        },
        completeEmailVerificationWithEmail: async () => undefined,
        onUserChanged: (callback: (user: User | null) => void) => callback(verifiedUser),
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
      };
    });

    await page.goto('/widget/verify?guestId=guest-1&oobCode=test-code&mode=signIn');
    await expect(page.getByRole('button', { name: 'Confirm this email' })).toBeVisible();
    await page.getByPlaceholder('your@email.com').fill('jane@example.com');
    await page.getByRole('button', { name: 'Confirm this email' }).click();

    await expect(page).toHaveURL(/\/widget\/rsvp\?guestId=guest-1/);
  });

  test('stays in manual confirmation when the provided email is still wrong', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        isVerificationLink: () => true,
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        verifyGuestInvitationEmail: async () => false,
        completeEmailVerification: async () => {
          throw new Error('EMAIL_NOT_FOUND');
        },
      };
    });

    await page.goto('/widget/verify?guestId=guest-1&oobCode=test-code&mode=signIn');
    await page.getByPlaceholder('your@email.com').fill('wrong@example.com');
    await page.getByRole('button', { name: 'Confirm this email' }).click();

    await expect(
      page.getByText('That email does not match the invitation email on file. Request a correction if the invitation email is wrong.')
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirm this email' })).toBeVisible();
  });
});

test.describe('Widget – RSVP page', () => {
  test('redirects unauthenticated user to verify', async ({ page }) => {
    await page.goto('/widget/rsvp?guestId=some_id');
    await expect(page).toHaveURL(/\/widget\/(verify|search)/, { timeout: 6000 });
  });

  test('authenticated guest can submit yes RSVP and reach success state', async ({ page }) => {
    await page.addInitScript(() => {
      const submitCalls: Array<{ guestId: string; fullName: string; response: 'yes' | 'no' }> = [];
      localStorage.setItem(
        'tindz_verifiedGuestContext',
        JSON.stringify({ guestId: 'guest-1', verifiedEmail: 'jane@example.com' })
      );
      const verifiedUser = {
        uid: 'guest-1',
        email: 'jane@example.com',
        getIdToken: async () => 'token',
      } as AuthLikeUser as User;
      window.__TEST_OVERRIDES__ = {
        onUserChanged: (callback: (user: User | null) => void) => callback(verifiedUser),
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
        submitRSVP: async (guestId: string, fullName: string, response: 'yes' | 'no') => {
          submitCalls.push({ guestId, fullName, response });
          (window as Window & { __RSVP_SUBMIT_CALLS__?: typeof submitCalls }).__RSVP_SUBMIT_CALLS__ = submitCalls;
        },
      };
      (window as Window & { __RSVP_SUBMIT_CALLS__?: typeof submitCalls }).__RSVP_SUBMIT_CALLS__ = submitCalls;
    });

    await page.goto('/widget/rsvp?guestId=guest-1');
    await page.getByRole('button', { name: 'Yes, attending' }).click();
    await expect(page).toHaveURL(/\/widget\/success\?response=yes/, { timeout: 5000 });
    await expect(page.getByText('See you there!')).toBeVisible();

    const submitCalls = await page.evaluate(
      () => (window as Window & {
        __RSVP_SUBMIT_CALLS__?: Array<{ guestId: string; fullName: string; response: 'yes' | 'no' }>;
      }).__RSVP_SUBMIT_CALLS__
    );
    expect(submitCalls).toEqual([
      {
        guestId: 'guest-1',
        fullName: 'Jane Smith',
        response: 'yes',
      },
    ]);
  });

  test('authenticated guest can submit no RSVP and reach success state', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'tindz_verifiedGuestContext',
        JSON.stringify({ guestId: 'guest-1', verifiedEmail: 'jane@example.com' })
      );
      const verifiedUser = {
        uid: 'guest-1',
        email: 'jane@example.com',
        getIdToken: async () => 'token',
      } as AuthLikeUser as User;
      window.__TEST_OVERRIDES__ = {
        onUserChanged: (callback: (user: User | null) => void) => callback(verifiedUser),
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
    const declineButton = page.locator('div.grid.grid-cols-2.gap-3 button').nth(1);
    await expect(declineButton).toBeVisible();
    await declineButton.click();
    await expect(page).toHaveURL(/\/widget\/success\?response=no/, { timeout: 5000 });
    await expect(page.getByText('Got it, thank you.')).toBeVisible();
  });

  test('shows an already-submitted RSVP without rendering action buttons', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'tindz_verifiedGuestContext',
        JSON.stringify({ guestId: 'guest-1', verifiedEmail: 'jane@example.com' })
      );
      const verifiedUser = {
        uid: 'guest-1',
        email: 'jane@example.com',
        getIdToken: async () => 'token',
      } as AuthLikeUser as User;
      window.__TEST_OVERRIDES__ = {
        onUserChanged: (callback: (user: User | null) => void) => callback(verifiedUser),
        getGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          normalizedName: 'jane smith',
          email: 'jane@example.com',
          maskedEmail: 'j***@example.com',
          status: 'active',
          rsvpStatus: 'yes',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        }),
      };
    });

    await page.goto('/widget/rsvp?guestId=guest-1');
    await expect(page.getByText("You already RSVP'd")).toBeVisible();
    await expect(page.getByRole('button', { name: 'Yes, attending' })).not.toBeVisible();
  });

  test('shows correction CTA when verified email does not match the invitation', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'tindz_verifiedGuestContext',
        JSON.stringify({ guestId: 'guest-1', verifiedEmail: 'wrong@example.com' })
      );
      const verifiedUser = {
        uid: 'guest-1',
        email: 'wrong@example.com',
        getIdToken: async () => 'token',
      } as AuthLikeUser as User;
      window.__TEST_OVERRIDES__ = {
        onUserChanged: (callback: (user: User | null) => void) => callback(verifiedUser),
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
      };
    });

    await page.goto('/widget/rsvp?guestId=guest-1');
    await expect(page.getByText(/does not match this invitation/i)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Request email update' })).toHaveAttribute(
      'href',
      '/widget/request-review?type=email-change&guestId=guest-1&name=Jane%20Smith'
    );
  });

  test('recovers to ready state when RSVP submission fails', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'tindz_verifiedGuestContext',
        JSON.stringify({ guestId: 'guest-1', verifiedEmail: 'jane@example.com' })
      );
      const verifiedUser = {
        uid: 'guest-1',
        email: 'jane@example.com',
        getIdToken: async () => 'token',
      } as AuthLikeUser as User;
      window.__TEST_OVERRIDES__ = {
        onUserChanged: (callback: (user: User | null) => void) => callback(verifiedUser),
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
        submitRSVP: async () => {
          throw new Error('SUBMIT_FAILED');
        },
      };
    });

    await page.goto('/widget/rsvp?guestId=guest-1');
    await page.getByRole('button', { name: 'Yes, attending' }).click();
    await expect(page.getByText('Failed to submit your RSVP. Please try again.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Yes, attending' })).toBeVisible();
    await expect(page).toHaveURL(/\/widget\/rsvp\?guestId=guest-1/);
  });

  test('redirects back to verify when verified guest context is missing', async ({ page }) => {
    await page.addInitScript(() => {
      const verifiedUser = {
        uid: 'guest-1',
        email: 'jane@example.com',
        getIdToken: async () => 'token',
      } as AuthLikeUser as User;
      window.__TEST_OVERRIDES__ = {
        onUserChanged: (callback: (user: User | null) => void) => callback(verifiedUser),
      };
    });

    await page.goto('/widget/rsvp?guestId=guest-1');
    await expect(page).toHaveURL(/\/widget\/verify\?guestId=guest-1/);
  });
});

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

  test('"Go back" link returns to search', async ({ page }) => {
    await page.goto('/widget/success?response=yes&name=Test');
    await page.getByRole('link', { name: 'Start again' }).click();
    await expect(page).toHaveURL(/\/widget\/search/);
  });
});

test.describe('Widget – Request review page', () => {
  test('renders unknown user form when type=unknown', async ({ page }) => {
    await page.goto('/widget/request-review?type=unknown');
    await expect(page.getByRole('heading', { name: 'Need help with your invitation?' })).toBeVisible();
    await expect(page.getByPlaceholder('Your full name')).toBeVisible();
    await expect(page.getByPlaceholder('your@email.com')).toBeVisible();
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
    await page.getByRole('button', { name: 'Send review request' }).click();
    await expect(page.getByText('Request received')).toBeVisible();
  });

  test('shows request validation errors for the unknown-user flow', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        submitUnknownSignupRequest: async () => {
          throw new Error('INVALID_EMAIL');
        },
      };
    });

    await page.goto('/widget/request-review?type=unknown');
    await page.getByPlaceholder('Your full name').fill('Jamie Guest');
    await page.getByPlaceholder('your@email.com').fill('jamie@example.com');
    await page.getByRole('button', { name: 'Send review request' }).click();

    await expect(page.getByText('Enter a valid email address.')).toBeVisible();
    await expect(page).toHaveURL(/\/widget\/request-review\?type=unknown/);
  });

  test('renders email change form when type=email-change', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        getPublicGuestById: async () => ({
          id: 'abc',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
      };
    });

    await page.goto('/widget/request-review?type=email-change&guestId=abc&name=Jane%20Smith');
    await expect(page.getByRole('heading', { name: 'Update invitation email' })).toBeVisible();
    await expect(page.getByText('Jane Smith', { exact: true })).toBeVisible();
    await expect(page.getByText('j***@example.com')).toBeVisible();
  });

  test('starts email-change verification successfully', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        sendEmailChangeVerificationEmail: async () => undefined,
      };
    });

    await page.goto('/widget/request-review?type=email-change&guestId=guest-1&name=Jane%20Smith');
    await page.getByPlaceholder('your@email.com').fill('jane.new@example.com');
    await page.getByRole('button', { name: 'Verify new email address' }).click();
    await expect(page.getByText('Check your inbox')).toBeVisible();
    await expect(page.getByText('jane.new@example.com')).toBeVisible();
  });

  test('shows an error when starting email-change verification fails', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        sendEmailChangeVerificationEmail: async () => {
          throw new Error('SEND_FAILED');
        },
      };
    });

    await page.goto('/widget/request-review?type=email-change&guestId=guest-1&name=Jane%20Smith');
    await page.getByPlaceholder('your@email.com').fill('jane.new@example.com');
    await page.getByRole('button', { name: 'Verify new email address' }).click();

    await expect(page.getByText('Failed to submit your request. Please try again.')).toBeVisible();
  });

  test('shows reviewed-request error after email verification completes', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        isVerificationLink: () => true,
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        completeEmailChangeVerification: async () => ({
          email: 'jane.new@example.com',
        }),
        submitEmailChangeRequest: async () => {
          throw new Error('REQUEST_ALREADY_REVIEWED');
        },
      };
    });

    await page.goto('/widget/request-review?type=email-change&guestId=guest-1&oobCode=test-code&mode=signIn');
    await expect(
      page.getByText('This email correction request was already reviewed. Use a different email if you still need help.')
    ).toBeVisible();
  });

  test('falls back to manual email entry when email-change verification is opened on another device', async ({ page }) => {
    await page.addInitScript(() => {
      const submitCalls: Array<{ guestId: string; fullName: string; requestedEmail: string }> = [];
      window.__TEST_OVERRIDES__ = {
        isVerificationLink: () => true,
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        completeEmailChangeVerification: async () => {
          throw new Error('EMAIL_NOT_FOUND');
        },
        completeEmailChangeVerificationWithEmail: async () => ({
          email: 'jane.new@example.com',
        }),
        submitEmailChangeRequest: async (guestId: string, fullName: string, requestedEmail: string) => {
          submitCalls.push({ guestId, fullName, requestedEmail });
          (window as Window & { __EMAIL_CHANGE_SUBMIT_CALLS__?: typeof submitCalls }).__EMAIL_CHANGE_SUBMIT_CALLS__ = submitCalls;
        },
      };
      (window as Window & { __EMAIL_CHANGE_SUBMIT_CALLS__?: typeof submitCalls }).__EMAIL_CHANGE_SUBMIT_CALLS__ = submitCalls;
    });

    await page.goto('/widget/request-review?type=email-change&guestId=guest-1&oobCode=test-code&mode=signIn');
    await expect(page.getByRole('button', { name: 'Confirm this email' })).toBeVisible();
    await page.getByPlaceholder('your@email.com').fill('jane.new@example.com');
    await page.getByRole('button', { name: 'Confirm this email' }).click();

    await expect(page.getByText('Request received')).toBeVisible();
    await expect(page.getByText('jane.new@example.com')).toBeVisible();

    const submitCalls = await page.evaluate(
      () => (window as Window & {
        __EMAIL_CHANGE_SUBMIT_CALLS__?: Array<{ guestId: string; fullName: string; requestedEmail: string }>;
      }).__EMAIL_CHANGE_SUBMIT_CALLS__
    );
    expect(submitCalls).toEqual([
      {
        guestId: 'guest-1',
        fullName: 'Jane Smith',
        requestedEmail: 'jane.new@example.com',
      },
    ]);
  });

  test('stays in manual email fallback when the provided email is wrong', async ({ page }) => {
    await page.addInitScript(() => {
      window.__TEST_OVERRIDES__ = {
        isVerificationLink: () => true,
        getPublicGuestById: async () => ({
          id: 'guest-1',
          fullName: 'Jane Smith',
          maskedEmail: 'j***@example.com',
        }),
        completeEmailChangeVerification: async () => {
          throw new Error('EMAIL_NOT_FOUND');
        },
        completeEmailChangeVerificationWithEmail: async () => {
          throw new Error('WRONG_EMAIL');
        },
      };
    });

    await page.goto('/widget/request-review?type=email-change&guestId=guest-1&oobCode=test-code&mode=signIn');
    await page.getByPlaceholder('your@email.com').fill('wrong@example.com');
    await page.getByRole('button', { name: 'Confirm this email' }).click();

    await expect(page.getByText('That did not match the email address this link was sent to. Try again.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirm this email' })).toBeVisible();
  });

  test('shows an error when the email-change route is missing guestId', async ({ page }) => {
    await page.goto('/widget/request-review?type=email-change');
    await expect(page.getByText(/could not tell which invitation/i)).toBeVisible();
  });

  test('"Back to search" link navigates correctly', async ({ page }) => {
    await page.goto('/widget/request-review?type=unknown');
    await page.getByRole('link', { name: '← Back to search' }).click();
    await expect(page).toHaveURL(/\/widget\/search/);
  });
});
