// src/common/guards/roles.guard.ts
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../modules/users/entities/user.entity'; // Make sure this path is correct
import { ROLES_KEY } from '../../common/decorators/roles.decorator'; // Make sure this path is correct

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true; // No roles specified, allow access
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user; // Get the user object from the request (expected by AuthGuard)

    if (!user || !user.role) {
      // If user is not authenticated or role is missing, deny access
      return false;
    }

    // Check if the user's role is included in the required roles
    const hasRole = requiredRoles.some((role) => user.role === role);
    return hasRole;
  }
}
