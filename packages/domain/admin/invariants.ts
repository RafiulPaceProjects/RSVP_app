import { authorizationError } from '../shared/errors';
import type { AdminUser } from './types';

export function assertAdminUserActive(adminUser: AdminUser): void {
  if (!adminUser.isActive) {
    throw authorizationError('Admin user is inactive.', { uid: adminUser.uid });
  }
}
