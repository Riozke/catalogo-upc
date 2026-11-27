import { buildTypeOrmOptions } from './typeorm.options.js';
import { config } from '../config.js';

describe('buildTypeOrmOptions', () => {
  const options = buildTypeOrmOptions();

  it('targets PostgreSQL through DATABASE_URL', () => {
    expect(options.type).toBe('postgres');
    expect((options as { url?: string }).url).toBe(config.databaseUrl);
  });

  it('never synchronizes the schema (migrations only)', () => {
    expect(options.synchronize).toBe(false);
  });

  it('looks for migrations and entities next to the source files', () => {
    expect(String((options.migrations as string[])[0])).toMatch(
      /db[\\/]migrations[\\/]\*\.(ts|js)$/,
    );
    expect(String((options.entities as string[])[0])).toMatch(
      /\*\.entity\.(ts|js)$/,
    );
  });
});
