import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
} from 'typeorm';
import { Station } from '../../stations/entities/station.entity';
import { Transaction } from '../../transactions/entities/transaction.entity';
import { SalesClosure } from '../../sales-closures/entities/sales-closure.entity'; // Import SalesClosure

@Entity()
export class Attendant {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  code: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  contactNumber?: string;

  @Column({ nullable: true })
  email?: string;

  // --- NEW: Add fields for refresh token ---
  @Column({ nullable: true })
  refreshToken: string;

  @Column({ type: 'timestamp', nullable: true })
  refreshTokenExpiresAt: Date;
  // --- END NEW ---

  @OneToMany(() => Transaction, (transaction) => transaction.attendant)
  transactions: Transaction[];

  // NEW: Add the OneToMany relationship for SalesClosure
  @OneToMany(() => SalesClosure, (salesClosure) => salesClosure.attendant)
  salesClosures: SalesClosure[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => Station, (station) => station.attendants, { nullable: true })
  @JoinColumn({ name: 'stationId' })
  station: Station | null;

  @Column({ nullable: true })
  stationId: number | null;
}
