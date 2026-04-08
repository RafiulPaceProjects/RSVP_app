import type { User } from 'firebase/auth';
import type {
  AdminAccessResult,
} from '@/lib/firebase/auth';
import type {
  DashboardStats,
  ImportResult,
  ImportRow,
} from '@/lib/firebase/admin';
import type {
  EmailChangeRequest,
  Guest,
  RSVP,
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
  searchGuests?: (query: string) => Promise<PublicGuestSummary[]>;
  getPublicGuestById?: (id: string) => Promise<PublicGuestSummary | null>;
  getGuestVerificationSummary?: (id: string) => Promise<GuestVerificationSummary | null>;
  verifyGuestInvitationEmail?: (guestId: string, email: string) => Promise<boolean>;
  sendVerificationEmail?: (email: string, guestId: string) => Promise<void>;
  completeEmailVerification?: (emailLink: string) => Promise<{ email: string }>;
  completeEmailVerificationWithEmail?: (
    email: string,
    emailLink: string
  ) => Promise<void>;
  isVerificationLink?: (url: string) => boolean;
  sendEmailChangeVerificationEmail?: (email: string, guestId: string) => Promise<void>;
  completeEmailChangeVerification?: (emailLink: string) => Promise<{ email: string }>;
  completeEmailChangeVerificationWithEmail?: (
    email: string,
    emailLink: string
  ) => Promise<{ email: string }>;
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
  listAllGuests?: () => Promise<Guest[]>;
  addGuest?: (fullName: string, email: string) => Promise<string>;
  removeGuest?: (id: string) => Promise<void>;
  listAllRSVPs?: () => Promise<RSVP[]>;
  listUnknownSignupRequests?: () => Promise<UnknownSignupRequest[]>;
  approveUnknownSignup?: (requestId: string, adminUid: string) => Promise<void>;
  listEmailChangeRequests?: () => Promise<EmailChangeRequest[]>;
  approveEmailChange?: (requestId: string, adminUid: string) => Promise<void>;
  denyRequest?: (
    collectionName: 'unknown_signup_requests' | 'email_change_requests',
    requestId: string,
    adminUid: string
  ) => Promise<void>;
  importGuests?: (rows: ImportRow[]) => Promise<ImportResult>;
  exportGuestsCSV?: () => Promise<string>;
  exportRSVPsCSV?: () => Promise<string>;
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
