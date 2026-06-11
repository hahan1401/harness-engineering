import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Category } from '../categories/entities/category.entity';
import { ExpensesService } from './expenses.service';
import { Expense } from './entities/expense.entity';

describe('ExpensesService', () => {
  let service: ExpensesService;

  // Plain object mocks so each method is a standalone jest.fn() (avoids the
  // unbound-method lint rule that fires on real Repository method references).
  const mockExpenses = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    delete: jest.fn(),
  };

  const mockCategories = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ExpensesService,
        { provide: getRepositoryToken(Expense), useValue: mockExpenses },
        { provide: getRepositoryToken(Category), useValue: mockCategories },
      ],
    }).compile();

    service = moduleRef.get(ExpensesService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('creates an expense when the category exists', async () => {
      mockCategories.findOne.mockResolvedValue({ id: 'cat-1', name: 'Food' });
      const saved: Expense = {
        id: 'exp-1',
        amountCents: 1299,
        categoryId: 'cat-1',
        note: 'lunch',
        date: '2026-06-12',
      };
      mockExpenses.create.mockReturnValue(saved);
      mockExpenses.save.mockResolvedValue(saved);

      const result = await service.create({
        amountCents: 1299,
        categoryId: 'cat-1',
        note: 'lunch',
        date: '2026-06-12',
      });

      expect(result).toEqual(saved);
      expect(mockExpenses.create).toHaveBeenCalledWith({
        amountCents: 1299,
        categoryId: 'cat-1',
        note: 'lunch',
        date: '2026-06-12',
      });
      expect(mockExpenses.save).toHaveBeenCalledWith(saved);
    });

    it('defaults optional note and date to null', async () => {
      mockCategories.findOne.mockResolvedValue({ id: 'cat-1', name: 'Food' });
      mockExpenses.create.mockReturnValue({});
      mockExpenses.save.mockResolvedValue({});

      await service.create({ amountCents: 500, categoryId: 'cat-1' });

      expect(mockExpenses.create).toHaveBeenCalledWith({
        amountCents: 500,
        categoryId: 'cat-1',
        note: null,
        date: null,
      });
    });

    it('rejects an unknown categoryId with 400', async () => {
      mockCategories.findOne.mockResolvedValue(null);

      await expect(
        service.create({ amountCents: 500, categoryId: 'missing' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockExpenses.save).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('lists all expenses when no filter is given', async () => {
      const rows: Expense[] = [
        {
          id: 'exp-1',
          amountCents: 100,
          categoryId: 'cat-1',
          note: null,
          date: null,
        },
      ];
      mockExpenses.find.mockResolvedValue(rows);

      await expect(service.findAll()).resolves.toEqual(rows);
      expect(mockExpenses.find).toHaveBeenCalledWith({ where: {} });
    });

    it('filters by categoryId when given', async () => {
      mockExpenses.find.mockResolvedValue([]);

      await service.findAll('cat-1');

      expect(mockExpenses.find).toHaveBeenCalledWith({
        where: { categoryId: 'cat-1' },
      });
    });
  });

  describe('findOne', () => {
    it('returns the expense when found', async () => {
      const expense: Expense = {
        id: 'exp-1',
        amountCents: 100,
        categoryId: 'cat-1',
        note: null,
        date: null,
      };
      mockExpenses.findOne.mockResolvedValue(expense);

      await expect(service.findOne('exp-1')).resolves.toEqual(expense);
    });

    it('throws 404 when not found', async () => {
      mockExpenses.findOne.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('deletes an existing expense', async () => {
      mockExpenses.delete.mockResolvedValue({ affected: 1, raw: [] });

      await expect(service.remove('exp-1')).resolves.toBeUndefined();
    });

    it('throws 404 when nothing was deleted', async () => {
      mockExpenses.delete.mockResolvedValue({ affected: 0, raw: [] });

      await expect(service.remove('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
