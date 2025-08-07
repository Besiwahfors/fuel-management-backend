import { UserRole as UserRoleEnum } from '../entities/user.entity'; // Import enum from entity

export enum UserRole {
  ADMIN = 'admin',
  MANAGER = 'manager',
  ATTENDANT = 'attendant',
}

// Interface for the user object expected in NestJS Request (after JWT authentication)
export interface RequestUser {
  id: number;
  email: string;
  role: UserRoleEnum; // Use the enum from the entity for consistency
  stationId?: number | null; // stationId can be null for ADMINs or unassigned managers
  // Add any other properties included in your JWT payload, e.g., 'iat', 'exp'
}
