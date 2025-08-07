import { SetMetadata } from '@nestjs/common';
import { PermissionType } from '../../modules/permissions/entities/permission.entity';

export const REQUIRE_PERMISSION_KEY = 'require_permission';

export const RequirePermission = (...permissions: PermissionType[]) =>
  SetMetadata(REQUIRE_PERMISSION_KEY, permissions);
