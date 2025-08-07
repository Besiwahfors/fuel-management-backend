// src/modules/transactions/transactions.service.ts
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Transaction,
  PaymentMethod,
  TransactionStatus,
} from './entities/transaction.entity';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { User } from '../users/entities/user.entity';
import { Station } from '../stations/entities/station.entity';
import { Attendant } from '../attendants/entities/attendant.entity';
import { DateRangeDto } from './dto/date-range.dto';
import { YefelposService } from '../korba/yefelpos.service';
import * as moment from 'moment-timezone';

@Injectable()
export class TransactionsService {
  constructor(
    @InjectRepository(Transaction)
    private transactionsRepository: Repository<Transaction>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Station)
    private stationsRepository: Repository<Station>,
    @InjectRepository(Attendant)
    private attendantsRepository: Repository<Attendant>,
    private readonly yefelposService: YefelposService,
  ) {}

  /**
   * Creates a new transaction.
   * Handles both cash and Mobile Money payments.
   * @param createTransactionDto The DTO for creating a transaction.
   * @param attendantId The ID of the authenticated attendant from the JWT token.
   * @returns The created transaction entity.
   */
  async create(
    createTransactionDto: CreateTransactionDto,
    attendantId: number,
  ): Promise<Transaction> {
    const { userId, stationId } = createTransactionDto;

    try {
      const [user, station, attendant] = await Promise.all([
        this.usersRepository.findOneBy({ id: userId }),
        this.stationsRepository.findOneBy({ id: stationId }),
        this.attendantsRepository.findOneBy({ id: attendantId }),
      ]);

      if (!user || !station || !attendant) {
        throw new NotFoundException(
          'One or more entities not found (User, Station, or Attendant).',
        );
      }

      // Explicitly map fields, using pricePerLiter from the DTO
      const newTransaction = this.transactionsRepository.create({
        amount: createTransactionDto.amount,
        quantity: createTransactionDto.quantity,
        pricePerLiter: createTransactionDto.pricePerLiter,
        paymentMethod: createTransactionDto.paymentMethod,
        couponCode: createTransactionDto.couponCode,
        fuelType: createTransactionDto.fuelType,
        customerNumber: createTransactionDto.customerNumber,
        mobileMoneyProvider: createTransactionDto.mobileMoneyProvider,
        user,
        station,
        attendant,
        userId,
        stationId,
        attendantId,
        status:
          createTransactionDto.paymentMethod === PaymentMethod.MOMO
            ? TransactionStatus.PENDING
            : TransactionStatus.COMPLETED,
        transactionDate: new Date(),
      });

      const savedTransaction =
        await this.transactionsRepository.save(newTransaction);

      if (savedTransaction.paymentMethod === PaymentMethod.MOMO) {
        const payload = {
          transaction_id: savedTransaction.id.toString(),
          customer_number: savedTransaction.customerNumber,
          amount: savedTransaction.amount,
          mobile_network: savedTransaction.mobileMoneyProvider,
          channel: 'app',
        };

        const momoResult =
          await this.yefelposService.initiateMomoPayment(payload);

        if (momoResult.status === 'success') {
          savedTransaction.status = TransactionStatus.PENDING;
          savedTransaction.korbaTransactionId = momoResult.korba_transaction_id;
          savedTransaction.korbaRawResponse = momoResult;
          await this.transactionsRepository.save(savedTransaction);
        } else {
          savedTransaction.status = TransactionStatus.FAILED;
          savedTransaction.errorMessage = momoResult.message;
          savedTransaction.korbaRawResponse = momoResult;
          await this.transactionsRepository.save(savedTransaction);
          throw new BadRequestException(
            'Mobile Money payment initiation failed: ' + momoResult.message,
          );
        }
      }

      return savedTransaction;
    } catch (error) {
      console.error('Error during transaction creation:', error.message);
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new BadRequestException(
        'Failed to create transaction due to an unknown error.',
      );
    }
  }

  /**
   * Finds all transactions, with optional filtering by payment method and status.
   * @param paymentMethod Optional payment method to filter by.
   * @param status Optional transaction status to filter by.
   * @returns An array of transactions.
   */
  async findAll(
    paymentMethod?: PaymentMethod,
    status?: TransactionStatus,
  ): Promise<Transaction[]> {
    const queryBuilder = this.transactionsRepository
      .createQueryBuilder('transaction')
      .leftJoinAndSelect('transaction.user', 'user')
      .leftJoinAndSelect('transaction.station', 'station')
      .leftJoinAndSelect('transaction.attendant', 'attendant');

    if (paymentMethod) {
      queryBuilder.andWhere('transaction.paymentMethod = :paymentMethod', {
        paymentMethod,
      });
    }

    if (status) {
      queryBuilder.andWhere('transaction.status = :status', { status });
    }

    return queryBuilder.getMany();
  }

  /**
   * Finds a single transaction by its ID.
   * @param id The ID of the transaction.
   * @returns The transaction entity or null if not found.
   */
  async findOne(id: number): Promise<Transaction | null> {
    const transaction = await this.transactionsRepository.findOne({
      where: { id },
      relations: ['user', 'station', 'attendant'],
    });

    if (!transaction) {
      throw new NotFoundException(`Transaction with ID ${id} not found`);
    }

    return transaction;
  }

  /**
   * Finds transactions by a specific attendant.
   * @param attendantId The ID of the attendant.
   * @param status Optional status to filter by.
   * @param startDate Optional start date for filtering.
   * @param endDate Optional end date for filtering.
   * @returns An array of transactions.
   */
  async findByAttendant(
    attendantId: number,
    status?: TransactionStatus,
    startDate?: string,
    endDate?: string,
  ): Promise<Transaction[]> {
    const queryBuilder = this.transactionsRepository
      .createQueryBuilder('transaction')
      .where('transaction.attendantId = :attendantId', { attendantId })
      .leftJoinAndSelect('transaction.user', 'user')
      .leftJoinAndSelect('transaction.station', 'station')
      .leftJoinAndSelect('transaction.attendant', 'attendant');

    if (status) {
      queryBuilder.andWhere('transaction.status = :status', { status });
    }

    if (startDate && endDate) {
      const start = moment
        .tz(startDate, 'YYYY-MM-DD', 'Africa/Accra')
        .startOf('day')
        .toDate();
      const end = moment
        .tz(endDate, 'YYYY-MM-DD', 'Africa/Accra')
        .endOf('day')
        .toDate();
      queryBuilder.andWhere('transaction.createdAt BETWEEN :start AND :end', {
        start,
        end,
      });
    }

    return queryBuilder.getMany();
  }

  /**
   * Finds transactions by a specific station.
   * @param stationId The ID of the station.
   * @param status Optional status to filter by.
   * @returns An array of transactions.
   */
  async findByStation(
    stationId: number,
    status?: TransactionStatus,
  ): Promise<Transaction[]> {
    const queryBuilder = this.transactionsRepository
      .createQueryBuilder('transaction')
      .where('transaction.stationId = :stationId', { stationId })
      .leftJoinAndSelect('transaction.user', 'user')
      .leftJoinAndSelect('transaction.station', 'station')
      .leftJoinAndSelect('transaction.attendant', 'attendant');

    if (status) {
      queryBuilder.andWhere('transaction.status = :status', { status });
    }

    return queryBuilder.getMany();
  }

  /**
   * Generates a comprehensive report for all transactions within a date range.
   * @param dateRange The date range for the report.
   * @returns A detailed report object.
   */
  async generateReport(dateRange: DateRangeDto): Promise<any> {
    const { startDate, endDate } = dateRange;
    const reportQueryBuilder = this.transactionsRepository
      .createQueryBuilder('transaction')
      .select('SUM(transaction.amount)', 'totalRevenue')
      .addSelect('SUM(transaction.quantity)', 'totalQuantitySold')
      .addSelect('AVG(transaction.pricePerLiter)', 'averagePricePerLiter')
      .addSelect('COUNT(transaction.id)', 'totalTransactions');

    if (startDate && endDate) {
      reportQueryBuilder.where(
        'transaction.createdAt BETWEEN :start AND :end',
        {
          start: new Date(startDate),
          end: new Date(endDate),
        },
      );
    }

    const reportData = await reportQueryBuilder.getRawOne();
    return reportData;
  }

  /**
   * Generates a report grouped by fuel type within a date range.
   * @param dateRange The date range for the report.
   * @returns An array of report data grouped by fuel type.
   */
  async getFuelTypeReport(dateRange: DateRangeDto): Promise<any[]> {
    const { startDate, endDate } = dateRange;
    const reportQueryBuilder = this.transactionsRepository
      .createQueryBuilder('transaction')
      .select('transaction.fuelType', 'fuelType')
      .addSelect('SUM(transaction.amount)', 'totalAmount')
      .addSelect('SUM(transaction.quantity)', 'totalQuantity')
      .addSelect('COUNT(transaction.id)', 'totalTransactions')
      .groupBy('transaction.fuelType')
      .orderBy('totalAmount', 'DESC');

    if (startDate && endDate) {
      reportQueryBuilder.where(
        'transaction.createdAt BETWEEN :start AND :end',
        {
          start: new Date(startDate),
          end: new Date(endDate),
        },
      );
    }

    return reportQueryBuilder.getRawMany();
  }
}
