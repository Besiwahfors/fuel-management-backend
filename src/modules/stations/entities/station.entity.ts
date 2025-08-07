import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Attendant } from '../../attendants/entities/attendant.entity';
import { Transaction } from '../../transactions/entities/transaction.entity';
import { SalesClosure } from '../../sales-closures/entities/sales-closure.entity'; // Import SalesClosure

export enum StationStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  MAINTENANCE = 'maintenance',
}

@Entity()
export class Station {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  name: string;

  @Column()
  location: string;

  @Column({
    type: 'enum',
    enum: StationStatus,
    default: StationStatus.ACTIVE,
  })
  status: StationStatus;

  @OneToMany(() => Attendant, (attendant) => attendant.station)
  attendants: Attendant[];

  @OneToMany(() => Transaction, (transaction) => transaction.station)
  transactions: Transaction[];

  // NEW: Add the OneToMany relationship for SalesClosure
  @OneToMany(() => SalesClosure, (salesClosure) => salesClosure.station)
  salesClosures: SalesClosure[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
