import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { Expense } from './entities/expense.entity';

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(Expense)
    private readonly expenses: Repository<Expense>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
  ) {}

  async create(dto: CreateExpenseDto): Promise<Expense> {
    const category = await this.categories.findOne({
      where: { id: dto.categoryId },
    });
    if (!category) {
      throw new BadRequestException(
        `Category ${dto.categoryId} does not exist`,
      );
    }
    const expense = this.expenses.create({
      amountCents: dto.amountCents,
      categoryId: dto.categoryId,
      note: dto.note ?? null,
      date: dto.date ?? null,
    });
    return this.expenses.save(expense);
  }

  findAll(categoryId?: string): Promise<Expense[]> {
    return this.expenses.find({
      where: categoryId ? { categoryId } : {},
    });
  }

  async findOne(id: string): Promise<Expense> {
    const expense = await this.expenses.findOne({ where: { id } });
    if (!expense) {
      throw new NotFoundException(`Expense ${id} not found`);
    }
    return expense;
  }

  async remove(id: string): Promise<void> {
    const result = await this.expenses.delete(id);
    if (!result.affected) {
      throw new NotFoundException(`Expense ${id} not found`);
    }
  }
}
