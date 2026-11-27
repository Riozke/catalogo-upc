import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../catalog/category.entity.js';
import { SubCategory } from '../catalog/sub-category.entity.js';

export type CategoryView = { code: string; name: string | null };
export type SubCategoryView = CategoryView & { categoryCode: string };

// Read-only: Category and SubCategory CRUD is out of scope (HU-02 notes).
@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(SubCategory)
    private readonly subCategories: Repository<SubCategory>,
  ) {}

  async list(): Promise<CategoryView[]> {
    const rows = await this.categories.find({ order: { code: 'ASC' } });
    return rows.map(({ code, name }) => ({ code, name }));
  }

  async listSubCategories(categoryCode: string): Promise<SubCategoryView[]> {
    const category = await this.categories.findOne({
      where: { code: categoryCode },
    });
    if (!category) {
      throw new NotFoundException(`Category ${categoryCode} not found`);
    }
    const rows = await this.subCategories.find({
      where: { categoryId: category.id },
      order: { code: 'ASC' },
    });
    return rows.map(({ code, name }) => ({
      code,
      name,
      categoryCode: category.code,
    }));
  }
}
