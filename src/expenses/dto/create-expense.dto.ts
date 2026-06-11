import {
  IsDateString,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateExpenseDto {
  /** Amount in integer cents; must be a positive whole number (G2). */
  @IsInt()
  @IsPositive()
  amountCents: number;

  @IsUUID()
  categoryId: string;

  @IsOptional()
  @IsString()
  note?: string;

  /** ISO date string (YYYY-MM-DD). Optional. */
  @IsOptional()
  @IsDateString()
  date?: string;
}
