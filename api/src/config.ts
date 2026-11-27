// Single access point for environment variables in the API (doctor-enforced).
import { join } from 'node:path';
import { parseOrigins } from './cors.js';

// Load the repo-root .env (api/src and api/dist are both two levels below it).
// Variables already set in the environment win over the file.
try {
  process.loadEnvFile(join(import.meta.dirname, '..', '..', '.env'));
} catch {
  // No .env file: rely on the environment and the defaults below.
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgresql://prueba:prueba123@localhost:5432/productos_upc',
  // Source file of the initial load (api/src and api/dist are two levels below the root).
  productsCsvPath: join(
    import.meta.dirname,
    '..',
    '..',
    'data',
    'productos.csv',
  ),
  // Initial passwords of the seed users; empty counts as not set.
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD || undefined,
  seedManagerPassword: process.env.SEED_MANAGER_PASSWORD || undefined,
  // Signing secret of the access tokens. It lives only in the API: a missing
  // or empty value is rejected when the auth module starts (HU-BE-03 Q-2).
  jwtSecret: process.env.JWT_SECRET || undefined,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  // Browser origins allowed by CORS, from the comma-separated WEB_ORIGINS.
  webOrigins: parseOrigins(process.env.WEB_ORIGINS),
};
