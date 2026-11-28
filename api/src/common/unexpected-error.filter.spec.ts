import { jest } from '@jest/globals';
import {
  type ArgumentsHost,
  HttpException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import {
  UNEXPECTED_ERROR_FILTER,
  UnexpectedErrorFilter,
} from './unexpected-error.filter.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface ErrorBody {
  statusCode: number;
  message: string;
  errorId: string;
}

function fakeHost() {
  const json = jest.fn<(body: ErrorBody) => void>();
  const status = jest.fn((_code: number) => ({ json }));
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ method: 'POST', url: '/products' }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('UnexpectedErrorFilter', () => {
  const filter = new UnexpectedErrorFilter();
  let logged: jest.SpiedFunction<Logger['error']>;

  beforeEach(() => {
    logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    logged.mockRestore();
  });

  describe('an unexpected error', () => {
    it('answers 500 with only the generic message and an errorId', () => {
      const { host, status, json } = fakeHost();

      filter.catch(new Error('relation "products" does not exist'), host);

      expect(status).toHaveBeenCalledWith(500);
      expect(json).toHaveBeenCalledTimes(1);
      const body = json.mock.calls[0]![0];
      expect(Object.keys(body).sort()).toEqual([
        'errorId',
        'message',
        'statusCode',
      ]);
      expect(body).toMatchObject({
        statusCode: 500,
        message: 'Unexpected error',
      });
      expect(body.errorId).toMatch(UUID);
    });

    it('never puts the message, the stack, or the SQL in the response', () => {
      const { host, json } = fakeHost();
      const error = new QueryFailedError(
        'INSERT INTO products VALUES ($1)',
        ['secret-value'],
        Object.assign(
          new Error('value too long for type character varying(64)'),
          {
            code: '22001',
            detail: 'Failing row contains (secret-value).',
          },
        ),
      );

      filter.catch(error, host);

      const sent = JSON.stringify(json.mock.calls[0]![0]);
      for (const leak of [
        'INSERT',
        'secret-value',
        'too long',
        '22001',
        'Failing row',
        'at ',
        'products',
      ]) {
        expect(sent).not.toContain(leak);
      }
    });

    it('logs the full detail under the same errorId', () => {
      const { host, json } = fakeHost();
      const error = new QueryFailedError(
        'INSERT INTO products VALUES ($1)',
        [],
        Object.assign(
          new Error('value too long for type character varying(64)'),
          {
            code: '22001',
            detail: 'Failing row contains (x).',
          },
        ),
      );

      filter.catch(error, host);

      const { errorId } = json.mock.calls[0]![0];
      expect(logged).toHaveBeenCalledTimes(1);
      const [message, stack] = logged.mock.calls[0]!;
      expect(message).toContain(errorId);
      expect(message).toContain('POST /products');
      expect(message).toContain('value too long');
      expect(message).toContain('22001');
      expect(message).toContain('Failing row contains (x).');
      expect(String(stack)).toContain('QueryFailedError');
    });

    it('gives every occurrence its own errorId', () => {
      const first = fakeHost();
      const second = fakeHost();

      filter.catch(new Error('boom'), first.host);
      filter.catch(new Error('boom'), second.host);

      expect(first.json.mock.calls[0]![0].errorId).not.toBe(
        second.json.mock.calls[0]![0].errorId,
      );
    });

    it.each([
      ['a plain string'],
      [42],
      [null],
      [undefined],
      [{ any: 'object' }],
    ])('also answers 500 when %j is thrown instead of an Error', (thrown) => {
      const { host, status, json } = fakeHost();

      filter.catch(thrown, host);

      expect(status).toHaveBeenCalledWith(500);
      expect(json.mock.calls[0]![0]).toMatchObject({
        statusCode: 500,
        message: 'Unexpected error',
      });
      expect(logged).toHaveBeenCalledTimes(1);
    });
  });

  describe('an HTTP exception', () => {
    it('keeps its own status and body, and logs nothing', () => {
      const { host, status, json } = fakeHost();

      filter.catch(new NotFoundException('Product 7 not found'), host);

      expect(status).toHaveBeenCalledWith(404);
      expect(json).toHaveBeenCalledWith({
        message: 'Product 7 not found',
        error: 'Not Found',
        statusCode: 404,
      });
      expect(logged).not.toHaveBeenCalled();
    });

    it('wraps a plain-string response like Nest does', () => {
      const { host, status, json } = fakeHost();

      filter.catch(new HttpException('Slow down', 429), host);

      expect(status).toHaveBeenCalledWith(429);
      expect(json).toHaveBeenCalledWith({
        statusCode: 429,
        message: 'Slow down',
      });
    });

    it('does not add an errorId', () => {
      const { host, json } = fakeHost();

      filter.catch(new NotFoundException('x'), host);

      expect(json.mock.calls[0]![0]).not.toHaveProperty('errorId');
    });
  });
});

describe('AppModule wiring', () => {
  it('registers the filter globally, so production answers the generic 500', async () => {
    const { AppModule } = await import('../app.module.js');
    const providers: unknown[] = Reflect.getMetadata('providers', AppModule);

    expect(providers).toContain(UNEXPECTED_ERROR_FILTER);
  });
});
