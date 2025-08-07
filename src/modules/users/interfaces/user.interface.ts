import { UserRole } from '../entities/user.entity';
import { PermissionType } from '../../permissions/entities/permission.entity';

export interface RequestUser {
  id: number;
  email?: string; // Make email optional or ensure it's always present
  username?: string; // Add username property
  role: UserRole;
  stationId?: number | null;
  permissions?: { type: PermissionType; isAllowed: boolean }[];
}
