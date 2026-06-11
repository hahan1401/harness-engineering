import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** A single recorded expense, linked to a category by id. */
@Entity()
export class Expense {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Money is stored as integer cents to avoid float rounding bugs (G2). */
  @Column({ type: 'int' })
  amountCents: number;

  @Column({ type: 'uuid' })
  categoryId: string;

  @Column({ type: 'varchar', nullable: true })
  note: string | null;

  /** Calendar day of the expense (YYYY-MM-DD); null when not supplied. */
  @Column({ type: 'date', nullable: true })
  date: string | null;
}
