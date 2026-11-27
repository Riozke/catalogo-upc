import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { DatabaseModule } from './db/database.module.js';
import { ProductsModule } from './products/products.module.js';

@Module({
  imports: [DatabaseModule, AuthModule, CategoriesModule, ProductsModule],
  controllers: [AppController],
  providers: [
    AppService,
    // Validates every DTO at the boundary and answers 400 with the field.
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true }) },
  ],
})
export class AppModule {}
