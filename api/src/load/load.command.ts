import { readFile } from 'node:fs/promises';
import { config } from '../config.js';
import dataSource from '../db/data-source.js';
import { CsvParseError } from './csv-parser.js';
import { formatSummary } from './format-summary.js';
import { LoadError } from './load.error.js';
import { runLoad } from './load-catalog.js';

// Connection failures arrive as an AggregateError with an empty message.
function describe(error: unknown): string {
  if (error instanceof AggregateError) {
    return error.errors.map((inner) => describe(inner)).join('; ');
  }
  const { message, code } = error as { message?: string; code?: string };
  return message || code || String(error);
}

// Entry point of `npm run load -w api`. Exit code 0 even when rows are
// rejected; 1 when the file cannot be read or understood, the database is
// unreachable, or a seed user must be created without its password.
async function main(): Promise<number> {
  let csvText: string;
  try {
    csvText = await readFile(config.productsCsvPath, 'utf8');
  } catch (error) {
    process.stderr.write(
      `Cannot read ${config.productsCsvPath}: ${(error as Error).message}\n`,
    );
    return 1;
  }

  try {
    await dataSource.initialize();
    const summary = await runLoad(dataSource, csvText, {
      admin: config.seedAdminPassword,
      manager: config.seedManagerPassword,
    });
    process.stdout.write(formatSummary(summary).join('\n') + '\n');
    return 0;
  } catch (error) {
    const reason =
      error instanceof CsvParseError || error instanceof LoadError
        ? error.message
        : `database error: ${describe(error)}`;
    process.stderr.write(`Load failed: ${reason}\n`);
    return 1;
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
  }
}

process.exitCode = await main();
