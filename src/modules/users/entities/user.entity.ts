import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Transaction } from '../../transactions/entities/transaction.entity';
import { Station } from '../../stations/entities/station.entity'; // Import Station entity

export enum UserRole {
  ADMIN = 'admin',
  MANAGER = 'manager',
  ATTENDANT = 'attendant', // Re-added for consistency with interfaces
}

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  email: string;

  @Column()
  password: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.MANAGER })
  role: UserRole;

  // New: Link to Station for Managers
  @Column({ nullable: true }) // stationId can be null for ADMINs
  stationId: number | null;

  @ManyToOne(() => Station, { nullable: true, onDelete: 'SET NULL' }) // onDelete: 'SET NULL' so user isn't deleted if station is
  @JoinColumn({ name: 'stationId' }) // Explicitly define the foreign key column
  station: Station | null;

  @OneToMany(() => Transaction, (transaction) => transaction.user)
  transactions: Transaction[];

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;
}
