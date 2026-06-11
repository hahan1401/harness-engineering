import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** A spending category, e.g. "Food" or "Transport". */
@Entity()
export class Category {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;
}
