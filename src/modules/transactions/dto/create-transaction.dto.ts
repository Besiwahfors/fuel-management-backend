import {
  IsEnum,
  IsNumber,
  IsPositive,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import {
  PaymentMethod,
  FuelType,
  TransactionStatus,
} from '../entities/transaction.entity';

export class CreateTransactionDto {
  @IsNumber()
  @IsPositive()
  amount: number;

  @IsNumber()
  @IsPositive()
  liters: number;

  @IsNumber()
  @IsPositive()
  pricePerLiter: number;

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @IsEnum(FuelType)
  fuelType: FuelType;

  @IsNotEmpty()
  @IsNumber()
  stationId: number;

  @IsNotEmpty()
  @IsNumber()
  attendantId: number;

  // The userId is the link to the employer/manager
  @IsNotEmpty()
  @IsNumber()
  userId: number;

  @IsOptional()
  @IsEnum(TransactionStatus)
  status?: TransactionStatus;

  @IsOptional()
  @IsString()
  errorMessage?: string;

  @IsOptional()
  @IsString()
  couponCode?: string;

  @IsOptional()
  @IsString()
  @Length(10, 10, { message: 'Customer number must be 10 digits' })
  customerNumber?: string;

  @IsOptional()
  @IsString()
  @IsEnum(['MTN', 'VODAFONE', 'AIRTELTIGO'], {
    message: 'Mobile network must be MTN, VODAFONE, or AIRTELTIGO',
  })
  mobileMoneyProvider?: string;
}
