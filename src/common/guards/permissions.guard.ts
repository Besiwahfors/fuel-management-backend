import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_PERMISSION_KEY } from '../decorators/permission.decorator';
import { PermissionType } from '../../modules/permissions/entities/permission.entity';
import { Request } from 'express';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<
      PermissionType[]
    >(REQUIRE_PERMISSION_KEY, [context.getHandler(), context.getClass()]);

    if (!requiredPermissions) {
      return true; // No specific permissions required for this route
    }

    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user as any; // Assuming user object is attached to request by JWT strategy

    if (!user || !user.permissions) {
      return false; // User not authenticated or no permissions found
    }

    // Check if the user has all required permissions
    return requiredPermissions.every((permission) =>
      user.permissions.some(
        (userPerm) => userPerm.type === permission && userPerm.isAllowed,
      ),
    );
  }
}
