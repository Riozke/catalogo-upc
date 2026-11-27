import { DataSource } from 'typeorm';
import { buildTypeOrmOptions } from './typeorm.options.js';

// Entry point for the TypeORM CLI (migration:generate / run / revert / show).
// The CLI loads the compiled file: dist/db/data-source.js.
export default new DataSource(buildTypeOrmOptions());
