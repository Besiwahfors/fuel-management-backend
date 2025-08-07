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
import { UserPermission } from '../../permissions/entities/user-permission.entity'; // Import UserPermission entity
import { SalesClosure } from '../../sales-closures/entities/sales-closure.entity'; // Import SalesClosure entity

export enum UserRole {
  ADMIN = 'admin',
  MANAGER = 'manager',
  ATTENDANT = 'attendant',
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

  @Column({ nullable: true }) // stationId can be null for ADMINs
  stationId: number | null;

  @ManyToOne(() => Station, { nullable: true, onDelete: 'SET NULL' }) // onDelete: 'SET NULL' so user isn't deleted if station is
  @JoinColumn({ name: 'stationId' }) // Explicitly define the foreign key column
  station: Station | null;

  @OneToMany(() => Transaction, (transaction) => transaction.user)
  transactions: Transaction[];

  @OneToMany(() => UserPermission, (userPermission) => userPermission.user)
  permissions: UserPermission[];

  @Column({ default: true })
  isActive: boolean;

  @Column({ nullable: true })
  fullName: string;

  @Column({ nullable: true })
  phoneNumber: string;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
    onUpdate: 'CURRENT_TIMESTAMP',
  })
  updatedAt: Date;

  @OneToMany(() => SalesClosure, (salesClosure) => salesClosure.attendant)
  salesClosuresAsAttendant: SalesClosure[];

  @OneToMany(
    () => SalesClosure,
    (salesClosure) => salesClosure.managerApprovedBy,
  )
  salesClosuresAsManager: SalesClosure[];
}
