import { IsDateString, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateSalesClosureDto {
  @IsDateString()
  date: string; // YYYY-MM-DD format

  @IsNumber()
  @Min(0)
  totalCashSales: number;

  @IsNumber()
  @Min(0)
  totalMomoSales: number; // Mobile Money

  @IsNumber()
  @Min(0)
  totalCardSales: number; // Card payments

  @IsNumber()
  @IsOptional()
  @Min(0)
  totalOtherSales: number = 0; // For any other payment methods, defaults to 0

  @IsNumber()
  @Min(0)
  totalFuelQuantitySold: number; // Total liters sold

  @IsString()
  @IsOptional()
  notes?: string; // Attendant's notes on the day's sales
}