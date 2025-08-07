import {
  Controller,
  Post,
  Body,
  Get,
  Query,
  Param,
  UseGuards,
  Req,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { DateRangeDto } from './dto/date-range.dto';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import {
  PaymentMethod,
  TransactionStatus,
} from './entities/transaction.entity';
import { FUEL_TYPES } from './fuel-types.constants';
import { JwtPayload } from '../../common/interfaces/jwt-payload.interface';
import { UserRole } from '../users/interfaces/user.interface';

@Controller('transactions')
@UseGuards(AuthGuard('jwt'))
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  async create(
    @Body() createTransactionDto: CreateTransactionDto,
    @Req() req: Request,
  ) {
    const authenticatedEntity = this.validateAuthenticatedAttendant(req);
    try {
      const transaction = await this.transactionsService.create(
        createTransactionDto,
        authenticatedEntity.id,
      );
      if (createTransactionDto.paymentMethod === PaymentMethod.MOMO) {
        return {
          message:
            'Mobile Money payment initiated. Please check customer phone for prompt.',
          transaction: {
            id: transaction.id,
            status: transaction.status,
            amount: transaction.amount,
          },
        };
      }
      return transaction;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  @Get('korba-callback')
  @HttpCode(HttpStatus.OK)
  async handleKorbaCallback(
    @Query('transaction_id') korbaTransactionId: string,
    @Query('status') status: string,
    @Query('message') message: string,
    @Query('amount') amount: string,
    @Query('hmac') hmac: string,
    @Req() req: Request,
  ) {
    console.log('Incoming Korba Callback Query Params:', req.query);

    try {
      await this.transactionsService.handleKorbaCallback(
        korbaTransactionId,
        status,
        message,
        amount,
        hmac,
        req.query as Record<string, any>,
      );
      return { success: true, message: 'Callback processed successfully' };
    } catch (error) {
      console.error(
        `Error processing Korba callback for ID ${korbaTransactionId}:`,
        error.message,
      );
      return {
        success: false,
        message: 'Error processing callback internally',
      };
    }
  }

  @Get('reports')
  generateReport(@Query() dateRange: DateRangeDto, @Req() req: Request) {
    this.validateAdminOrManager(req);
    return this.transactionsService.generateReport(dateRange);
  }

  @Get('reports/fuel-type')
  async getFuelTypeReport(
    @Query() dateRange: DateRangeDto,
    @Req() req: Request,
  ) {
    this.validateAdminOrManager(req);
    const rawData = await this.transactionsService.getFuelTypeReport(dateRange);
    return rawData.map((item) => ({
      fuelType: item.fuelType.charAt(0) + item.fuelType.slice(1).toLowerCase(),
      totalAmount: Number(item.totalAmount),
      totalQuantity: Number(item.totalQuantity),
    }));
  }

  @Get('stations/:stationId')
  getTransactionsByStation(
    @Param('stationId') stationId: string,
    @Req() req: Request,
    @Query('status') status?: TransactionStatus,
  ) {
    this.validateAdminOrManager(req);
    return this.transactionsService.findByStation(
      this.parseId(stationId, 'Station'),
      status,
    );
  }

  @Get('attendants/:attendantId')
  getTransactionsByAttendant(
    @Param('attendantId') attendantId: string,
    @Req() req: Request,
    @Query('status') status?: TransactionStatus,
    @Query('startDate') startDate?: string, // Added
    @Query('endDate') endDate?: string, // Added
  ) {
    const authenticatedEntity = this.validateAuthenticatedEntity(req);
    const requestedAttendantId = this.parseId(attendantId, 'Attendant');

    if (
      (authenticatedEntity.role as UserRole) !== UserRole.ADMIN &&
      (authenticatedEntity.role as UserRole) !== UserRole.MANAGER &&
      authenticatedEntity.id !== requestedAttendantId
    ) {
      throw new ForbiddenException(
        'Unauthorized to view other attendant transactions',
      );
    }
    return this.transactionsService.findByAttendant(
      requestedAttendantId,
      status,
      startDate, // Pass to service
      endDate, // Pass to service
    );
  }

  @Get('fuel-types')
  getFuelTypes() {
    return { types: FUEL_TYPES };
  }

  @Get()
  findAll(
    @Req() req: Request,
    @Query('paymentMethod') paymentMethod?: PaymentMethod,
    @Query('status') status?: TransactionStatus,
  ) {
    this.validateAdminOrManager(req);
    return this.transactionsService.findAll(paymentMethod, status);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: Request) {
    const authenticatedEntity = this.validateAuthenticatedEntity(req);
    const transactionId = this.parseId(id, 'Transaction');

    const transaction = await this.transactionsService.findOne(transactionId);
    if (!transaction) {
      throw new NotFoundException(
        `Transaction with ID ${transactionId} not found`,
      );
    }

    if (
      (authenticatedEntity.role as UserRole) !== UserRole.ADMIN &&
      (authenticatedEntity.role as UserRole) !== UserRole.MANAGER
    ) {
      if (
        (authenticatedEntity.role as UserRole) === UserRole.ATTENDANT &&
        transaction.attendant.id !== authenticatedEntity.id
      ) {
        throw new ForbiddenException('Unauthorized to view this transaction');
      } else {
        throw new ForbiddenException('Unauthorized access');
      }
    }
    return transaction;
  }

  private validateAdminOrManager(req: Request) {
    const entity = req.user as JwtPayload;
    if (
      !entity ||
      ((entity.role as UserRole) !== UserRole.ADMIN &&
        (entity.role as UserRole) !== UserRole.MANAGER)
    ) {
      throw new ForbiddenException('Unauthorized access');
    }
  }

  private validateAuthenticatedAttendant(req: Request): JwtPayload {
    const entity = req.user as JwtPayload;
    if (!entity || (entity.role as UserRole) !== UserRole.ATTENDANT) {
      throw new UnauthorizedException(
        'Only attendants are authorized to perform this action.',
      );
    }
    return entity;
  }

  private validateAuthenticatedEntity(req: Request): JwtPayload {
    const entity = req.user as JwtPayload;
    if (!entity || !entity.id || !entity.role) {
      throw new UnauthorizedException('Invalid authentication credentials.');
    }
    return entity;
  }

  private parseId(id: string, entity: string): number {
    const numId = parseInt(id, 10);
    if (isNaN(numId)) {
      throw new BadRequestException(`Invalid ${entity} ID`);
    }
    return numId;
  }
}
