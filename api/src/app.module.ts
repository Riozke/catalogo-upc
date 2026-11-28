import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { UNEXPECTED_ERROR_FILTER } from './common/unexpected-error.filter.js';
import { DatabaseModule } from './db/database.module.js';
import { HealthModule } from './health/health.module.js';
import { ProductsModule } from './products/products.module.js';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    CategoriesModule,
    HealthModule,
    ProductsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Validates every DTO at the boundary and answers 400 with the field.
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true }) },
    // Unexpected errors answer a generic 500 with an errorId (HU-BE-02 Q-5).
    UNEXPECTED_ERROR_FILTER,
  ],
})
export class AppModule {}
