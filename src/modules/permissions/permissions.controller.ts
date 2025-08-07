import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { PermissionsService } from './permissions.service';
import { PermissionType } from './entities/permission.entity';

@Controller('permissions')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Get()
  @Roles(UserRole.ADMIN)
  async getAllPermissions() {
    return this.permissionsService.getAllPermissions();
  }

  @Get('user/:userId')
  @Roles(UserRole.ADMIN)
  async getUserPermissions(@Param('userId', ParseIntPipe) userId: number) {
    return this.permissionsService.getUserPermissions(userId);
  }

  @Post('user/:userId')
  @Roles(UserRole.ADMIN)
  async setUserPermissions(
    @Param('userId', ParseIntPipe) userId: number,
    @Body()
    permissionsData: {
      permissions: { type: PermissionType; isAllowed: boolean }[];
    },
  ) {
    return this.permissionsService.setUserPermissions(
      userId,
      permissionsData.permissions,
    );
  }

  @Delete('user/:userId')
  @Roles(UserRole.ADMIN)
  async deleteAllUserPermissions(
    @Param('userId', ParseIntPipe) userId: number,
  ) {
    await this.permissionsService.deleteAllUserPermissions(userId);
    return { success: true, message: 'All user permissions deleted' };
  }

  @Delete('user/:userId/:permissionType')
  @Roles(UserRole.ADMIN)
  async deleteUserPermission(
    @Param('userId', ParseIntPipe) userId: number,
    @Param('permissionType') permissionType: PermissionType,
  ) {
    await this.permissionsService.deleteUserPermission(userId, permissionType);
    return { success: true, message: 'Permission deleted' };
  }

  @Post('init')
  @Roles(UserRole.ADMIN)
  async initPermissions() {
    return this.permissionsService.initPermissions();
  }
}
