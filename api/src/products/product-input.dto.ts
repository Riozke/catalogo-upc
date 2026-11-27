import { applyDecorators } from '@nestjs/common';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

// The editable fields of a product (the ProductInput of the HU-BE-02 contract).
// Audit fields and `token` are not declared: the global ValidationPipe uses
// `whitelist`, so anything the client sends for them is dropped (Q-1, Q-3).
// The description is trimmed by the service; here it only has to contain a
// visible character and fit in 255 characters.

const code = () => applyDecorators(IsString(), IsNotEmpty());
const upcCode = () =>
  applyDecorators(
    code(),
    Matches(/^\d{12}$/, { message: 'upcCode must be exactly 12 digits' }),
  );
const upcDescription = () =>
  applyDecorators(
    IsString(),
    Matches(/\S/, { message: 'upcDescription should not be empty' }),
    MaxLength(255),
  );

// POST and PUT: every field is required.
export class CreateProductDto {
  @upcCode()
  upcCode!: string;

  @upcDescription()
  upcDescription!: string;

  @code()
  categoryCode!: string;

  @code()
  subCategoryCode!: string;
}

// PATCH: any subset, each sent field validated like in POST.
export class PatchProductDto {
  @IsOptional()
  @upcCode()
  upcCode?: string;

  @IsOptional()
  @upcDescription()
  upcDescription?: string;

  @IsOptional()
  @code()
  categoryCode?: string;

  @IsOptional()
  @code()
  subCategoryCode?: string;
}
