import bcrypt from 'bcryptjs';
import type { EntityManager } from 'typeorm';
import { LoadError } from './load.error.js';
import type { UserRole } from '../users/user.entity.js';

export interface SeedPasswords {
  admin?: string;
  manager?: string;
}

const BCRYPT_ROUNDS = 10;

// Usernames are the login identifiers the assessment names (HU-03).
export const SEED_USERS: { username: string; role: UserRole }[] = [
  { username: 'admin@prueba.local', role: 'admin' },
  { username: 'manager@prueba.local', role: 'manager' },
];

/**
 * Creates the seed users that do not exist yet. An existing user, and its
 * password, is never touched: resets belong to an explicit process.
 * Returns how many users were created.
 */
export async function seedUsers(
  manager: EntityManager,
  passwords: SeedPasswords,
): Promise<number> {
  const existing: { username: string }[] = await manager.query(
    'SELECT username FROM users WHERE username = ANY($1)',
    [SEED_USERS.map((user) => user.username)],
  );
  const existingNames = new Set(existing.map((row) => row.username));

  let created = 0;
  for (const user of SEED_USERS) {
    if (existingNames.has(user.username)) continue;

    const password = passwords[user.role];
    if (!password) {
      const variable = `SEED_${user.role.toUpperCase()}_PASSWORD`;
      throw new LoadError(
        `${user.username} must be created but ${variable} is not set`,
      );
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const inserted: unknown[] = await manager.query(
      `INSERT INTO users (username, password_hash, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (username) DO NOTHING
       RETURNING id`,
      [user.username, passwordHash, user.role],
    );
    created += inserted.length;
  }
  return created;
}
