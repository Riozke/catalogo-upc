import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { ROLES_KEY } from '../auth/roles.decorator.js';
import { ProductsController } from './products.controller.js';

// A regression net for BR-AUTH-002: a write route added to ProductsController
// without @Roles('admin') would be open to a manager, because a route without
// @Roles is open to any logged-in user. The e2e role matrix proves today's
// routes; this proves tomorrow's.

interface Handler {
  name: string;
  method: RequestMethod;
  roles: unknown;
}

const prototype = ProductsController.prototype as unknown as Record<
  string,
  unknown
>;

function routeHandlers(): Handler[] {
  return Object.getOwnPropertyNames(prototype)
    .filter((name) => name !== 'constructor')
    .map((name) => prototype[name])
    .filter((fn): fn is () => unknown => typeof fn === 'function')
    .filter((fn) => Reflect.getMetadata(PATH_METADATA, fn) !== undefined)
    .map((fn) => ({
      name: fn.name,
      method: Reflect.getMetadata(METHOD_METADATA, fn) as RequestMethod,
      roles: Reflect.getMetadata(ROLES_KEY, fn),
    }));
}

describe('ProductsController roles', () => {
  const handlers = routeHandlers();
  const writes = handlers.filter((h) => h.method !== RequestMethod.GET);
  const reads = handlers.filter((h) => h.method === RequestMethod.GET);

  it('finds the routes it is meant to check', () => {
    // Guards against passing vacuously if the metadata keys ever change.
    expect(writes.length).toBeGreaterThanOrEqual(4);
    expect(reads.length).toBeGreaterThanOrEqual(2);
  });

  it.each(['create', 'replace', 'patch', 'remove'])(
    'restricts the write handler %s to admin',
    (name) => {
      const handler = writes.find((h) => h.name === name);
      expect(handler?.roles).toEqual(['admin']);
    },
  );

  it('leaves every read handler open to any logged-in user', () => {
    for (const handler of reads) {
      expect({ name: handler.name, roles: handler.roles }).toEqual({
        name: handler.name,
        roles: undefined,
      });
    }
  });

  it('sets no class-level role that would also lock the reads', () => {
    expect(Reflect.getMetadata(ROLES_KEY, ProductsController)).toBeUndefined();
  });

  it('requires admin on any write handler, whatever its name', () => {
    for (const handler of writes) {
      expect({ name: handler.name, roles: handler.roles }).toEqual({
        name: handler.name,
        roles: ['admin'],
      });
    }
  });
});
