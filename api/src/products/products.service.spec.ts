import { jest } from '@jest/globals';
import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Category } from '../catalog/category.entity.js';
import type { Product } from '../catalog/product.entity.js';
import type { SubCategory } from '../catalog/sub-category.entity.js';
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
