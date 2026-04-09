'use client';

import { getDashboardStats, type DashboardStats } from '@/lib/firebase/queries';

export interface AdminDashboardViewModel extends DashboardStats {
  responseRatePct: number;
  pendingRsvps: number;
  openQueue: number;
}

export async function loadAdminDashboard(): Promise<AdminDashboardViewModel> {
  const stats = await getDashboardStats();
  const responseRatePct =
    stats.totalGuests > 0 ? Math.round((stats.totalRSVPs / stats.totalGuests) * 100) : 0;
  const pendingRsvps = Math.max(stats.totalGuests - stats.totalRSVPs, 0);
  const openQueue = stats.pendingUnknownSignups + stats.pendingEmailChanges;

  return {
    ...stats,
    responseRatePct,
    pendingRsvps,
    openQueue,
  };
}
