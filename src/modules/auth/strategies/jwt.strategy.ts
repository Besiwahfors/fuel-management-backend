import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../../users/users.service';
import { AttendantsService } from '../../attendants/attendants.service';
import { UserRole } from '../../users/entities/user.entity';
import { PermissionsService } from '../../permissions/permissions.service';
import { PermissionType } from '../../permissions/entities/permission.entity';
import { RequestUser } from '../../users/interfaces/user.interface';

interface JwtTokenPayload {
  sub: number;
  email?: string;
  role: string;
  code?: string;
  iat: number;
  exp: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private usersService: UsersService,
    private attendantsService: AttendantsService,
    private permissionsService: PermissionsService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtTokenPayload): Promise<RequestUser> {
    console.log('--- JWT Strategy Validate Call ---');
    console.log('Received Payload (from token):', payload);
    console.log(
      'Payload sub (entity ID):',
      payload.sub,
      'Type:',
      typeof payload.sub,
    );

    const id = Number(payload.sub);

    if (isNaN(id)) {
      console.error(
        'Authentication failed: Payload sub is not a valid number. Payload:',
        payload,
      );
      throw new UnauthorizedException('Invalid user ID in token.');
    }

    console.log('Parsed ID for DB query:', id, 'Type:', typeof id);

    let entity: any;
    let actualRole: UserRole;
    let permissions: { type: PermissionType; isAllowed: boolean }[] = [];

    if ((payload.role as UserRole) === UserRole.ATTENDANT) {
      console.log(`Validating as Attendant. Attendant ID: ${id}`);
      entity = await this.attendantsService.findOne(id);
      actualRole = UserRole.ATTENDANT;

      const defaultAttendantPermissions = [
        PermissionType.PAGE_DASHBOARD,
        PermissionType.PAGE_SALES,
        PermissionType.ACTION_VIEW_SALES,
        PermissionType.ACTION_CREATE_SALES,
      ];

      permissions = defaultAttendantPermissions.map((type) => ({
        type,
        isAllowed: true,
      }));
    } else if (
      (payload.role as UserRole) === UserRole.ADMIN ||
      (payload.role as UserRole) === UserRole.MANAGER
    ) {
      console.log(`Validating as User (Admin/Manager). User ID: ${id}`);
      entity = await this.usersService.findOne(id);
      actualRole = entity?.role;

      if (actualRole === UserRole.ADMIN) {
        permissions = Object.values(PermissionType).map((type) => ({
          type,
          isAllowed: true,
        }));
      } else if (actualRole === UserRole.MANAGER) {
        try {
          const userPermissions =
            await this.permissionsService.getUserPermissions(id);

          if (userPermissions && userPermissions.length > 0) {
            permissions = userPermissions.map((up) => ({
              type: up.permissionType,
              isAllowed: up.isAllowed,
            }));
          } else {
            const defaultManagerPermissions = [
              PermissionType.PAGE_DASHBOARD,
              PermissionType.PAGE_SALES,
              PermissionType.PAGE_ATTENDANTS,
              PermissionType.PAGE_REPORTS,
              PermissionType.ACTION_VIEW_SALES,
              PermissionType.ACTION_APPROVE_SALES,
              PermissionType.ACTION_VIEW_ATTENDANTS,
              PermissionType.ACTION_MANAGE_ATTENDANTS,
              PermissionType.ACTION_VIEW_REPORTS,
            ];

            permissions = defaultManagerPermissions.map((type) => ({
              type,
              isAllowed: true,
            }));
          }
        } catch (error) {
          console.error('Error fetching user permissions:', error);
        }
      }
    } else {
      console.error(
        `Authentication failed: Unknown role in JWT payload: ${payload.role}`,
      );
      throw new UnauthorizedException('Unknown user role in token');
    }

    if (!entity) {
      console.error(
        'Authentication failed: Entity (User or Attendant) not found for ID:',
        id,
        'and role:',
        payload.role,
      );
      throw new UnauthorizedException('User or Attendant not found');
    }

    return {
      id: entity.id,
      email: entity.email || entity.code, // Use email for User, code for Attendant
      role: actualRole,
      stationId: entity.station?.id,
      permissions,
    };
  }
}
