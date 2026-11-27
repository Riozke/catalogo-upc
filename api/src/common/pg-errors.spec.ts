import { QueryFailedError } from 'typeorm';
import { isUniqueViolation } from './pg-errors.js';

function queryFailed(driverError: object): QueryFailedError {
  return new QueryFailedError('INSERT ...', [], driverError as Error);
}

describe('isUniqueViolation', () => {
  it('recognises PostgreSQL error 23505 on the named constraint', () => {
    const error = queryFailed({
      code: '23505',
      constraint: 'UQ_products_upc_code',
    });

    expect(isUniqueViolation(error, 'UQ_products_upc_code')).toBe(true);
  });

  it('ignores a unique violation on another constraint', () => {
    const error = queryFailed({ code: '23505', constraint: 'UQ_other' });

    expect(isUniqueViolation(error, 'UQ_products_upc_code')).toBe(false);
  });

  it('ignores other database errors', () => {
    const error = queryFailed({ code: '23514', constraint: 'CHK_x' });

    expect(isUniqueViolation(error, 'CHK_x')).toBe(false);
  });

  it.each([new Error('boom'), null, undefined, 'text'])(
    'ignores %j, which is not a query error',
    (value) => {
      expect(isUniqueViolation(value, 'UQ_products_upc_code')).toBe(false);
    },
  );
});
