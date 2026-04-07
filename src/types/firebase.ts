// Represents an invited guest
export interface Guest {
  id: string; // Document ID
  fullName: string;
  normalizedName: string; // Lowercase, trimmed string for searching
  email: string;
  maskedEmail: string; // e.g. j***@gmail.com
  status: 'active' | 'removed';
  rsvpStatus: 'pending' | 'yes' | 'no';
  createdAt: string; // ISO String or Firestore Timestamp, simplified as string for now
  updatedAt: string;
}

// Represents an RSVP response
export interface RSVP {
  id: string;
  guestId: string;
  fullName: string;
  email: string;
  response: 'yes' | 'no';
  submittedAt: string;
}

// Represents a request by an unknown user trying to RSVP
export interface UnknownSignupRequest {
  id: string;
  fullName: string;
  email: string;
  status: 'pending' | 'approved' | 'denied';
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string; // Admin UID
}

// Represents a request by a guest to fix an incorrect email
export interface EmailChangeRequest {
  id: string;
  guestId: string;
  fullName: string;
  oldEmail?: string;
  currentEmail?: string;
  requestedEmail: string;
  status: 'pending' | 'approved' | 'denied';
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string; // Admin UID
}

// Represents an Admin user
export interface AdminUser {
  id: string; // User UID
  email: string;
  normalizedEmail?: string;
  role: 'admin';
  isActive: boolean;
  createdAt: string;
}
