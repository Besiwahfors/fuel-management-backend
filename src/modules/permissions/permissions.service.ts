import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Permission, PermissionType } from './entities/permission.entity';
import { UserPermission } from './entities/user-permission.entity';
import { UserRole } from '../users/entities/user.entity';

@Injectable()
export class PermissionsService {
  constructor(
    @InjectRepository(Permission)
    private permissionRepository: Repository<Permission>,
    @InjectRepository(UserPermission)
    private userPermissionRepository: Repository<UserPermission>,
  ) {}

  // Initialize all permissions in the database
  async initPermissions() {
    const existingPermissions = await this.permissionRepository.find();
    const existingTypes = existingPermissions.map((p) => p.type);

    // Create missing permissions
    const allPermissionTypes = Object.values(PermissionType);
    const missingTypes = allPermissionTypes.filter(
      (type) => !existingTypes.includes(type),
    );

    if (missingTypes.length > 0) {
      const newPermissions = missingTypes.map((type) =>
        this.permissionRepository.create({
          type,
          description: this.generateDescription(type),
        }),
      );

      await this.permissionRepository.save(newPermissions);
    }

    return this.permissionRepository.find();
  }

  // Helper method to generate human-readable descriptions
  private generateDescription(type: PermissionType): string {
    const parts = type.split('_');
    if (parts.length < 2) return type;

    const action = parts[0].toLowerCase();
    const resource = parts.slice(1).join(' ').toLowerCase();

    if (action === 'page') {
      return `Access to ${resource} page`;
    } else {
      return `Permission to ${action} ${resource}`;
    }
  }

  // Get all defined permissions
  async getAllPermissions(): Promise<Permission[]> {
    return this.permissionRepository.find();
  }

  // Get permissions for a specific user
  async getUserPermissions(userId: number): Promise<UserPermission[]> {
    return this.userPermissionRepository.find({
      where: { userId },
    });
  }

  // Set a permission for a user
  async setUserPermission(
    userId: number,
    permissionType: PermissionType,
    isAllowed: boolean,
  ): Promise<UserPermission> {
    // Check if permission already exists for user
    let userPermission = await this.userPermissionRepository.findOne({
      where: { userId, permissionType },
    });

    if (userPermission) {
      // Update existing permission
      userPermission.isAllowed = isAllowed;
      return this.userPermissionRepository.save(userPermission);
    } else {
      // Create new permission
      userPermission = this.userPermissionRepository.create({
        userId,
        permissionType,
        isAllowed,
      });
      return this.userPermissionRepository.save(userPermission);
    }
  }

  // Set multiple permissions for a user
  async setUserPermissions(
    userId: number,
    permissions: { type: PermissionType; isAllowed: boolean }[],
  ): Promise<UserPermission[]> {
    const results: UserPermission[] = []; // Corrected type to UserPermission[]

    for (const perm of permissions) {
      const result = await this.setUserPermission(
        userId,
        perm.type,
        perm.isAllowed,
      );
      results.push(result);
    }

    return results;
  }

  // Delete a specific permission for a user
  async deleteUserPermission(
    userId: number,
    permissionType: PermissionType,
  ): Promise<void> {
    const result = await this.userPermissionRepository.delete({
      userId,
      permissionType,
    });

    if (result.affected === 0) {
      throw new NotFoundException(
        `Permission ${permissionType} for user ${userId} not found.`,
      );
    }
  }

  // Delete all permissions for a user
  async deleteAllUserPermissions(userId: number): Promise<void> {
    await this.userPermissionRepository.delete({ userId });
  }

  // Get default permissions for a role
  getDefaultPermissionsForRole(
    role: UserRole,
  ): { type: PermissionType; isAllowed: boolean }[] {
    switch (role) {
      case UserRole.ADMIN:
        // Admin has all permissions
        return Object.values(PermissionType).map((type) => ({
          type,
          isAllowed: true,
        }));

      case UserRole.MANAGER:
        // Managers have limited permissions
        return [
          { type: PermissionType.PAGE_DASHBOARD, isAllowed: true },
          { type: PermissionType.PAGE_ATTENDANTS, isAllowed: true },
          { type: PermissionType.PAGE_SALES, isAllowed: true },
          { type: PermissionType.PAGE_PRODUCTS, isAllowed: true },
          { type: PermissionType.PAGE_REPORTS, isAllowed: true },

          { type: PermissionType.ACTION_VIEW_ATTENDANTS, isAllowed: true },
          { type: PermissionType.ACTION_MANAGE_ATTENDANTS, isAllowed: true },
          { type: PermissionType.ACTION_VIEW_SALES, isAllowed: true },
          { type: PermissionType.ACTION_APPROVE_SALES, isAllowed: true },
          { type: PermissionType.ACTION_VIEW_PRODUCTS, isAllowed: true },
          { type: PermissionType.ACTION_VIEW_REPORTS, isAllowed: true },
        ];

      case UserRole.ATTENDANT:
        // Attendants have very limited permissions
        return [
          { type: PermissionType.PAGE_DASHBOARD, isAllowed: true },
          { type: PermissionType.PAGE_SALES, isAllowed: true },
          { type: PermissionType.ACTION_CREATE_SALES, isAllowed: true },
          { type: PermissionType.ACTION_VIEW_SALES, isAllowed: true },
        ];

      default:
        return [];
    }
  }
}
