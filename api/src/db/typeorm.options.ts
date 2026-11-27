import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import { config } from '../config.js';

// Shared by the Nest app (DatabaseModule) and the TypeORM CLI (data-source.ts).
// Globs resolve next to this file, so they match .ts in src/ and .js in dist/.
const ext = import.meta.filename.endsWith('.ts') ? 'ts' : 'js';

export function buildTypeOrmOptions(): DataSourceOptions {
  return {
    type: 'postgres',
    url: config.databaseUrl,
    entities: [join(import.meta.dirname, '..', '**', `*.entity.${ext}`)],
    migrations: [join(import.meta.dirname, 'migrations', `*.${ext}`)],
    migrationsTableName: 'migrations',
    // The schema only changes through migrations.
    synchronize: false,
    logging: ['error', 'warn', 'migration'],
  };
}
