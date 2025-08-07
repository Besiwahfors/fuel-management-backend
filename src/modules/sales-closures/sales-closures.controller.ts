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
  Query, // For filtering findAll by stationId
  BadRequestException, // Import for specific exceptions
  ForbiddenException,
} from '@nestjs/common';
import { SalesClosuresService } from './sales-closures.service';
import { CreateSalesClosureDto, UpdateSalesClosureDto } from './dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity'; // For roles
import { RequestUser } from '../users/interfaces/user.interface'; // For req.user typing

@Controller('sales-closures')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class SalesClosuresController {
  constructor(private readonly salesClosuresService: SalesClosuresService) {}

  /**
   * Attendant submits their daily sales closure report.
   * Attendant ID and Station ID are extracted from the JWT payload.
   */
  @Post()
  @Roles(UserRole.ATTENDANT) // Only attendants can submit
  async create(
    @Body() createSalesClosureDto: CreateSalesClosureDto,
    @Request() req: { user: RequestUser },
  ) {
    // Assuming Attendant's JWT payload has their ID as `req.user.id` and `stationId`
    if (!req.user.stationId) {
      throw new ForbiddenException('Attendant not assigned to a station.');
    }
    return this.salesClosuresService.create(
      req.user.id,
      req.user.stationId,
      createSalesClosureDto,
    );
  }

  /**
   * Get all sales closure reports (Admin sees all, Manager sees own station, Attendant sees own reports).
   * Admin can also filter by stationId via query param.
   */
  @Get()
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.ATTENDANT)
  async findAll(
    @Request() req: { user: RequestUser },
    @Query('stationId') stationId?: string,
  ) {
    let filterStationId: number | undefined;
    if (stationId) {
      filterStationId = parseInt(stationId, 10);
      if (isNaN(filterStationId)) {
        throw new BadRequestException('Invalid stationId provided.');
      }
    }
    // The service will apply role-based filtering
    return this.salesClosuresService.findAll(req.user, filterStationId);
  }

  /**
   * Get a single sales closure report by ID.
   * Admin can see any. Manager can see reports from their station. Attendant sees their own.
   */
  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.ATTENDANT)
  async findOne(
    @Param('id') id: string,
    @Request() req: { user: RequestUser },
  ) {
    return this.salesClosuresService.findOne(+id, req.user);
  }

  /**
   * Manager approves or rejects a sales closure report.
   * Only accessible by Managers (and Admins if you want them to manually approve).
   * Note: This is an example, typically only Managers approve/reject.
   */
  @Patch(':id/status')
  @Roles(UserRole.MANAGER) // Only managers can change status
  async updateStatus(
    @Param('id') id: string,
    @Body() updateSalesClosureDto: UpdateSalesClosureDto,
    @Request() req: { user: RequestUser },
  ) {
    if (!req.user.stationId) {
      throw new ForbiddenException('Manager not assigned to a station.');
    }
    // Ensure the manager ID from JWT is passed for auditing
    return this.salesClosuresService.updateStatus(
      +id,
      updateSalesClosureDto,
      req.user.id,
      req.user.stationId,
    );
  }

  /**
   * Delete a sales closure report (Admin only).
   */
  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async remove(@Param('id') id: string) {
    return this.salesClosuresService.remove(+id);
  }
}
