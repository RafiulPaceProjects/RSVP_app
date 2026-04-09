import {
  maskEmail as domainMaskEmail,
  normalizeEmail as domainNormalizeEmail,
} from '@domain/shared/schema';

export function normalizeEmail(email: string): string {
  return domainNormalizeEmail(email);
}

export function maskEmail(email: string): string {
  return domainMaskEmail(email);
}

export async function hashEmailForLookup(email: string): Promise<string> {
  const normalizedEmail = normalizeEmail(email);
  const encoder = new TextEncoder();
  const data = encoder.encode(normalizedEmail);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function matchesMaskedEmailPattern(email: string, maskedEmail: string): boolean {
  const normalizedEmail = normalizeEmail(email);
  const atIndex = normalizedEmail.indexOf('@');
  if (atIndex <= 0) {
    return false;
  }

  const local = normalizedEmail.slice(0, atIndex);
  const domain = normalizedEmail.slice(atIndex + 1);

  const maskedAtIndex = maskedEmail.indexOf('@');
  if (maskedAtIndex <= 1) {
    return false;
  }

  const maskedLocal = maskedEmail.slice(0, maskedAtIndex);
  const maskedDomain = maskedEmail.slice(maskedAtIndex + 1);

  return local[0] === maskedLocal[0] && domain === maskedDomain;
}
