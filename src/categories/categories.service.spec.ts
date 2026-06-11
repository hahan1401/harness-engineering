import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CategoriesService } from './categories.service';
import { Category } from './entities/category.entity';

describe('CategoriesService', () => {
  let service: CategoriesService;

  // A query builder whose getOne() result we control per test.
  const queryBuilder = {
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };

  // Plain object mock so each method is a standalone jest.fn() (avoids the
  // unbound-method lint rule that fires on real Repository method references).
  const mockRepo = {
    createQueryBuilder: jest.fn(() => queryBuilder),
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: getRepositoryToken(Category), useValue: mockRepo },
      ],
    }).compile();

    service = moduleRef.get(CategoriesService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('creates a category when the name is unique', async () => {
      queryBuilder.getOne.mockResolvedValue(null);
      const saved: Category = { id: 'uuid-1', name: 'Food' };
      mockRepo.create.mockReturnValue(saved);
      mockRepo.save.mockResolvedValue(saved);

      const result = await service.create({ name: 'Food' });

      expect(result).toEqual(saved);
      expect(mockRepo.create).toHaveBeenCalledWith({ name: 'Food' });
      expect(mockRepo.save).toHaveBeenCalledWith(saved);
    });

    it('trims surrounding whitespace from the name', async () => {
      queryBuilder.getOne.mockResolvedValue(null);
      mockRepo.create.mockReturnValue({ id: 'uuid-1', name: 'Food' });
      mockRepo.save.mockResolvedValue({ id: 'uuid-1', name: 'Food' });

      await service.create({ name: '  Food  ' });

      expect(mockRepo.create).toHaveBeenCalledWith({ name: 'Food' });
    });

    it('rejects a duplicate name (case-insensitive) with 400', async () => {
      queryBuilder.getOne.mockResolvedValue({ id: 'uuid-1', name: 'Food' });

      await expect(service.create({ name: 'food' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(mockRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('returns the category when found', async () => {
      const category: Category = { id: 'uuid-1', name: 'Food' };
      mockRepo.findOne.mockResolvedValue(category);

      await expect(service.findOne('uuid-1')).resolves.toEqual(category);
    });

    it('throws 404 when not found', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('deletes an existing category', async () => {
      mockRepo.delete.mockResolvedValue({ affected: 1, raw: [] });

      await expect(service.remove('uuid-1')).resolves.toBeUndefined();
    });

    it('throws 404 when nothing was deleted', async () => {
      mockRepo.delete.mockResolvedValue({ affected: 0, raw: [] });

      await expect(service.remove('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
