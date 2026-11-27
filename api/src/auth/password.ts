import bcrypt from 'bcryptjs';

// One cost factor for every password hash the API writes (seed and reset).
const BCRYPT_ROUNDS = 10;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}
