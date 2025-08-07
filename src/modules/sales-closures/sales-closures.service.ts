import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindManyOptions } from 'typeorm';
import {
  SalesClosure,
  SalesClosureStatus,
} from './entities/sales-closure.entity';
import { CreateSalesClosureDto, UpdateSalesClosureDto } from './dto';
import { Attendant } from '../attendants/entities/attendant.entity';
import { Station } from '../stations/entities/station.entity';
// Removed direct import of User from './entities/user.entity' to avoid circular dependency issues
// when importing RequestUser from '../users/interfaces/user.interface'.
// We'll primarily use RequestUser for authenticated user data in service methods.
import { UserRole } from '../users/entities/user.entity'; // Keep for enum reference
import { RequestUser } from '../users/interfaces/user.interface'; // Import RequestUser

@Injectable()
export class SalesClosuresService {
  constructor(
    @InjectRepository(SalesClosure)
    private salesClosuresRepository: Repository<SalesClosure>,
    @InjectRepository(Attendant)
    private attendantsRepository: Repository<Attendant>,
    @InjectRepository(Station)
    private stationsRepository: Repository<Station>,
    // Removed @InjectRepository(User) as it's not directly needed for most operations here
    // If you need to fetch full User entities within this service (e.g., for managerApprovedBy field population if not done via relation),
    // you would inject UsersService instead of the raw User Repository to prevent circular dependencies.
    // For now, managerApprovedBy is handled by saving the ID, and TypeORM relations will load the User entity.
  ) {}

  /**
   * Attendant submits their daily sales closure report.
   * Ensures only one report per attendant per day.
   */
  async create(
    attendantId: number,
    stationId: number,
    createSalesClosureDto: CreateSalesClosureDto,
  ): Promise<SalesClosure> {
    const { date } = createSalesClosureDto;

    // Check if attendant and station exist (simple existence check for IDs)
    // You could load full entities if more properties are needed, but for validation, ID is enough.
    const attendantExists = await this.attendantsRepository.count({
      where: { id: attendantId },
    });
    if (!attendantExists) {
      throw new NotFoundException(
        `Attendant with ID ${attendantId} not found.`,
      );
    }
    const stationExists = await this.stationsRepository.count({
      where: { id: stationId },
    });
    if (!stationExists) {
      throw new NotFoundException(`Station with ID ${stationId} not found.`);
    }

    // Ensure the attendant is assigned to the station they are reporting for (security check)
    const attendant = await this.attendantsRepository.findOne({
      where: { id: attendantId },
      relations: ['station'],
    });
    if (!attendant || attendant.stationId !== stationId) {
      throw new ForbiddenException(
        'Attendant is not assigned to the specified station or attendant not found.',
      );
    }

    // Check for existing report for the same attendant and date
    const existingReport = await this.salesClosuresRepository.findOne({
      where: { attendantId: attendantId, date: date },
    });

    if (existingReport) {
      throw new BadRequestException(
        `A sales closure report for attendant ${attendantId} on ${date} already exists.`,
      );
    }

    const salesClosure = this.salesClosuresRepository.create({
      ...createSalesClosureDto,
      attendantId: attendantId,
      stationId: stationId,
      status: SalesClosureStatus.PENDING, // Always pending on submission
    });

    return this.salesClosuresRepository.save(salesClosure);
  }

  /**
   * Admin sees all sales closures. Manager sees sales closures for their station. Attendant sees their own.
   */
  async findAll(
    requestingUser: RequestUser,
    stationId?: number,
  ): Promise<SalesClosure[]> {
    // Changed User to RequestUser
    const queryOptions: FindManyOptions<SalesClosure> = {
      relations: ['attendant', 'station', 'managerApprovedBy'],
      order: {
        submittedAt: 'DESC', // Order by submission date, newest first
      },
    };

    if (requestingUser.role === UserRole.MANAGER) {
      if (!requestingUser.stationId) {
        throw new ForbiddenException('Manager is not assigned to a station.');
      }
      queryOptions.where = { stationId: requestingUser.stationId };
    } else if (requestingUser.role === UserRole.ADMIN) {
      // Admin can filter by stationId if provided in query
      if (stationId) {
        queryOptions.where = { stationId: stationId };
      }
    } else if (requestingUser.role === UserRole.ATTENDANT) {
      // An attendant can only see their own sales closures
      queryOptions.where = { attendantId: requestingUser.id }; // Assuming attendant's JWT has their attendant ID as user.id
    }

    return this.salesClosuresRepository.find(queryOptions);
  }

  /**
   * Get a single sales closure report.
   * Admins can see any. Managers can see reports from their station. Attendants see their own.
   */
  async findOne(
    id: number,
    requestingUser: RequestUser,
  ): Promise<SalesClosure> {
    // Changed User to RequestUser
    const salesClosure = await this.salesClosuresRepository.findOne({
      where: { id },
      relations: ['attendant', 'station', 'managerApprovedBy'],
    });

    if (!salesClosure) {
      throw new NotFoundException(
        `Sales Closure report with ID ${id} not found.`,
      );
    }

    // Authorization check
    if (requestingUser.role === UserRole.MANAGER) {
      if (
        !requestingUser.stationId ||
        salesClosure.stationId !== requestingUser.stationId
      ) {
        throw new ForbiddenException(
          'You are not authorized to view this sales closure report.',
        );
      }
    } else if (requestingUser.role === UserRole.ATTENDANT) {
      // Assuming attendant's JWT payload has their attendant ID as user.id
      if (salesClosure.attendantId !== requestingUser.id) {
        throw new ForbiddenException(
          'You are not authorized to view this sales closure report.',
        );
      }
    }
    // Admin can view any, no additional check needed

    return salesClosure;
  }

  /**
   * Manager approves or rejects a sales closure report.
   */
  async updateStatus(
    id: number,
    updateSalesClosureDto: UpdateSalesClosureDto,
    requestingManagerId: number,
    requestingManagerStationId: number,
  ): Promise<SalesClosure> {
    const salesClosure = await this.salesClosuresRepository.findOne({
      where: { id },
    });

    if (!salesClosure) {
      throw new NotFoundException(
        `Sales Closure report with ID ${id} not found.`,
      );
    }

    // Ensure manager is authorized for this station
    if (salesClosure.stationId !== requestingManagerStationId) {
      throw new ForbiddenException(
        'You are not authorized to approve/reject reports for this station.',
      );
    }

    // Only pending reports can be updated
    if (salesClosure.status !== SalesClosureStatus.PENDING) {
      throw new BadRequestException(
        `Sales closure report is already ${salesClosure.status}. Cannot update status.`,
      );
    }

    // Update status and approval details
    salesClosure.status = updateSalesClosureDto.status || salesClosure.status;
    salesClosure.approvalNotes =
      updateSalesClosureDto.approvalNotes || salesClosure.approvalNotes;
    salesClosure.managerApprovedById = requestingManagerId;
    salesClosure.approvedAt = new Date();

    return this.salesClosuresRepository.save(salesClosure);
  }

  /**
   * Delete a sales closure report (Admin only).
   */
  async remove(id: number): Promise<void> {
    const result = await this.salesClosuresRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(
        `Sales Closure report with ID ${id} not found.`,
      );
    }
  }
}
