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

export interface ReviewCase {
  id: string;
  sourceCollection: 'unknown_signup_requests' | 'email_change_requests';
  sourceId: string;
  kind: 'unknown_signup' | 'email_change';
  status: 'pending' | 'approved' | 'denied';
  fullName: string;
  email: string;
  requestedEmail?: string;
  currentEmail?: string;
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
  reviewedAt?: FirestoreDateValue;
  reviewedBy?: string;
}

export interface DashboardMetrics {
  id: string;
  totalGuests: number;
  totalRSVPs: number;
  yesCount: number;
  noCount: number;
  pendingUnknownSignups: number;
  pendingEmailChanges: number;
  updatedAt: FirestoreDateValue;
}

export interface AuditLog {
  id: string;
  sourceCollection: string;
  sourceId: string;
  operation: 'create' | 'update' | 'delete';
  actorType?: string;
  actorId?: string;
  summary: string;
  createdAt: FirestoreDateValue;
}

export interface OutboxEvent {
  id: string;
  type: string;
  sourceCollection: string;
  sourceId: string;
  status: 'queued' | 'processed' | 'failed';
  payload: Record<string, unknown>;
  createdAt: FirestoreDateValue;
  processedAt?: FirestoreDateValue;
}

export interface EmailDeliveryLog {
  id: string;
  outboxEventId: string;
  type: string;
  status: 'processed' | 'failed';
  recipient?: string;
  createdAt: FirestoreDateValue;
  processedAt: FirestoreDateValue;
}

export interface ImportJob {
  id: string;
  status: 'running' | 'completed' | 'failed';
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
  created: number;
  skipped: number;
  errorCount: number;
}

export interface IdempotencyKey {
  id: string;
  scope: string;
  payloadHash: string;
  status: 'pending' | 'completed';
  createdAt: FirestoreDateValue;
  completedAt?: FirestoreDateValue;
}
