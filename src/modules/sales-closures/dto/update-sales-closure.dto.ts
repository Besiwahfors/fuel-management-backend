import { IsEnum, IsOptional, IsString } from 'class-validator';
import { SalesClosureStatus } from '../entities/sales-closure.entity';

export class UpdateSalesClosureDto {
  @IsEnum(SalesClosureStatus)
  @IsOptional()
  status?: SalesClosureStatus;

  @IsString()
  @IsOptional()
  approvalNotes?: string;
}