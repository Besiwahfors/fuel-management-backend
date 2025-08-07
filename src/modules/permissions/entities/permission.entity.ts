import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { UserPermission } from './user-permission.entity';

// Define all possible permission types
export enum PermissionType {
  // Page access permissions
  PAGE_DASHBOARD = 'page_dashboard',
  PAGE_STATIONS = 'page_stations',
  PAGE_USERS = 'page_users',
  PAGE_ATTENDANTS = 'page_attendants',
  PAGE_SALES = 'page_sales',
  PAGE_PRODUCTS = 'page_products',
  PAGE_REPORTS = 'page_reports',
  PAGE_SETTINGS = 'page_settings',
  PAGE_PERMISSIONS = 'page_permissions',

  // Action permissions
  ACTION_CREATE_STATIONS = 'action_create_stations',
  ACTION_EDIT_STATIONS = 'action_edit_stations',
  ACTION_DELETE_STATIONS = 'action_delete_stations',
  ACTION_VIEW_STATIONS = 'action_view_stations',

  ACTION_CREATE_USERS = 'action_create_users',
  ACTION_EDIT_USERS = 'action_edit_users',
  ACTION_DELETE_USERS = 'action_delete_users',
  ACTION_VIEW_USERS = 'action_view_users',

  ACTION_CREATE_ATTENDANTS = 'action_create_attendants',
  ACTION_EDIT_ATTENDANTS = 'action_edit_attendants',
  ACTION_DELETE_ATTENDANTS = 'action_delete_attendants',
  ACTION_VIEW_ATTENDANTS = 'action_view_attendants',
  ACTION_MANAGE_ATTENDANTS = 'action_manage_attendants',

  ACTION_CREATE_SALES = 'action_create_sales',
  ACTION_EDIT_SALES = 'action_edit_sales',
  ACTION_DELETE_SALES = 'action_delete_sales',
  ACTION_VIEW_SALES = 'action_view_sales',
  ACTION_APPROVE_SALES = 'action_approve_sales',
  ACTION_DECLINE_SALES = 'action_decline_sales',

  ACTION_CREATE_PRODUCTS = 'action_create_products',
  ACTION_EDIT_PRODUCTS = 'action_edit_products',
  ACTION_DELETE_PRODUCTS = 'action_delete_products',
  ACTION_VIEW_PRODUCTS = 'action_view_products',

  ACTION_VIEW_REPORTS = 'action_view_reports',
  ACTION_GENERATE_REPORTS = 'action_generate_reports',

  ACTION_EDIT_SETTINGS = 'action_edit_settings',
  ACTION_VIEW_SETTINGS = 'action_view_settings',

  ACTION_VIEW_PERMISSIONS = 'action_view_permissions',
  ACTION_MANAGE_PERMISSIONS = 'action_manage_permissions',
}

@Entity()
export class Permission {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    type: 'enum',
    enum: PermissionType,
    unique: true,
  })
  type: PermissionType;

  @Column({ nullable: true })
  description: string;

  @OneToMany(
    () => UserPermission,
    (userPermission) => userPermission.permissionType,
  ) // Corrected to userPermission.permissionType
  userPermissions: UserPermission[];
}
