// src/common/decorators/roles.decorator.ts
import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../modules/users/entities/user.entity'; // Make sure this path is correct

export const ROLES_KEY = 'roles'; // Export the key

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
