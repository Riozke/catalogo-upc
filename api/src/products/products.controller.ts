import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.js';
import { Roles } from '../auth/roles.decorator.js';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { CreateProductDto, PatchProductDto } from './product-input.dto.js';
import type { ProductView } from './product.mapper.js';
import { ProductsService } from './products.service.js';

const EDITABLE = [
  'upcCode',
  'upcDescription',
  'categoryCode',
  'subCategoryCode',
] as const;

// The token is always `Authorization: Bearer`, for every method (Q-1). Reads
// carry no @Roles, so any logged-in user may read; every write is admin only
// and enforced here, not only in the UI (BR-AUTH-002).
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

  @Post()
  @Roles('admin')
  create(
    @Body() input: CreateProductDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<ProductView> {
    return this.service.create(input, usernameOf(request));
  }

  @Put(':id')
  @Roles('admin')
  replace(
    @Param('id', ParseIdPipe) id: number,
    @Body() input: CreateProductDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<ProductView> {
    return this.service.update(id, input, usernameOf(request));
  }

  @Patch(':id')
  @Roles('admin')
  patch(
    @Param('id', ParseIdPipe) id: number,
    @Body() input: PatchProductDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<ProductView> {
    // Unknown fields were already dropped by the whitelist, so an empty object
    // here means the client sent nothing it may edit.
    if (!EDITABLE.some((field) => input[field] !== undefined)) {
      throw new BadRequestException('at least one editable field is required');
    }
    return this.service.update(id, input, usernameOf(request));
  }

  // DELETE, never GET: a GET that deletes can be fired by prefetching or a
  // cross-site link (Q-2).
  @Delete(':id')
  @Roles('admin')
  @HttpCode(204)
  remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }
}

// JwtAuthGuard has already set the user; this only narrows the type.
function usernameOf(request: AuthenticatedRequest): string {
  if (!request.user) throw new UnauthorizedException();
  return request.user.username;
}
