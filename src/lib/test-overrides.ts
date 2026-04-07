import type { User } from 'firebase/auth';
import type {
  AdminAccessResult,
} from '@/lib/firebase/auth';
import type {
  DashboardStats,
} from '@/lib/firebase/admin';
import type {
  EmailChangeRequest,
  Guest,
  UnknownSignupRequest,
} from '@/types/firebase';
import type {
  GuestVerificationSummary,
  PublicGuestSummary,
} from '@/lib/firebase/guests';

export interface BrowserTestOverrides {
  onUserChanged?: (callback: (user: User | null) => void) => void | (() => void);
  getAdminAccess?: (user: User | null) => Promise<AdminAccessResult>;
  getCurrentUser?: () => { uid?: string | null } | null;
  getPublicGuestById?: (id: string) => Promise<PublicGuestSummary | null>;
  getGuestVerificationSummary?: (id: string) => Promise<GuestVerificationSummary | null>;
  getGuestById?: (id: string) => Promise<Guest | null>;
  submitRSVP?: (
    guestId: string,
    fullName: string,
    response: 'yes' | 'no'
  ) => Promise<void>;
  submitUnknownSignupRequest?: (fullName: string, email: string) => Promise<void>;
  submitEmailChangeRequest?: (
    guestId: string,
    fullName: string,
    requestedEmail: string
  ) => Promise<void>;
  getDashboardStats?: () => Promise<DashboardStats>;
  listUnknownSignupRequests?: () => Promise<UnknownSignupRequest[]>;
  approveUnknownSignup?: (requestId: string, adminUid: string) => Promise<void>;
  listEmailChangeRequests?: () => Promise<EmailChangeRequest[]>;
  approveEmailChange?: (requestId: string, adminUid: string) => Promise<void>;
  denyRequest?: (
    collectionName: 'unknown_signup_requests' | 'email_change_requests',
    requestId: string,
    adminUid: string
  ) => Promise<void>;
}

declare global {
  interface Window {
    __TEST_OVERRIDES__?: BrowserTestOverrides;
  }
}

export function getBrowserTestOverrides(): BrowserTestOverrides | null {
  if (typeof window === 'undefined') {
    return null;
  }

  return window.__TEST_OVERRIDES__ ?? null;
}
