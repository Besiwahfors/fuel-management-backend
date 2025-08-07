import { PartialType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto';
import { IsEnum, IsOptional, IsString } from 'class-validator'; // Removed IsNumber as it's handled by PartialType
import { UserRole } from '../entities/user.entity';

export class UpdateUserDto extends PartialType(CreateUserDto) {
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  // stationId is inherited from CreateUserDto, which now allows null
  // If you need to specifically override it for `UpdateUserDto` to allow `null` when `CreateUserDto`
  // does not, you would re-declare it here:
  // @IsOptional()
  // @IsNumber()
  // stationId?: number | null;

  @IsOptional()
  @IsString()
  password?: string; // Allows updating password directly in this DTO
}
