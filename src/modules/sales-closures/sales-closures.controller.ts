import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  UseGuards,
  Request,
  Query,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { SalesClosuresService } from './sales-closures.service';
import { CreateSalesClosureDto, UpdateSalesClosureDto } from './dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermission } from '../../common/decorators/permission.decorator';
import { UserRole } from '../users/entities/user.entity';
import { RequestUser } from '../users/interfaces/user.interface';
import { PermissionType } from '../permissions/entities/permission.entity';

@Controller('sales-closures')
@UseGuards(AuthGuard('jwt'), RolesGuard, PermissionsGuard)
export class SalesClosuresController {
  constructor(private readonly salesClosuresService: SalesClosuresService) {}

  @Post()
  @Roles(UserRole.ATTENDANT)
  @RequirePermission(PermissionType.ACTION_CREATE_SALES)
  async create(
    @Body() createSalesClosureDto: CreateSalesClosureDto,
    @Request() req: { user: RequestUser },
  ) {
    if (!req.user.stationId) {
      throw new ForbiddenException('Attendant not assigned to a station.');
    }
    return this.salesClosuresService.create(
      req.user.id,
      req.user.stationId,
      createSalesClosureDto,
    );
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.ATTENDANT)
  @RequirePermission(PermissionType.ACTION_VIEW_SALES)
  async findAll(
    @Request() req: { user: RequestUser },
    @Query('stationId') stationId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('status') status?: string,
  ) {
    let filterStationId: number | undefined;
    if (stationId) {
      filterStationId = parseInt(stationId, 10);
      if (isNaN(filterStationId)) {
        throw new BadRequestException('Invalid stationId provided.');
      }
    }

    return this.salesClosuresService.findAll(
      req.user,
      filterStationId,
      startDate,
      endDate,
      status,
    );
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.ATTENDANT)
  @RequirePermission(PermissionType.ACTION_VIEW_SALES)
  async findOne(
    @Param('id') id: string,
    @Request() req: { user: RequestUser },
  ) {
    return this.salesClosuresService.findOne(+id, req.user);
  }

  @Patch(':id/status')
  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  @RequirePermission(PermissionType.ACTION_APPROVE_SALES)
  async updateStatus(
    @Param('id') id: string,
    @Body() updateSalesClosureDto: UpdateSalesClosureDto,
    @Request() req: { user: RequestUser },
  ) {
    if (req.user.role === UserRole.MANAGER && !req.user.stationId) {
      throw new ForbiddenException('Manager not assigned to a station.');
    }

    // Ensure managerStationId is a number or null. If req.user.stationId is undefined, it becomes null.
    const managerStationId: number | null =
      req.user.role === UserRole.ADMIN ? null : (req.user.stationId ?? null);

    return this.salesClosuresService.updateStatus(
      +id,
      updateSalesClosureDto,
      req.user.id,
      managerStationId,
    );
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async remove(@Param('id') id: string) {
    return this.salesClosuresService.remove(+id);
  }
}
