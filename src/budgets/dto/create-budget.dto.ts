import { IsInt, IsPositive, IsUUID, Matches } from 'class-validator';

export class CreateBudgetDto {
  @IsUUID()
  categoryId: string;

  /** Calendar month the budget applies to, as YYYY-MM. */
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'month must be in YYYY-MM format',
  })
  month: string;

  /** Limit in integer cents; must be a positive whole number (G2). */
  @IsInt()
  @IsPositive()
  limitCents: number;
}
