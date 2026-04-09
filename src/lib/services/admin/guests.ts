'use client';

import { addGuest, removeGuest } from '@/lib/firebase/commands';
import { listAllGuests } from '@/lib/firebase/queries';
import type { Guest } from '@/types/firebase';

export async function loadAdminGuests(): Promise<Guest[]> {
  return listAllGuests();
}

export function filterAdminGuests(guests: Guest[], search: string): Guest[] {
  const query = search.trim().toLowerCase();
  if (!query) {
    return guests;
  }

  return guests.filter((guest) => (
    guest.fullName.toLowerCase().includes(query) || guest.email.toLowerCase().includes(query)
  ));
}

export function countActiveGuests(guests: Guest[]): number {
  return guests.filter((guest) => guest.status === 'active').length;
}

export async function createAdminGuest(fullName: string, email: string): Promise<string> {
  return addGuest(fullName, email);
}

export async function hideAdminGuest(id: string): Promise<void> {
  await removeGuest(id);
}
