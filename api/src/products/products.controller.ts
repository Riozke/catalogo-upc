import { Controller, Get, Inject, Param } from '@nestjs/common';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import type { ProductView } from './product.mapper.js';
import { ProductsService } from './products.service.js';

// No @Roles on the reads: any logged-in user may read (BR-AUTH-002).
@Controller('products')
export class ProductsController {
  constructor(
    @Inject(ProductsService) private readonly service: ProductsService,
  ) {}

  @Get()
  list(): Promise<ProductView[]> {
    return this.service.list();
  }

  @Get(':id')
  get(@Param('id', ParseIdPipe) id: number): Promise<ProductView> {
    return this.service.get(id);
  }
}
