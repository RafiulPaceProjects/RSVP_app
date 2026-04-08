export function formatAdminDate(value: unknown): string {
  if (!value) return '—';

  if (typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? value
      : parsed.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
  }

  if (typeof value === 'object' && value !== null) {
    const maybeTimestamp = value as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTimestamp.toDate === 'function') {
      return maybeTimestamp.toDate().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    if (typeof maybeTimestamp.seconds === 'number') {
      return new Date(maybeTimestamp.seconds * 1000).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }

  return '—';
}

export function getActionErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error) || !error.message) {
    return fallback;
  }

  const message = error.message;
  switch (message) {
    case 'Request has already been reviewed.':
    case 'Unknown signup request has already been reviewed.':
    case 'Email change request has already been reviewed.':
      return 'This request was already reviewed. Refresh the page to see the latest status.';
    case 'Another active guest already uses that email.':
      return 'That email is already assigned to another active guest.';
    case 'An active guest already exists for this email.':
      return 'An active guest already exists for that email.';
    case 'Guest is no longer active':
      return 'This guest is no longer active, so the request cannot be completed.';
    default:
      return message;
  }
}
