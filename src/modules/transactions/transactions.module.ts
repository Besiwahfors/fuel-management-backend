// C:\Users\pribe\fuel-management-backend\src\modules\transactions\transactions.module.ts

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionsService } from './transactions.service';
import { TransactionsController } from './transactions.controller';
import { Transaction } from './entities/transaction.entity';
import { User } from '../users/entities/user.entity';
import { Station } from '../stations/entities/station.entity';
import { Attendant } from '../attendants/entities/attendant.entity';
import { YefelposModule } from '../korba/yefelpos.module'; // Changed import here

@Module({
  imports: [
    TypeOrmModule.forFeature([Transaction, User, Station, Attendant]),
    YefelposModule, // Changed module name here
  ],
  controllers: [TransactionsController],
  providers: [TransactionsService],
  exports: [TransactionsService],
})
export class TransactionsModule {}
