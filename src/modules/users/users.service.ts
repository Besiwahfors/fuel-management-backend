import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindManyOptions } from 'typeorm'; // Import FindManyOptions for typing
import { User } from './entities/user.entity';
// Corrected import path from the 'dto' barrel file
import { CreateUserDto, UpdateUserDto, UpdatePasswordDto } from './dto';
import * as bcrypt from 'bcrypt';
import { UserRole } from './entities/user.entity';
import { Station } from '../stations/entities/station.entity'; // Import Station entity
import { RequestUser } from './interfaces/user.interface'; // Import RequestUser interface for typing

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Station) // Inject Station Repository to validate stationId
    private stationsRepository: Repository<Station>,
  ) {}

  async findAdmins(): Promise<User[]> {
    return this.usersRepository.find({ where: { role: UserRole.ADMIN } });
  }

  async create(createUserDto: CreateUserDto): Promise<User> {
    const { email, password, role, stationId } = createUserDto;

    // Validate stationId if role is MANAGER
    if (role === UserRole.MANAGER) {
      if (stationId === undefined || stationId === null) {
        throw new BadRequestException('Manager role requires a stationId.');
      }
      const station = await this.stationsRepository.findOneBy({
        id: stationId,
      });
      if (!station) {
        throw new BadRequestException(
          `Station with ID ${stationId} not found.`,
        );
      }
      // Optional: Logic to ensure no other manager is assigned to this station if you want 1-1 manager-station
      const existingManagerForStation = await this.usersRepository.findOne({
        where: { role: UserRole.MANAGER, stationId: stationId },
      });
      if (existingManagerForStation) {
        throw new BadRequestException(
          `Station with ID ${stationId} already has an assigned manager.`,
        );
      }
    } else if (
      role === UserRole.ADMIN &&
      stationId !== undefined &&
      stationId !== null
    ) {
      throw new BadRequestException('Admin role cannot be assigned a station.');
    }

    const hashedPassword = await bcrypt.hash(
      password,
      parseInt(process.env.BCRYPT_SALT_ROUNDS || '10'),
    );

    const user = this.usersRepository.create({
      email,
      password: hashedPassword,
      role,
      stationId: role === UserRole.MANAGER ? stationId : null, // Set stationId based on role
    });

    return this.usersRepository.save(user);
  }

  async findAll(requestingUser?: RequestUser): Promise<User[]> {
    const queryOptions: FindManyOptions<User> = { relations: ['station'] }; // Explicitly typed FindManyOptions

    if (requestingUser && requestingUser.role === UserRole.MANAGER) {
      // For a manager, we only return their own user object for the user list management,
      // as fetching attendants is a separate concern/endpoint.
      queryOptions.where = { id: requestingUser.id };
    }
    // If requestingUser is not provided (should be guarded by AuthGuard) or is Admin, no additional WHERE clause is added.
    return this.usersRepository.find(queryOptions);
  }

  async findOne(id: number, requestingUser?: RequestUser): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: ['station'], // Eager load station
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    // Authorization logic:
    if (requestingUser && requestingUser.role === UserRole.MANAGER) {
      // A manager can only view their own profile.
      if (user.id !== requestingUser.id) {
        throw new NotFoundException(
          `User with ID ${id} not found or unauthorized access`,
        );
      }
    }
    // Admin can view any user, no additional checks needed here

    return user;
  }

  findOneByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email },
      relations: ['station'], // Also eager load station for login purposes if needed
    });
  }

  async update(
    id: number,
    updateUserDto: UpdateUserDto,
    requestingUser?: RequestUser,
  ): Promise<User> {
    const user = await this.findOne(id, requestingUser); // Use findOne with optional requestingUser for initial auth check

    // Authorization check for update:
    if (requestingUser) {
      if (requestingUser.role === UserRole.MANAGER) {
        // Manager can only update their own password (or email if allowed, but not role/station)
        if (user.id !== requestingUser.id) {
          throw new BadRequestException(
            'Managers can only update their own profiles.',
          );
        }
        // If manager is trying to change role or stationId, deny
        if (updateUserDto.role || updateUserDto.stationId !== undefined) {
          throw new BadRequestException(
            'Managers are not allowed to change roles or station assignments.',
          );
        }
      }
      // Admin can update any user, no additional checks needed here
    }

    // Validate stationId if role is changing TO MANAGER or if it's already MANAGER
    if (
      updateUserDto.role === UserRole.MANAGER ||
      (user.role === UserRole.MANAGER && updateUserDto.role === undefined)
    ) {
      if (
        updateUserDto.stationId !== undefined &&
        updateUserDto.stationId !== null
      ) {
        // If assigning a station
        const station = await this.stationsRepository.findOneBy({
          id: updateUserDto.stationId,
        });
        if (!station) {
          throw new BadRequestException(
            `Station with ID ${updateUserDto.stationId} not found.`,
          );
        }
        // Optional: Check if the target station already has a manager
        const existingManagerForStation = await this.usersRepository.findOne({
          where: { role: UserRole.MANAGER, stationId: updateUserDto.stationId },
        });
        if (
          existingManagerForStation &&
          existingManagerForStation.id !== user.id
        ) {
          throw new BadRequestException(
            `Station with ID ${updateUserDto.stationId} already has an assigned manager.`,
          );
        }
      } else if (
        updateUserDto.role === UserRole.MANAGER &&
        updateUserDto.stationId === undefined
      ) {
        // If role is set to MANAGER but stationId is not provided
        // This case only applies if you're updating an existing user to manager
        // and they previously had no station, or if you're attempting to set them to manager without assigning a station
        if (!user.stationId && updateUserDto.stationId === undefined) {
          throw new BadRequestException(
            'Manager role requires a stationId to be provided for assignment/update.',
          );
        }
      }
    } else if (
      updateUserDto.role === UserRole.ADMIN &&
      updateUserDto.stationId !== undefined &&
      updateUserDto.stationId !== null
    ) {
      throw new BadRequestException('Admin role cannot be assigned a station.');
    }

    const updateData: Partial<User> = { ...updateUserDto };

    if (updateUserDto.password) {
      updateData.password = await bcrypt.hash(
        updateUserDto.password,
        parseInt(process.env.BCRYPT_SALT_ROUNDS || '10'),
      );
    }

    // Explicitly handle stationId update based on role and provided value
    if (updateUserDto.role === UserRole.MANAGER) {
      updateData.stationId = updateUserDto.stationId; // Can be number or null
    } else if (updateUserDto.role === UserRole.ADMIN) {
      updateData.stationId = null; // Admins should not have a stationId
    } else if (updateUserDto.stationId !== undefined) {
      // If role is not being changed, but stationId is provided (e.g., existing manager's station updated)
      updateData.stationId = updateUserDto.stationId;
    }

    this.usersRepository.merge(user, updateData); // Merge data
    return this.usersRepository.save(user);
  }

  async remove(id: number, requestingUser?: RequestUser): Promise<void> {
    const userToRemove = await this.usersRepository.findOneBy({ id }); // Fetch the user to remove for checks
    if (!userToRemove) {
      throw new NotFoundException(`User with ID ${id} not found.`);
    }

    // Authorization check for remove:
    if (requestingUser) {
      if (requestingUser.role === UserRole.MANAGER) {
        throw new BadRequestException(
          'Managers are not allowed to remove users.',
        );
      }
      // Prevent admin from deleting themselves
      if (requestingUser.role === UserRole.ADMIN && requestingUser.id === id) {
        throw new BadRequestException('Admin cannot delete their own account.');
      }
    }

    const deleteResult = await this.usersRepository.delete(id);
    if (deleteResult.affected === 0) {
      // This part might be redundant if findOneBy already threw, but good for explicit safety
      throw new NotFoundException(
        `User with ID ${id} not found or could not be deleted.`,
      );
    }
  }

  // New method for password change (for all authenticated users)
  async changePassword(
    userId: number,
    updatePasswordDto: UpdatePasswordDto,
  ): Promise<void> {
    const user = await this.usersRepository.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    // Ensure bcrypt.compare arguments are correct types
    const isPasswordValid = await bcrypt.compare(
      updatePasswordDto.oldPassword,
      user.password,
    );
    if (!isPasswordValid) {
      throw new BadRequestException('Invalid old password.');
    }

    user.password = await bcrypt.hash(
      updatePasswordDto.newPassword,
      parseInt(process.env.BCRYPT_SALT_ROUNDS || '10'),
    );
    await this.usersRepository.save(user);
  }
}
