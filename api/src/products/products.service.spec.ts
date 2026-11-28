import { jest } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError, type Repository } from 'typeorm';
import type { Category } from '../catalog/category.entity.js';
import type { Product } from '../catalog/product.entity.js';
import type { SubCategory } from '../catalog/sub-category.entity.js';
import type { CreateProductDto, PatchProductDto } from './product-input.dto.js';
import { ProductsService } from './products.service.js';

function productRow(id: number): Product {
  return {
    id,
    upcCode: String(id).padStart(12, '0'),
    upcDescription: `Product ${id}`,
    subCategory: { code: 'LAC-LEC', category: { code: 'LAC' } },
    dateAdded: new Date('2026-01-19T13:52:50.000Z'),
    updatedDate: new Date('2026-01-19T13:52:50.000Z'),
    addedBy: null,
    modifiedBy: null,
  } as unknown as Product;
}

function build(rows: Product[]) {
  const find = jest.fn<() => Promise<Product[]>>().mockResolvedValue(rows);
  const findOne = jest
    .fn<() => Promise<Product | null>>()
    .mockResolvedValue(rows[0] ?? null);
  // Only the read paths are unit-tested here; the writes need a real database
  // and are covered by api/test/products-write.e2e-spec.ts.
  const service = new ProductsService(
    { find, findOne } as unknown as Repository<Product>,
    {} as Repository<Category>,
    {} as Repository<SubCategory>,
  );
  return { service, find, findOne };
}

describe('ProductsService', () => {
  describe('list', () => {
    // The ordering is part of the contract (AC1). It is asserted on the query
    // because the planner may return a small joined result in id order anyway.
    it('asks for every product ordered by id, with the category loaded', async () => {
      const { service, find } = build([productRow(1), productRow(2)]);

      const result = await service.list();

      expect(find).toHaveBeenCalledWith({
        relations: { subCategory: { category: true } },
        order: { id: 'ASC' },
      });
      expect(result.map((p) => p.id)).toEqual([1, 2]);
    });
  });

  describe('get', () => {
    it('returns the mapped product', async () => {
      const { service, findOne } = build([productRow(5)]);

      const result = await service.get(5);

      expect(findOne).toHaveBeenCalledWith({
        where: { id: 5 },
        relations: { subCategory: { category: true } },
      });
      expect(result).toMatchObject({ id: 5, categoryCode: 'LAC' });
    });

    it('throws NotFoundException naming the id when it is missing', async () => {
      const { service } = build([]);

      await expect(service.get(42)).rejects.toThrow(
        new NotFoundException('Product 42 not found'),
      );
    });

    it('does not query the database for an id beyond the integer range', async () => {
      const { service, findOne } = build([productRow(1)]);

      await expect(service.get(2_147_483_648)).rejects.toThrow(
        NotFoundException,
      );
      expect(findOne).not.toHaveBeenCalled();
    });
  });
});

