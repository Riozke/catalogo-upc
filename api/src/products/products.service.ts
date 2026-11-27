import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../catalog/product.entity.js';
import { toProductView, type ProductView } from './product.mapper.js';

// The largest value of a PostgreSQL `integer` identity column.
const MAX_ID = 2_147_483_647;
const WITH_CATEGORY = { subCategory: { category: true } } as const;

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  // About 120 rows: the story asks for all of them, so there is no paging (Q-7).
  async list(): Promise<ProductView[]> {
    const rows = await this.products.find({
      relations: WITH_CATEGORY,
      order: { id: 'ASC' },
    });
    return rows.map(toProductView);
  }

  async get(id: number): Promise<ProductView> {
    const product =
      id > MAX_ID
        ? null
        : await this.products.findOne({
            where: { id },
            relations: WITH_CATEGORY,
          });
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    return toProductView(product);
  }
}
