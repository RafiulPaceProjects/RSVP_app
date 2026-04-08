export type FirestoreDateValue =
  | string
  | {
      toDate: () => Date;
    }
  | {
      seconds: number;
      nanoseconds?: number;
    };

// Represents an invited guest
export interface Guest {
  id: string; // Document ID
  fullName: string;
  normalizedName: string; // Lowercase, trimmed string for searching
  email: string;
  maskedEmail: string; // e.g. j***@gmail.com
  status: 'active' | 'removed';
  rsvpStatus: 'pending' | 'yes' | 'no';
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
}

// Represents an RSVP response
export interface RSVP {
  id: string;
  guestId: string;
  fullName: string;
  email: string;
  response: 'yes' | 'no';
  submittedAt: FirestoreDateValue;
}

// Represents a request by an unknown user trying to RSVP
export interface UnknownSignupRequest {
  id: string;
  fullName: string;
  email: string;
  status: 'pending' | 'approved' | 'denied';
  createdAt: FirestoreDateValue;
  reviewedAt?: FirestoreDateValue;
  reviewedBy?: string; // Admin UID
}

export interface StoredEmailChangeRequest {
  id: string;
  guestId: string;
  fullName: string;
  requestedEmail: string;
  status: 'pending' | 'approved' | 'denied';
  createdAt: FirestoreDateValue;
  reviewedAt?: FirestoreDateValue;
  reviewedBy?: string; // Admin UID
}

// Represents a request by a guest to fix an incorrect email
export interface EmailChangeRequest extends StoredEmailChangeRequest {
  currentEmail?: string;
}

// Represents an Admin user
export interface AdminUser {
  id: string; // User UID
  email: string;
  normalizedEmail?: string;
  role: 'admin';
  isActive: boolean;
  createdAt: FirestoreDateValue;
}
