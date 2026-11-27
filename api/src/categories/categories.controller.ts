import { Controller, Get, Inject, Param } from '@nestjs/common';
import {
  CategoriesService,
  type CategoryView,
  type SubCategoryView,
} from './categories.service.js';

// No @Roles: any logged-in user (admin or manager) may read (BR-AUTH-002).
@Controller('categories')
export class CategoriesController {
  constructor(
    @Inject(CategoriesService) private readonly service: CategoriesService,
  ) {}

  @Get()
  list(): Promise<CategoryView[]> {
    return this.service.list();
  }

  @Get(':categoryCode/subcategories')
  listSubCategories(
    @Param('categoryCode') categoryCode: string,
  ): Promise<SubCategoryView[]> {
    return this.service.listSubCategories(categoryCode);
  }
}
