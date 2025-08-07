import {
  IsNotEmpty,
  IsNumber,
  IsString,
  IsOptional,
  IsDateString,
} from 'class-validator';

export class CreateSalesClosureDto {
  @IsDateString()
  @IsNotEmpty()
  date: string; // YYYY-MM-DD format

  @IsNumber()
  @IsOptional()
  totalCashSales?: number = 0;

  @IsNumber()
  @IsOptional()
  totalMomoSales?: number = 0;

  @IsNumber()
  @IsOptional()
  totalCardSales?: number = 0;

  @IsNumber()
  @IsOptional()
  totalOtherSales?: number = 0;

  @IsNumber()
  @IsNotEmpty()
  totalFuelQuantitySold: number; // Required field

  @IsString()
  @IsOptional()
  notes?: string;

  // Attendant ID and Station ID will typically come from the JWT payload
  // and not directly from the request body for security.
  // We'll leave them out of the DTO and inject them in the service/controller.
  // For simplicity, including for now if the attendant app explicitly sends it.
  // @IsNumber()
  // @IsNotEmpty()
  // attendantId: number;

  // @IsNumber()
  // @IsNotEmpty()
  // stationId: number;
}
