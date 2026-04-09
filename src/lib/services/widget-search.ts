import { searchGuests, type PublicGuestSummary } from '@/lib/firebase/queries';

export type WidgetSearchResult = PublicGuestSummary;

export const WIDGET_SEARCH_ERROR_MESSAGE =
  'Search failed. Please check your connection and try again.';

export function getWidgetSearchReasonMessage(reason: string | null): string | null {
  return reason === 'missing-invitation'
    ? 'We could not continue because your invitation link was incomplete. Please search for your name again.'
    : null;
}

export function getWidgetVerifyHref(guestId: string): string {
  return `/widget/verify?guestId=${encodeURIComponent(guestId)}`;
}

export function getUnknownReviewHref(searchQuery: string): string {
  return `/widget/request-review?type=unknown&name=${encodeURIComponent(searchQuery.trim())}`;
}

export async function searchWidgetGuests(query: string): Promise<WidgetSearchResult[]> {
  return searchGuests(query);
}
