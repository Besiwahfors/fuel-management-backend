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
  CASH = 'cash',
  MOMO = 'momo',
  COUPON = 'coupon',
}

export enum FuelType {
  PETROL = 'petrol',
  DIESEL = 'diesel',
  PREMIUM = 'premium',
  ELECTRIC = 'electric',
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

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'quantity' })
  liters: number;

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
  korbaTransactionId: string; // This will store YOUR internal transaction ID (the 'id' column)
  // sent to Korba as `transaction_id` in the collect API.

  @Column({ type: 'json', nullable: true }) // Corrected: Changed 'jsonb' to 'json' for MySQL
  korbaRawResponse?: any;
  // -------------------------------------------

  @ManyToOne(() => User, (user) => user.transactions)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ nullable: true })
  userId: number;

  @ManyToOne(() => Station, (station) => station.transactions, {
    nullable: true,
  })
  @JoinColumn({ name: 'stationId' })
  station: Station;

  @Column({ nullable: true })
  stationId: number;

  @ManyToOne(() => Attendant, (attendant) => attendant.transactions, {
    nullable: true,
  })
  @JoinColumn({ name: 'attendantId' })
  attendant: Attendant;

  @Column({ nullable: true })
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
