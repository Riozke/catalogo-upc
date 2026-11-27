import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../catalog/category.entity.js';
import { Product } from '../catalog/product.entity.js';
import { SubCategory } from '../catalog/sub-category.entity.js';
import { isUniqueViolation } from '../common/pg-errors.js';
import type { CreateProductDto, PatchProductDto } from './product-input.dto.js';
import { toProductView, type ProductView } from './product.mapper.js';

// The largest value of a PostgreSQL `integer` identity column.
const MAX_ID = 2_147_483_647;
const WITH_CATEGORY = { subCategory: { category: true } } as const;
const UPC_CONSTRAINT = 'UQ_products_upc_code';

// What a write ends up storing, after merging a PATCH over the stored product.
type Target = {
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
};

// Dates are stored with sub-second precision but exposed without it, so the
// clock is cut to the second: the response then matches what is stored.
function now(): Date {
  const date = new Date();
  date.setMilliseconds(0);
  return date;
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(SubCategory)
    private readonly subCategories: Repository<SubCategory>,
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
    return toProductView(await this.load(id));
  }

  // The audit fields come from the server clock and the token, never from the
  // client (Q-3).
  async create(
    input: CreateProductDto,
    username: string,
  ): Promise<ProductView> {
    const target = this.normalize(input);
    const subCategory = await this.resolveSubCategory(target);
    const stamp = now();

    try {
      const saved = await this.products.save(
        this.products.create({
          upcCode: target.upcCode,
          upcDescription: target.upcDescription,
          subCategoryId: subCategory.id,
          dateAdded: stamp,
          updatedDate: stamp,
          addedBy: username,
          modifiedBy: username,
        }),
      );
      return this.get(saved.id);
    } catch (error) {
      throw this.translate(error, target.upcCode);
    }
  }

  // PUT sends every field; PATCH sends some. Both end here with the merged
  // state, so the Category/SubCategory pair is always checked as a whole.
  async update(
    id: number,
    input: CreateProductDto | PatchProductDto,
    username: string,
  ): Promise<ProductView> {
    const current = await this.load(id);
    const target = this.normalize({
      upcCode: input.upcCode ?? current.upcCode,
      upcDescription: input.upcDescription ?? current.upcDescription,
      categoryCode: input.categoryCode ?? current.subCategory.category.code,
      subCategoryCode: input.subCategoryCode ?? current.subCategory.code,
    });
    const subCategory = await this.resolveSubCategory(target);
    // The schema requires updated_date >= date_added, and a loaded product may
    // carry a date ahead of this clock.
    const updatedDate = new Date(
      Math.max(now().getTime(), current.dateAdded.getTime()),
    );

    try {
      const result = await this.products.update(id, {
        upcCode: target.upcCode,
        upcDescription: target.upcDescription,
        subCategoryId: subCategory.id,
        updatedDate,
        modifiedBy: username,
      });
      // Deleted by someone else between the read and the write.
      if (!result.affected) throw this.notFound(id);
      return this.get(id);
    } catch (error) {
      throw this.translate(error, target.upcCode);
    }
  }

  async remove(id: number): Promise<void> {
    const result =
      id > MAX_ID ? { affected: 0 } : await this.products.delete(id);
    if (!result.affected) throw this.notFound(id);
  }

  private async load(id: number): Promise<Product> {
    const product =
      id > MAX_ID
        ? null
        : await this.products.findOne({
            where: { id },
            relations: WITH_CATEGORY,
          });
    if (!product) throw this.notFound(id);
    return product;
  }

  private normalize(input: Target): Target {
    return { ...input, upcDescription: input.upcDescription.trim() };
  }

  // BR-CAT-003: both codes must exist and the SubCategory must belong to the
  // Category. A product stores only the SubCategory.
  private async resolveSubCategory(target: Target): Promise<SubCategory> {
    const category = await this.categories.findOne({
      where: { code: target.categoryCode },
    });
    if (!category) {
      throw new BadRequestException(
        `categoryCode ${target.categoryCode} does not exist`,
      );
    }
    const subCategory = await this.subCategories.findOne({
      where: { code: target.subCategoryCode },
    });
    if (!subCategory) {
      throw new BadRequestException(
        `subCategoryCode ${target.subCategoryCode} does not exist`,
      );
    }
    if (subCategory.categoryId !== category.id) {
      throw new BadRequestException(
        `subCategoryCode ${target.subCategoryCode} does not belong to category ${target.categoryCode}`,
      );
    }
    return subCategory;
  }

  private translate(error: unknown, upcCode: string): unknown {
    if (isUniqueViolation(error, UPC_CONSTRAINT)) {
      return new ConflictException(`UPC code ${upcCode} already exists`);
    }
    return error;
  }

  private notFound(id: number): NotFoundException {
    return new NotFoundException(`Product ${id} not found`);
  }
}
