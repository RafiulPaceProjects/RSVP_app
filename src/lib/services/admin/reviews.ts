'use client';

import {
  approveEmailChange,
  approveUnknownSignup,
  denyRequest,
} from '@/lib/firebase/commands';
import {
  listEmailChangeRequests,
  listUnknownSignupRequests,
} from '@/lib/firebase/queries';
import { getCurrentUser } from '@/lib/firebase/auth';
import type { EmailChangeRequest, UnknownSignupRequest } from '@/types/firebase';

type ReviewableRequest = { status: 'pending' | 'approved' | 'denied' };

function requireAdminUid(): string {
  const uid = getCurrentUser()?.uid;
  if (!uid) {
    throw new Error('You must be signed in as an admin to review requests.');
  }

  return uid;
}

export function splitReviewRequests<T extends ReviewableRequest>(requests: T[]) {
  return {
    pending: requests.filter((request) => request.status === 'pending'),
    reviewed: requests.filter((request) => request.status !== 'pending'),
  };
}

export async function loadUnknownSignupReviewRequests(): Promise<UnknownSignupRequest[]> {
  return listUnknownSignupRequests();
}

export async function approveUnknownSignupRequest(requestId: string): Promise<void> {
  await approveUnknownSignup(requestId, requireAdminUid());
}

export async function denyUnknownSignupRequest(requestId: string): Promise<void> {
  await denyRequest('unknown_signup_requests', requestId, requireAdminUid());
}

export async function loadEmailChangeReviewRequests(): Promise<EmailChangeRequest[]> {
  return listEmailChangeRequests();
}

export async function approveEmailChangeRequest(requestId: string): Promise<void> {
  await approveEmailChange(requestId, requireAdminUid());
}

export async function denyEmailChangeRequest(requestId: string): Promise<void> {
  await denyRequest('email_change_requests', requestId, requireAdminUid());
}
