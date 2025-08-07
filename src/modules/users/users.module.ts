// src/modules/users/users.module.ts
import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { User } from './entities/user.entity';
import { Station } from '../stations/entities/station.entity'; // Import Station entity
import { StationsModule } from '../stations/stations.module'; // Import StationsModule

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Station]), // Ensure Station repository is available
    forwardRef(() => StationsModule), // Use forwardRef to avoid circular dependencies if StationsModule imports UsersModule
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService, TypeOrmModule.forFeature([User])], // Export UsersService if other modules need it
})
export class UsersModule {}
