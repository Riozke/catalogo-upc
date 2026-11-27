import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface.js';

export const DEFAULT_WEB_ORIGIN = 'http://localhost:3001';

// WEB_ORIGINS is a comma-separated list; blanks are ignored (HU-BE-03 Q-6).
export function parseOrigins(value: string | undefined): string[] {
  const origins = (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '');
  return origins.length > 0 ? origins : [DEFAULT_WEB_ORIGIN];
}

// CORS only restricts browsers; the JWT guard stays the access control.
export function buildCorsOptions(origins: string[]): CorsOptions {
  return { origin: origins };
}
