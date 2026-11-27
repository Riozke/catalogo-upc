// Single access point for environment variables in the API (doctor-enforced).
import { join } from 'node:path';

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
};
