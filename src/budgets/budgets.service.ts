import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { Expense } from '../expenses/entities/expense.entity';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { Budget } from './entities/budget.entity';

/** A budget enriched with how much has been spent against it for the month. */
export interface BudgetStatus {
  id: string;
  categoryId: string;
  month: string;
  limitCents: number;
  spentCents: number;
  over: boolean;
}

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

@Injectable()
export class BudgetsService {
  constructor(
    @InjectRepository(Budget)
    private readonly budgets: Repository<Budget>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Expense)
    private readonly expenses: Repository<Expense>,
  ) {}

  /**
   * Set the budget for a {categoryId, month}. Idempotent: re-posting the same
   * category/month updates the limit instead of creating a duplicate.
   */
  async set(dto: CreateBudgetDto): Promise<Budget> {
    const category = await this.categories.findOne({
      where: { id: dto.categoryId },
    });
    if (!category) {
      throw new BadRequestException(
        `Category ${dto.categoryId} does not exist`,
      );
    }

    const existing = await this.budgets.findOne({
      where: { categoryId: dto.categoryId, month: dto.month },
    });
    if (existing) {
      existing.limitCents = dto.limitCents;
      return this.budgets.save(existing);
    }

    const budget = this.budgets.create({
      categoryId: dto.categoryId,
      month: dto.month,
      limitCents: dto.limitCents,
    });
    return this.budgets.save(budget);
  }

  /** Budgets for a month, each with spent-vs-limit and an over-budget flag. */
  async findForMonth(month: string): Promise<BudgetStatus[]> {
    if (!MONTH_PATTERN.test(month)) {
      throw new BadRequestException('month must be in YYYY-MM format');
    }

    const budgets = await this.budgets.find({ where: { month } });
    if (budgets.length === 0) {
      return [];
    }

    // Sum spending per category for the month. Expense.date is a YYYY-MM-DD
    // string (or null); an expense counts toward the month its date falls in,
    // so a null-dated expense is excluded from every month.
    const expenses = await this.expenses.find();
    const spentByCategory = new Map<string, number>();
    for (const expense of expenses) {
      if (expense.date?.startsWith(month)) {
        spentByCategory.set(
          expense.categoryId,
          (spentByCategory.get(expense.categoryId) ?? 0) + expense.amountCents,
        );
      }
    }

    return budgets.map((budget) => {
      const spentCents = spentByCategory.get(budget.categoryId) ?? 0;
      return {
        id: budget.id,
        categoryId: budget.categoryId,
        month: budget.month,
        limitCents: budget.limitCents,
        spentCents,
        over: spentCents > budget.limitCents,
      };
    });
  }
}
