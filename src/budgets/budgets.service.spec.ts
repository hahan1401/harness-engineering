import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Category } from '../categories/entities/category.entity';
import { Expense } from '../expenses/entities/expense.entity';
import { BudgetsService } from './budgets.service';
import { Budget } from './entities/budget.entity';

describe('BudgetsService', () => {
  let service: BudgetsService;

  // Plain object mocks so each method is a standalone jest.fn() (avoids the
  // unbound-method lint rule that fires on real Repository method references).
  const mockBudgets = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
  };

  const mockCategories = {
    findOne: jest.fn(),
  };

  const mockExpenses = {
    find: jest.fn(),
  };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        BudgetsService,
        { provide: getRepositoryToken(Budget), useValue: mockBudgets },
        { provide: getRepositoryToken(Category), useValue: mockCategories },
        { provide: getRepositoryToken(Expense), useValue: mockExpenses },
      ],
    }).compile();

    service = moduleRef.get(BudgetsService);
    jest.clearAllMocks();
  });

  describe('set', () => {
    it('creates a budget when the category exists and none is set yet', async () => {
      mockCategories.findOne.mockResolvedValue({ id: 'cat-1', name: 'Food' });
      mockBudgets.findOne.mockResolvedValue(null);
      const saved: Budget = {
        id: 'bud-1',
        categoryId: 'cat-1',
        month: '2026-06',
        limitCents: 50000,
      };
      mockBudgets.create.mockReturnValue(saved);
      mockBudgets.save.mockResolvedValue(saved);

      const result = await service.set({
        categoryId: 'cat-1',
        month: '2026-06',
        limitCents: 50000,
      });

      expect(result).toEqual(saved);
      expect(mockBudgets.create).toHaveBeenCalledWith({
        categoryId: 'cat-1',
        month: '2026-06',
        limitCents: 50000,
      });
      expect(mockBudgets.save).toHaveBeenCalledWith(saved);
    });

    it('updates the limit when a budget already exists (idempotent set)', async () => {
      mockCategories.findOne.mockResolvedValue({ id: 'cat-1', name: 'Food' });
      const existing: Budget = {
        id: 'bud-1',
        categoryId: 'cat-1',
        month: '2026-06',
        limitCents: 50000,
      };
      mockBudgets.findOne.mockResolvedValue(existing);
      mockBudgets.save.mockImplementation((b: Budget) => Promise.resolve(b));

      const result = await service.set({
        categoryId: 'cat-1',
        month: '2026-06',
        limitCents: 75000,
      });

      expect(result.limitCents).toBe(75000);
      expect(result.id).toBe('bud-1');
      // Did NOT create a second row.
      expect(mockBudgets.create).not.toHaveBeenCalled();
      expect(mockBudgets.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'bud-1', limitCents: 75000 }),
      );
    });

    it('rejects an unknown categoryId with 400', async () => {
      mockCategories.findOne.mockResolvedValue(null);

      await expect(
        service.set({
          categoryId: 'missing',
          month: '2026-06',
          limitCents: 50000,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockBudgets.save).not.toHaveBeenCalled();
    });
  });

  describe('findForMonth', () => {
    it('rejects a malformed month with 400', async () => {
      await expect(service.findForMonth('2026-13')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(service.findForMonth('2026/06')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(mockBudgets.find).not.toHaveBeenCalled();
    });

    it('returns an empty list when no budgets are set for the month', async () => {
      mockBudgets.find.mockResolvedValue([]);

      await expect(service.findForMonth('2026-06')).resolves.toEqual([]);
      // No need to load expenses when there are no budgets.
      expect(mockExpenses.find).not.toHaveBeenCalled();
    });

    it('computes spent-vs-limit and the over flag per budget', async () => {
      mockBudgets.find.mockResolvedValue([
        { id: 'b1', categoryId: 'cat-1', month: '2026-06', limitCents: 5000 },
        { id: 'b2', categoryId: 'cat-2', month: '2026-06', limitCents: 10000 },
      ]);
      mockExpenses.find.mockResolvedValue([
        // cat-1 in June: 2000 + 4000 = 6000 -> over the 5000 limit
        { categoryId: 'cat-1', amountCents: 2000, date: '2026-06-01' },
        { categoryId: 'cat-1', amountCents: 4000, date: '2026-06-30' },
        // cat-2 in June: 3000 -> under the 10000 limit
        { categoryId: 'cat-2', amountCents: 3000, date: '2026-06-15' },
        // excluded: different month
        { categoryId: 'cat-1', amountCents: 99999, date: '2026-07-01' },
        // excluded: null date
        { categoryId: 'cat-2', amountCents: 99999, date: null },
        // excluded: category without a budget
        { categoryId: 'cat-3', amountCents: 1234, date: '2026-06-10' },
      ]);

      const result = await service.findForMonth('2026-06');

      expect(result).toEqual([
        {
          id: 'b1',
          categoryId: 'cat-1',
          month: '2026-06',
          limitCents: 5000,
          spentCents: 6000,
          over: true,
        },
        {
          id: 'b2',
          categoryId: 'cat-2',
          month: '2026-06',
          limitCents: 10000,
          spentCents: 3000,
          over: false,
        },
      ]);
    });

    it('is not over when spending exactly equals the limit (boundary)', async () => {
      mockBudgets.find.mockResolvedValue([
        { id: 'b1', categoryId: 'cat-1', month: '2026-06', limitCents: 5000 },
      ]);
      mockExpenses.find.mockResolvedValue([
        { categoryId: 'cat-1', amountCents: 5000, date: '2026-06-15' },
      ]);

      const result = await service.findForMonth('2026-06');

      expect(result[0].spentCents).toBe(5000);
      expect(result[0].over).toBe(false);
    });

    it('reports zero spent (not over) for a budget with no matching expenses', async () => {
      mockBudgets.find.mockResolvedValue([
        { id: 'b1', categoryId: 'cat-1', month: '2026-06', limitCents: 5000 },
      ]);
      mockExpenses.find.mockResolvedValue([]);

      const result = await service.findForMonth('2026-06');

      expect(result).toEqual([
        {
          id: 'b1',
          categoryId: 'cat-1',
          month: '2026-06',
          limitCents: 5000,
          spentCents: 0,
          over: false,
        },
      ]);
    });
  });
});
