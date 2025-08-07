import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Station } from '../../stations/entities/station.entity';
import { Attendant } from '../../attendants/entities/attendant.entity';

export enum PaymentMethod {
  CASH = 'CASH',
  MOMO = 'MOMO',
  COUPON = 'COUPON',
}

export enum FuelType {
  PETROL = 'PETROL',
  DIESEL = 'DIESEL',
  PREMIUM = 'PREMIUM',
  ELECTRIC = 'ELECTRIC',
}

export enum TransactionStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

@Entity()
export class Transaction {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  // The property name is 'quantity' to match the database column.
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  quantity: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  pricePerLiter: number;

  @Column({ type: 'enum', enum: PaymentMethod })
  paymentMethod: PaymentMethod;

  @Column({ type: 'varchar', length: 255, nullable: true })
  couponCode: string;

  @Column({
    type: 'enum',
    enum: FuelType,
    nullable: false,
  })
  fuelType: FuelType;

  // --- NEW COLUMNS FOR MOMO TRANSACTIONS ---
  @Column({ type: 'varchar', length: 20, nullable: true })
  customerNumber: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  mobileMoneyProvider: string;

  @Column({ type: 'varchar', length: 255, nullable: true, unique: true })
  korbaTransactionId: string;

  // Corrected: Using 'json' for MySQL
  @Column({ type: 'json', nullable: true })
  korbaRawResponse?: any;
  // -------------------------------------------

  @ManyToOne(() => User, (user) => user.transactions)
  @JoinColumn({ name: 'userId' })
  user: User;

  // This should not be nullable as it's a required field for a transaction
  @Column({ nullable: false })
  userId: number;

  @ManyToOne(() => Station, (station) => station.transactions, {
    nullable: false,
  })
  @JoinColumn({ name: 'stationId' })
  station: Station;

  // This should not be nullable as it's a required field for a transaction
  @Column({ nullable: false })
  stationId: number;

  @ManyToOne(() => Attendant, (attendant) => attendant.transactions, {
    nullable: false,
  })
  @JoinColumn({ name: 'attendantId' })
  attendant: Attendant;

  // This should not be nullable as it's a required field for a transaction
  @Column({ nullable: false })
  attendantId: number;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  transactionDate: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({
    type: 'enum',
    enum: TransactionStatus,
    default: TransactionStatus.COMPLETED,
  })
  status: TransactionStatus;

  @Column({ type: 'text', nullable: true })
  errorMessage?: string;
}
