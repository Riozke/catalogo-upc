import { PATH_METADATA } from '@nestjs/common/constants.js';
import { AppController } from '../app.controller.js';
import { CategoriesController } from '../categories/categories.controller.js';
import { HealthController } from '../health/health.controller.js';
import { ProductsController } from '../products/products.controller.js';
import { AuthController } from './auth.controller.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';

// A regression net for BR-AUTH-001: the global JwtAuthGuard protects every
// route except the ones marked @Public(), so a route that gains @Public() by
// accident silently loses authentication. Only the login and the health probe
// (a Docker healthcheck carries no token) may be public (HU-BE-E2 Q-1). The
// e2e suites prove today's routes; this proves tomorrow's.

const CONTROLLERS = [
  AppController,
  AuthController,
  CategoriesController,
  HealthController,
  ProductsController,
];

function routeHandlers(controller: { prototype: object }) {
  const prototype = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(prototype)
    .filter((name) => name !== 'constructor')
    .filter((name) => typeof prototype[name] === 'function')
    .filter(
      (name) =>
        Reflect.getMetadata(PATH_METADATA, prototype[name] as object) !==
        undefined,
    )
    .map((name) => ({
      name,
      isPublic: Reflect.getMetadata(
        IS_PUBLIC_KEY,
        prototype[name] as object,
      ) as unknown,
    }));
}

describe('public routes', () => {
  const routes = CONTROLLERS.flatMap((controller) =>
    routeHandlers(controller).map((handler) => ({
      id: `${controller.name}.${handler.name}`,
      isPublic: handler.isPublic === true,
    })),
  );

  it('finds the routes it is meant to check', () => {
    // Guards against passing vacuously if the metadata keys ever change.
    expect(routes.length).toBeGreaterThanOrEqual(9);
    expect(routes.map((route) => route.id)).toContain('AuthController.login');
  });

  it('exposes only the login and the health probe without a token', () => {
    expect(
      routes.filter((route) => route.isPublic).map((route) => route.id),
    ).toEqual(['AuthController.login', 'HealthController.check']);
  });

  it.each(CONTROLLERS.map((controller) => [controller.name, controller]))(
    'marks no controller class as public (%s)',
    (_name, controller) => {
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, controller)).toBeUndefined();
    },
  );
});
