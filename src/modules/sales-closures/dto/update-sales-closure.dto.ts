import { PartialType } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { CreateSalesClosureDto } from './create-sales-closure.dto';
import { SalesClosureStatus } from '../entities/sales-closure.entity';

export class UpdateSalesClosureDto extends PartialType(CreateSalesClosureDto) {
  @IsOptional()
  @IsEnum(SalesClosureStatus)
  status?: SalesClosureStatus;

  @IsOptional()
  @IsString()
  approvalNotes?: string;
}
