import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  FindManyOptions,
  Between,
  MoreThanOrEqual,
  LessThanOrEqual,
} from 'typeorm';
import {
  SalesClosure,
  SalesClosureStatus,
} from './entities/sales-closure.entity';
import { CreateSalesClosureDto, UpdateSalesClosureDto } from './dto';
import { Attendant } from '../attendants/entities/attendant.entity';
import { Station } from '../stations/entities/station.entity';
import { UserRole } from '../users/entities/user.entity';
import { RequestUser } from '../users/interfaces/user.interface';

@Injectable()
export class SalesClosuresService {
  constructor(
    @InjectRepository(SalesClosure)
    private salesClosuresRepository: Repository<SalesClosure>,
    @InjectRepository(Attendant)
    private attendantsRepository: Repository<Attendant>,
    @InjectRepository(Station)
    private stationsRepository: Repository<Station>,
  ) {}

  async create(
    attendantId: number,
    stationId: number,
    createSalesClosureDto: CreateSalesClosureDto,
  ): Promise<SalesClosure> {
    const { date } = createSalesClosureDto;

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

    const attendant = await this.attendantsRepository.findOne({
      where: { id: attendantId },
      relations: ['station'],
    });
    if (!attendant || attendant.stationId !== stationId) {
      throw new ForbiddenException(
        'Attendant is not assigned to the specified station or attendant not found.',
      );
    }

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
      status: SalesClosureStatus.PENDING,
    });

    return this.salesClosuresRepository.save(salesClosure);
  }

  async findAll(
    requestingUser: RequestUser,
    stationId?: number,
    startDate?: string,
    endDate?: string,
    status?: string,
  ): Promise<SalesClosure[]> {
    const queryOptions: FindManyOptions<SalesClosure> = {
      relations: ['attendant', 'station', 'managerApprovedBy'],
      order: {
        submittedAt: 'DESC',
      },
      where: {},
    };

    if (requestingUser.role === UserRole.MANAGER) {
      if (!requestingUser.stationId) {
        throw new ForbiddenException('Manager is not assigned to a station.');
      }
      queryOptions.where = { stationId: requestingUser.stationId };
    } else if (requestingUser.role === UserRole.ADMIN) {
      if (stationId) {
        queryOptions.where = { stationId: stationId };
      }
    } else if (requestingUser.role === UserRole.ATTENDANT) {
      queryOptions.where = { attendantId: requestingUser.id };
    }

    if (startDate || endDate) {
      try {
        if (startDate && endDate) {
          const start = new Date(startDate);
          const end = new Date(endDate);

          if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            throw new BadRequestException(
              'Invalid date format. Use YYYY-MM-DD.',
            );
          }

          (queryOptions.where as any).date = Between(start, end); // Cast to any to allow Date object
        } else if (startDate) {
          const start = new Date(startDate);
          if (isNaN(start.getTime())) {
            throw new BadRequestException(
              'Invalid date format. Use YYYY-MM-DD.',
            );
          }
          (queryOptions.where as any).date = MoreThanOrEqual(start); // Cast to any to allow Date object
        } else if (endDate) {
          const end = new Date(endDate);
          if (isNaN(end.getTime())) {
            throw new BadRequestException(
              'Invalid date format. Use YYYY-MM-DD.',
            );
          }
          (queryOptions.where as any).date = LessThanOrEqual(end); // Cast to any to allow Date object
        }
      } catch (error) {
        if (error instanceof BadRequestException) {
          throw error;
        }
        throw new BadRequestException('Invalid date format. Use YYYY-MM-DD.');
      }
    }

    if (
      status &&
      Object.values(SalesClosureStatus).includes(status as SalesClosureStatus)
    ) {
      queryOptions.where = {
        ...queryOptions.where,
        status: status as SalesClosureStatus,
      };
    }

    return this.salesClosuresRepository.find(queryOptions);
  }

  async findOne(
    id: number,
    requestingUser: RequestUser,
  ): Promise<SalesClosure> {
    const salesClosure = await this.salesClosuresRepository.findOne({
      where: { id },
      relations: ['attendant', 'station', 'managerApprovedBy'],
    });

    if (!salesClosure) {
      throw new NotFoundException(
        `Sales Closure report with ID ${id} not found.`,
      );
    }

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
      if (salesClosure.attendantId !== requestingUser.id) {
        throw new ForbiddenException(
          'You are not authorized to view this sales closure report.',
        );
      }
    }

    return salesClosure;
  }

  async updateStatus(
    id: number,
    updateSalesClosureDto: UpdateSalesClosureDto,
    requestingManagerId: number,
    requestingManagerStationId: number | null, // Updated to accept null
  ): Promise<SalesClosure> {
    const salesClosure = await this.salesClosuresRepository.findOne({
      where: { id },
    });

    if (!salesClosure) {
      throw new NotFoundException(
        `Sales Closure report with ID ${id} not found.`,
      );
    }

    // Skip station check for admins (when requestingManagerStationId is null)
    if (
      requestingManagerStationId !== null &&
      salesClosure.stationId !== requestingManagerStationId
    ) {
      throw new ForbiddenException(
        'You are not authorized to approve/reject reports for this station.',
      );
    }

    if (salesClosure.status !== SalesClosureStatus.PENDING) {
      throw new BadRequestException(
        `Sales closure report is already ${salesClosure.status}. Cannot update status.`,
      );
    }

    salesClosure.status = updateSalesClosureDto.status || salesClosure.status;
    salesClosure.approvalNotes =
      updateSalesClosureDto.approvalNotes || salesClosure.approvalNotes;
    salesClosure.managerApprovedById = requestingManagerId;
    salesClosure.approvedAt = new Date();

    return this.salesClosuresRepository.save(salesClosure);
  }

  async remove(id: number): Promise<void> {
    const result = await this.salesClosuresRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(
        `Sales Closure report with ID ${id} not found.`,
      );
    }
  }
}