// The write rules that need no database. The unique index and the parallel
// create race are proven against PostgreSQL in api/test/products-write.e2e-spec.ts.
describe('ProductsService writes', () => {
  const UPC = '077810043495';
  const NOW = new Date('2026-03-01T10:20:30.789Z');
  const NOW_WITHOUT_MS = new Date('2026-03-01T10:20:30.000Z');
  const DUPLICATE = new QueryFailedError('INSERT ...', [], {
    code: '23505',
    constraint: 'UQ_products_upc_code',
  } as unknown as Error);

  const categories: Record<string, Category> = {
    LAC: { id: 1, code: 'LAC' } as Category,
    BEB: { id: 2, code: 'BEB' } as Category,
  };
  const subCategories: Record<string, SubCategory> = {
    'LAC-LEC': { id: 10, code: 'LAC-LEC', categoryId: 1 } as SubCategory,
    'BEB-JUG': { id: 20, code: 'BEB-JUG', categoryId: 2 } as SubCategory,
  };

  const input: CreateProductDto = {
    upcCode: UPC,
    upcDescription: 'Whole milk 1 L',
    categoryCode: 'LAC',
    subCategoryCode: 'LAC-LEC',
  };

  function buildWrites(stored: Product = productRow(7)) {
    const create = jest.fn((row: object) => row);
    const save = jest.fn(async (row: object) => ({ ...row, id: 7 }));
    const update = jest.fn(async (_id: number, _row: object) => ({
      affected: 1,
    }));
    const findOne = jest.fn(async () => stored);
    const findCategory = jest.fn(
      async ({ where }: { where: { code: string } }) =>
        categories[where.code] ?? null,
    );
    const findSubCategory = jest.fn(
      async ({ where }: { where: { code: string } }) =>
        subCategories[where.code] ?? null,
    );
    const service = new ProductsService(
      { create, save, update, findOne } as unknown as Repository<Product>,
      { findOne: findCategory } as unknown as Repository<Category>,
      { findOne: findSubCategory } as unknown as Repository<SubCategory>,
    );
    return { service, create, save, update, findSubCategory };
  }

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  describe('UPC uniqueness (BR-CAT-002)', () => {
    it('answers 409 naming the UPC when create hits the unique index', async () => {
      const { service, save } = buildWrites();
      save.mockRejectedValueOnce(DUPLICATE);

      await expect(service.create(input, 'admin@prueba.local')).rejects.toThrow(
        new ConflictException(`UPC code ${UPC} already exists`),
      );
    });

    it('answers 409 naming the UPC when update hits the unique index', async () => {
      const { service, update } = buildWrites();
      update.mockRejectedValueOnce(DUPLICATE);

      await expect(
        service.update(7, { upcCode: UPC }, 'admin@prueba.local'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rethrows a unique violation on another constraint untouched', async () => {
      const { service, save } = buildWrites();
      const other = new QueryFailedError('INSERT ...', [], {
        code: '23505',
        constraint: 'UQ_other',
      } as unknown as Error);
      save.mockRejectedValueOnce(other);

      await expect(service.create(input, 'admin@prueba.local')).rejects.toBe(
        other,
      );
    });

    it('rethrows any other error instead of turning it into a 409', async () => {
      const { service, save } = buildWrites();
      const boom = new Error('connection lost');
      save.mockRejectedValueOnce(boom);

      await expect(service.create(input, 'admin@prueba.local')).rejects.toBe(
        boom,
      );
    });
  });

  describe('SubCategory belongs to the Category (BR-CAT-003)', () => {
    it.each([
      [
        'an unknown category',
        { categoryCode: 'ZZZ' },
        'categoryCode ZZZ does not exist',
      ],
      [
        'an unknown SubCategory',
        { subCategoryCode: 'ZZZ-ZZZ' },
        'subCategoryCode ZZZ-ZZZ does not exist',
      ],
      [
        'a SubCategory of another Category',
        { subCategoryCode: 'BEB-JUG' },
        'subCategoryCode BEB-JUG does not belong to category LAC',
      ],
    ])(
      'create refuses %s with a 400 and saves nothing',
      async (_name, change, message) => {
        const { service, save } = buildWrites();

        await expect(
          service.create({ ...input, ...change }, 'admin@prueba.local'),
        ).rejects.toThrow(new BadRequestException(message));
        expect(save).not.toHaveBeenCalled();
      },
    );

    it('update refuses a SubCategory of another Category and writes nothing', async () => {
      const { service, update } = buildWrites();

      await expect(
        service.update(7, { subCategoryCode: 'BEB-JUG' }, 'admin@prueba.local'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(update).not.toHaveBeenCalled();
    });

    it('checks a PATCH against the merged state: a new category with the stored SubCategory fails', async () => {
      const { service, update } = buildWrites();
      const patch: PatchProductDto = { categoryCode: 'BEB' };

      await expect(
        service.update(7, patch, 'admin@prueba.local'),
      ).rejects.toThrow(
        new BadRequestException(
          'subCategoryCode LAC-LEC does not belong to category BEB',
        ),
      );
      expect(update).not.toHaveBeenCalled();
    });

    it('fills the codes a PATCH leaves out from the stored product', async () => {
      const { service, findSubCategory } = buildWrites();

      await service.update(7, { upcDescription: 'New' }, 'admin@prueba.local');

      expect(findSubCategory).toHaveBeenCalledWith({
        where: { code: 'LAC-LEC' },
      });
    });
  });

  describe('server-set audit fields (BR-AUDIT-001)', () => {
    it('create stamps the server clock and the token username, ignoring the client', async () => {
      const { service, create } = buildWrites();
      const forged = {
        ...input,
        dateAdded: '1999-01-01T00:00:00Z',
        updatedDate: '1999-01-01T00:00:00Z',
        addedBy: 'someone.else',
        modifiedBy: 'someone.else',
      } as CreateProductDto;

      await service.create(forged, 'admin@prueba.local');

      expect(create).toHaveBeenCalledWith({
        upcCode: UPC,
        upcDescription: 'Whole milk 1 L',
        subCategoryId: 10,
        dateAdded: NOW_WITHOUT_MS,
        updatedDate: NOW_WITHOUT_MS,
        addedBy: 'admin@prueba.local',
        modifiedBy: 'admin@prueba.local',
      });
    });

    it('update changes only updatedDate and modifiedBy, never dateAdded or addedBy', async () => {
      const { service, update } = buildWrites();

      await service.update(7, { upcDescription: 'New' }, 'admin@prueba.local');

      expect(update).toHaveBeenCalledWith(7, {
        upcCode: '000000000007',
        upcDescription: 'New',
        subCategoryId: 10,
        updatedDate: NOW_WITHOUT_MS,
        modifiedBy: 'admin@prueba.local',
      });
    });

    it('update never sets updatedDate before dateAdded', async () => {
      const ahead = productRow(7);
      ahead.dateAdded = new Date('2030-01-01T00:00:00.000Z');
      const { service, update } = buildWrites(ahead);

      await service.update(7, { upcDescription: 'New' }, 'admin@prueba.local');

      expect(update).toHaveBeenCalledWith(
        7,
        expect.objectContaining({ updatedDate: ahead.dateAdded }),
      );
    });
  });

  describe('required text is stored trimmed (BR-CAT-001)', () => {
    it('create trims the description', async () => {
      const { service, create } = buildWrites();

      await service.create(
        { ...input, upcDescription: '  Whole milk 1 L \t' },
        'admin@prueba.local',
      );

      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ upcDescription: 'Whole milk 1 L' }),
      );
    });

    it('update trims the description', async () => {
      const { service, update } = buildWrites();

      await service.update(
        7,
        { upcDescription: '  New name  ' },
        'admin@prueba.local',
      );

      expect(update).toHaveBeenCalledWith(
        7,
        expect.objectContaining({ upcDescription: 'New name' }),
      );
    });
  });

  it('update answers 404 when the product disappears between the read and the write', async () => {
    const { service, update } = buildWrites();
    update.mockResolvedValueOnce({ affected: 0 });

    await expect(
      service.update(7, { upcDescription: 'New' }, 'admin@prueba.local'),
    ).rejects.toThrow(new NotFoundException('Product 7 not found'));
  });
});
