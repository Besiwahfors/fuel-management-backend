import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn, // Import UpdateDateColumn
} from 'typeorm';
import { Attendant } from '../../attendants/entities/attendant.entity';
import { Station } from '../../stations/entities/station.entity';
import { User } from '../../users/entities/user.entity'; // For manager who approves

export enum SalesClosureStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

@Entity()
export class SalesClosure {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'date' }) // Date for which the sales are being closed
  date: string; // YYYY-MM-DD

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  totalCashSales: number;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  totalMomoSales: number; // Mobile Money

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  totalCardSales: number; // Card payments

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  totalOtherSales: number; // For any other payment methods

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  totalFuelQuantitySold: number; // Total liters sold

  @Column({ nullable: true })
  notes: string; // Attendant's notes on the day's sales

  @Column({
    type: 'enum',
    enum: SalesClosureStatus,
    default: SalesClosureStatus.PENDING,
  })
  status: SalesClosureStatus;

  // Relationships
  @ManyToOne(() => Attendant, (attendant) => attendant.salesClosures)
  @JoinColumn({ name: 'attendantId' })
  attendant: Attendant;

  @Column()
  attendantId: number;

  @ManyToOne(() => Station, (station) => station.salesClosures)
  @JoinColumn({ name: 'stationId' })
  station: Station;

  @Column()
  stationId: number;

  @ManyToOne(() => User, { nullable: true }) // Manager who approved/rejected
  @JoinColumn({ name: 'managerApprovedById' })
  managerApprovedBy: User | null;

  @Column({ nullable: true })
  managerApprovedById: number | null;

  @Column({ nullable: true })
  approvalNotes: string; // Manager's notes on approval/rejection

  @CreateDateColumn()
  submittedAt: Date; // When attendant submitted the report

  @UpdateDateColumn() // Added for an 'updatedAt' timestamp on the entity
  updatedAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  approvedAt: Date | null; // When manager approved/rejected
}
