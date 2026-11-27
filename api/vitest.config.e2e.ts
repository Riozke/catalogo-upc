import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Fixed values so the auth e2e does not depend on the developer's .env.
    env: {
      JWT_SECRET: 'e2e-secret-not-for-production',
      JWT_EXPIRES_IN: '1h',
      WEB_ORIGINS: ' http://localhost:3001 , https://app.example.com ,',
    },
  },
});
