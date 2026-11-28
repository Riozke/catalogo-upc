import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

// Jest gives each test file a sandboxed copy of `process`, so the
// process.loadEnvFile call in src/config.ts no longer reaches the env the
// tests read. Load the repo-root .env here instead; variables already set in
// the environment win, as in config.ts. No .env: the config defaults apply.
try {
  const file = readFileSync(join(import.meta.dirname, '..', '..', '.env'), 'utf8');
  for (const [key, value] of Object.entries(parseEnv(file))) {
    process.env[key] ??= value;
  }
} catch {
  // No .env file.
}

// Fixed values so the auth e2e does not depend on the developer's .env.
process.env.JWT_SECRET = 'e2e-secret-not-for-production';
process.env.JWT_EXPIRES_IN = '1h';
process.env.WEB_ORIGINS = ' http://localhost:3001 , https://app.example.com ,';
