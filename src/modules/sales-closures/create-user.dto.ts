import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsString,
  IsOptional,
  IsNumber,
  ValidateIf,
} from 'class-validator';
import { UserRole } from '../users/entities/user.entity';

export class CreateUserDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  password: string;

  @IsEnum(UserRole)
  role: UserRole;

  @ValidateIf((o) => o.role === UserRole.MANAGER) // Only validate if role is manager
  @IsNumber({}, { message: 'Station ID must be a number for Manager role.' })
  @IsNotEmpty({ message: 'Station ID is required for Manager role.' })
  @IsOptional() // This makes it optional on the DTO itself, but validation enforces it for managers
  stationId?: number | null; // Can be a number, null, or undefined (if omitted)
}
