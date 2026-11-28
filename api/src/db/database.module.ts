import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { buildTypeOrmOptions } from './typeorm.options.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...buildTypeOrmOptions(),
        // Nest registers entities through TypeOrmModule.forFeature().
        entities: [],
        autoLoadEntities: true,
        retryAttempts: 3,
        // Runtime pool only (not the shared options used by the CLI, the load
        // and the migrations): pg waits forever for a connection by default,
        // which would hang /health (HU-BE-E2 Q-3).
        extra: { connectionTimeoutMillis: 2000 },
      }),
    }),
  ],
})
export class DatabaseModule {}
