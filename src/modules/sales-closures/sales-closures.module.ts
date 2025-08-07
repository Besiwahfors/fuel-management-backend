import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SalesClosure } from './entities/sales-closure.entity';
import { SalesClosuresService } from './sales-closures.service';
import { SalesClosuresController } from './sales-closures.controller';
import { Attendant } from '../attendants/entities/attendant.entity'; // Needed for relationship
import { Station } from '../stations/entities/station.entity'; // Needed for relationship
import { User } from '../users/entities/user.entity'; // Needed for manager approval link

@Module({
  imports: [TypeOrmModule.forFeature([SalesClosure, Attendant, Station, User])],
  controllers: [SalesClosuresController],
  providers: [SalesClosuresService],
  exports: [SalesClosuresService], // Export if other modules need to interact with it
})
export class SalesClosuresModule {}
