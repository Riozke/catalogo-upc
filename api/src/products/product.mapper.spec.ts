import type { Product } from '../catalog/product.entity.js';
import { toProductView } from './product.mapper.js';

const entity = {
  id: 42,
  sourceId: 2,
  upcCode: '778100434956',
  upcDescription: 'Milk 1L',
  subCategoryId: 7,
  subCategory: { code: 'LAC-LEC', category: { code: 'LAC' } },
  dateAdded: new Date('2026-01-19T13:52:50.000Z'),
  updatedDate: new Date('2026-01-31T14:36:50.000Z'),
  addedBy: 'mrivera',
  modifiedBy: null,
} as unknown as Product;

describe('toProductView', () => {
  it('maps the entity to the camelCase contract shape', () => {
    expect(toProductView(entity)).toEqual({
      id: 42,
      upcCode: '778100434956',
      upcDescription: 'Milk 1L',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
      dateAdded: '2026-01-19T13:52:50Z',
      updatedDate: '2026-01-31T14:36:50Z',
      addedBy: 'mrivera',
      modifiedBy: null,
    });
  });

  it('does not leak internal columns', () => {
    const view = toProductView(entity);

    expect(view).not.toHaveProperty('sourceId');
    expect(view).not.toHaveProperty('subCategoryId');
    expect(view).not.toHaveProperty('subCategory');
  });
});
