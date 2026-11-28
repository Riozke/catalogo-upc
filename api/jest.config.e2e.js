import base from './jest.config.js';

// The e2e files create and drop throwaway databases, so they run one at a
// time (`--runInBand` in the script). Needs `make db-up`.
export default {
  ...base,
  testMatch: ['<rootDir>/test/**/*.e2e-spec.ts'],
  setupFiles: ['<rootDir>/test/e2e-env.js'],
};
