import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

/** A per-category spending limit for one calendar month (YYYY-MM). */
@Entity()
// One budget per category per month; re-setting updates the limit (see service).
@Unique(['categoryId', 'month'])
export class Budget {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  categoryId: string;

  /** Calendar month the budget applies to, as YYYY-MM. */
  @Column({ type: 'varchar' })
  month: string;

  /** Spending limit in integer cents to avoid float rounding bugs (G2). */
  @Column({ type: 'int' })
  limitCents: number;
}
