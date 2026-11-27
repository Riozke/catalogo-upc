import { parseArgs } from 'node:util';
import type { DataSource } from 'typeorm';
import { hashPassword } from './password.js';
import { normalizeUsername } from './username.js';

export class ResetPasswordError extends Error {}

const USAGE =
  'Usage: npm run user:reset-password -w api -- --username <username> --password <new password>';

export function parseResetArgs(argv: string[]): {
  username: string;
  password: string;
} {
  let values: { username?: string; password?: string };
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        username: { type: 'string' },
        password: { type: 'string' },
      },
      strict: true,
    }));
  } catch (error) {
    const hint = (error as Error).message.includes('ambiguous')
      ? '\nIf the password starts with a dash, write --password=<value>.'
      : '';
    throw new ResetPasswordError(
      `${(error as Error).message}${hint}\n${USAGE}`,
    );
  }

  const { username, password } = values;
  if (!username?.trim() || !password) {
    throw new ResetPasswordError(
      `--username and --password are both required and cannot be empty\n${USAGE}`,
    );
  }
  return { username, password };
}

/**
 * Support's way back into an account: stores a new bcrypt hash for an
 * existing user. The old password is never readable (HU-BE-03 Q-4).
 * Returns the normalized username that was updated.
 */
export async function resetPassword(
  dataSource: DataSource,
  username: string,
  password: string,
): Promise<string> {
  const normalized = normalizeUsername(username);
  const [rows]: [unknown[], number] = await dataSource.query(
    `UPDATE users SET password_hash = $1 WHERE username = $2 RETURNING id`,
    [await hashPassword(password), normalized],
  );
  if (rows.length === 0) {
    throw new ResetPasswordError(`No user named "${normalized}"`);
  }
  return normalized;
}
