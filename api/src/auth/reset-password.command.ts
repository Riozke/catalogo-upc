import dataSource from '../db/data-source.js';
import {
  parseResetArgs,
  resetPassword,
  ResetPasswordError,
} from './reset-password.js';

// Connection failures arrive as an AggregateError with an empty message.
function describe(error: unknown): string {
  if (error instanceof AggregateError) {
    return error.errors.map((inner) => describe(inner)).join('; ');
  }
  const { message, code } = error as { message?: string; code?: string };
  return message || code || String(error);
}

// Entry point of `npm run user:reset-password -w api -- --username … --password …`.
// Exit code 0 when the password was changed, 1 otherwise. The password is
// never printed.
async function main(): Promise<number> {
  try {
    const { username, password } = parseResetArgs(process.argv.slice(2));
    await dataSource.initialize();
    const updated = await resetPassword(dataSource, username, password);
    process.stdout.write(`Password updated for ${updated}\n`);
    return 0;
  } catch (error) {
    const reason =
      error instanceof ResetPasswordError
        ? error.message
        : `database error: ${describe(error)}`;
    process.stderr.write(`Reset failed: ${reason}\n`);
    return 1;
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
  }
}

process.exitCode = await main();
