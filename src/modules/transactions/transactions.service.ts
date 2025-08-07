// src/modules/transactions/transactions.service.ts

import {
  Injectable,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import {
  Transaction,
  TransactionStatus,
  PaymentMethod,
  FuelType,
} from './entities/transaction.entity';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { User } from '../users/entities/user.entity';
import { Station } from '../stations/entities/station.entity';
import { Attendant } from '../attendants/entities/attendant.entity';
import { DateRangeDto } from './dto/date-range.dto';
import { YefelposService } from '../korba/yefelpos.service';
import { DeepPartial } from 'typeorm';

@Injectable()
export class TransactionsService {
  private readonly logger = new Logger(TransactionsService.name);

  constructor(
    @InjectRepository(Transaction)
    private transactionsRepository: Repository<Transaction>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Station)
    private stationsRepository: Repository<Station>,
    @InjectRepository(Attendant)
    private attendantsRepository: Repository<Attendant>,
    private yefelposService: YefelposService,
  ) {}

  async create(
    createDto: CreateTransactionDto,
    userId: number,
  ): Promise<Transaction> {
    try {
      const [user, station, attendant] = await Promise.all([
        this.usersRepository.findOneBy({ id: userId }),
        this.stationsRepository.findOneBy({ id: createDto.stationId }),
        this.attendantsRepository.findOneBy({ id: createDto.attendantId }),
      ]);

      if (!user || !station || !attendant) {
        throw new NotFoundException(
          'One or more entities not found (User, Station, or Attendant).',
        );
      }

      const transactionPartial: DeepPartial<Transaction> = {
        ...createDto,
        user,
        station,
        attendant,
        status:
          createDto.paymentMethod === PaymentMethod.MOMO
            ? TransactionStatus.PENDING
            : TransactionStatus.COMPLETED,
        customerNumber: createDto.customerNumber || undefined,
        mobileMoneyProvider: createDto.mobileMoneyProvider || undefined,
        korbaTransactionId: undefined,
        korbaRawResponse: undefined,
      };

      let newTransaction =
        this.transactionsRepository.create(transactionPartial);

      if (createDto.paymentMethod === PaymentMethod.MOMO) {
        if (!createDto.customerNumber || !createDto.mobileMoneyProvider) {
          throw new BadRequestException(
            'Customer number and mobile money provider are required for MoMo payments.',
          );
        }

        newTransaction = await this.transactionsRepository.save(newTransaction);

        let networkCode: string;
        switch (createDto.mobileMoneyProvider.toUpperCase()) {
          case 'MTN':
            networkCode = 'mtn';
            break;
          case 'VODAFONE':
            networkCode = 'vdf';
            break;
          case 'AIRTELTIGO':
            networkCode = 'tgo';
            break;
          default:
            throw new BadRequestException('Unsupported mobile money provider.');
        }

        try {
          const yefelposResult = await this.yefelposService.initiatePayment(
            createDto.amount,
            createDto.customerNumber,
            networkCode,
            `INV-${newTransaction.id}`,
          );

          newTransaction.korbaTransactionId = yefelposResult.transactionId;
          newTransaction.korbaRawResponse = JSON.stringify(
            yefelposResult.rawResponse,
          );
          await this.transactionsRepository.save(newTransaction);

          return newTransaction;
        } catch (error) {
          newTransaction.status = TransactionStatus.FAILED;
          newTransaction.errorMessage = error.message;
          await this.transactionsRepository.save(newTransaction);
          this.logger.error(
            `Yefelpos initiation failed for transaction ${newTransaction.id}: ${newTransaction.errorMessage}`,
          );
          throw new InternalServerErrorException(newTransaction.errorMessage);
        }
      } else {
        return await this.transactionsRepository.save(newTransaction);
      }
    } catch (error: any) {
      this.logger.error(
        `Error during transaction creation: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  findAll(
    paymentMethod?: PaymentMethod,
    status?: TransactionStatus,
    startDate?: string,
    endDate?: string,
  ): Promise<Transaction[]> {
    const where: any = {};
    if (paymentMethod) {
      where.paymentMethod = paymentMethod;
    }
    if (status) {
      where.status = status;
    }

    if (startDate || endDate) {
      const start = startDate ? new Date(startDate) : undefined;
      const end = endDate ? new Date(endDate) : undefined;

      if (start) {
        start.setHours(0, 0, 0, 0);
      }
      if (end) {
        end.setHours(23, 59, 59, 999);
      }

      if (start && end) {
        where.createdAt = Between(start, end);
      } else if (start) {
        where.createdAt = MoreThanOrEqual(start);
      } else if (end) {
        where.createdAt = LessThanOrEqual(end);
      }
    }

    return this.transactionsRepository.find({
      where,
      relations: ['user', 'station', 'attendant'],
    });
  }

  findOne(id: number): Promise<Transaction | null> {
    return this.transactionsRepository.findOne({
      where: { id },
      relations: ['user', 'station', 'attendant'],
    });
  }

  async generateReport(dateRange: DateRangeDto) {
    const transactions = await this.getTransactionsInRange(dateRange);

    const allFuelTypes = Object.values(FuelType);

    const initialFuelState: Record<
      FuelType,
      { totalAmount: number; totalQuantity: number }
    > = allFuelTypes.reduce(
      (acc, type) => ({
        ...acc,
        [type]: { totalAmount: 0, totalQuantity: 0 },
      }),
      {} as Record<FuelType, { totalAmount: number; totalQuantity: number }>,
    );

    const breakdowns = transactions.reduce(
      ({ fuel, payment }, t) => ({
        fuel: {
          ...fuel,
          [t.fuelType]: {
            totalAmount:
              (fuel[t.fuelType]?.totalAmount || 0) + Number(t.amount),
            totalQuantity:
              (fuel[t.fuelType]?.totalQuantity || 0) + Number(t.liters),
          },
        },
        payment: {
          ...payment,
          [t.paymentMethod]: (payment[t.paymentMethod] || 0) + Number(t.amount),
        },
      }),
      { fuel: initialFuelState, payment: {} as Record<PaymentMethod, number> },
    );

    const recentTransactions = transactions
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 10);

    return {
      totalSales: transactions.reduce((sum, t) => sum + Number(t.amount), 0),
      fuelTypeBreakdown: Object.keys(breakdowns.fuel).map((fuelTypeKey) => {
        const fuelType = fuelTypeKey as FuelType;
        return {
          fuelType: fuelType,
          amount: breakdowns.fuel[fuelType].totalAmount,
          quantity: breakdowns.fuel[fuelType].totalQuantity,
        };
      }),
      paymentMethodBreakdown: Object.keys(breakdowns.payment).map(
        (methodKey) => {
          const method = methodKey as PaymentMethod;
          return {
            method: method,
            count: breakdowns.payment[method],
          };
        },
      ),
      transactionCount: transactions.length,
      recentTransactions: recentTransactions.map((t) => ({
        id: t.id.toString(),
        amount: Number(t.amount),
        date: t.createdAt.toISOString().split('T')[0],
        method: t.paymentMethod,
      })),
      ...dateRange,
    };
  }

  async getFuelTypeReport(dateRange: DateRangeDto) {
    const rawData = await this.transactionsRepository
      .createQueryBuilder('transaction')
      .select('transaction.fuelType', 'fuelType')
      .addSelect('SUM(transaction.amount)', 'totalAmount')
      .addSelect('SUM(transaction.quantity)', 'totalQuantity')
      .where('transaction.createdAt BETWEEN :start AND :end', {
        start: dateRange.startDate
          ? new Date(dateRange.startDate)
          : new Date(0),
        end: dateRange.endDate ? new Date(dateRange.endDate) : new Date(),
      })
      .groupBy('transaction.fuelType')
      .getRawMany();

    const allFuelTypes = Object.values(FuelType);

    return allFuelTypes.map((type) => {
      const found = rawData.find((d: any) => d.fuelType === type);
      return found
        ? {
            fuelType: type,
            totalAmount: Number(found.totalAmount),
            totalQuantity: Number(found.totalQuantity),
          }
        : {
            fuelType: type,
            totalAmount: 0,
            totalQuantity: 0,
          };
    });
  }

  private async getTransactionsInRange(
    dateRange: DateRangeDto,
  ): Promise<Transaction[]> {
    const where: any = {};

    if (dateRange.startDate || dateRange.endDate) {
      const startDate = dateRange.startDate
        ? new Date(dateRange.startDate)
        : undefined;
      const endDate = dateRange.endDate
        ? new Date(dateRange.endDate)
        : undefined;

      if (startDate) {
        startDate.setHours(0, 0, 0, 0);
      }
      if (endDate) {
        endDate.setHours(23, 59, 59, 999);
      }

      if (startDate && endDate) {
        where.createdAt = Between(startDate, endDate);
      } else if (startDate) {
        where.createdAt = MoreThanOrEqual(startDate);
      } else if (endDate) {
        where.createdAt = LessThanOrEqual(endDate);
      }
    }

    return this.transactionsRepository.find({
      where: where,
      order: {
        createdAt: 'DESC',
      },
    });
  }

  findByStation(
    stationId: number,
    status?: TransactionStatus,
  ): Promise<Transaction[]> {
    const where: any = { station: { id: stationId } };
    if (status) {
      where.status = status;
    }
    return this.transactionsRepository.find({
      where,
      relations: ['user', 'station', 'attendant'],
    });
  }

  async findByAttendant(
    attendantId: number,
    status?: TransactionStatus,
    startDate?: string,
    endDate?: string,
  ): Promise<Transaction[]> {
    const where: any = { attendant: { id: attendantId } };
    if (status) {
      where.status = status;
    }

    if (startDate || endDate) {
      const start = startDate ? new Date(startDate) : undefined;
      const end = endDate ? new Date(endDate) : undefined;

      if (start) {
        start.setHours(0, 0, 0, 0);
      }
      if (end) {
        end.setHours(23, 59, 59, 999);
      }

      if (start && end) {
        where.createdAt = Between(start, end);
      } else if (start) {
        where.createdAt = MoreThanOrEqual(start);
      } else if (end) {
        where.createdAt = LessThanOrEqual(end);
      }
    }

    return this.transactionsRepository.find({
      where,
      relations: ['user', 'station', 'attendant'],
      order: { createdAt: 'ASC' },
    });
  }
}
