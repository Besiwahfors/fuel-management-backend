import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionsService } from './transactions.service';
import { TransactionsController } from './transactions.controller';
import { Transaction } from './entities/transaction.entity';
import { User } from '../users/entities/user.entity';
import { Station } from '../stations/entities/station.entity';
import { Attendant } from '../attendants/entities/attendant.entity';
import { KorbaModule } from '../korba/korba.module'; // Import KorbaModule

@Module({
  imports: [
    TypeOrmModule.forFeature([Transaction, User, Station, Attendant]),
    KorbaModule, // Import KorbaModule here
  ],
  controllers: [TransactionsController],
  providers: [TransactionsService],
  exports: [TransactionsService], // Export if other modules need to use it
})
export class TransactionsModule {}
