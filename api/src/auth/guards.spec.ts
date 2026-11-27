import {
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { Public } from './public.decorator.js';
import { Roles } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';

const SECRET = 'unit-test-secret';
const jwt = new JwtService({
  secret: SECRET,
  signOptions: { algorithm: 'HS256', expiresIn: '1h' },
  verifyOptions: { algorithms: ['HS256'] },
});

class OpenController {
  @Public()
  login() {}
}

class ProtectedController {
  read() {}

  @Roles('admin')
  write() {}
}

interface FakeRequest {
  headers: Record<string, string>;
  user?: unknown;
}

function contextFor(
  controller: new () => object,
  method: string,
  request: FakeRequest,
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => (controller.prototype as never)[method],
    getClass: () => controller,
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const guard = new JwtAuthGuard(jwt, new Reflector());
  const claims = { sub: 1, username: 'admin@prueba.local', role: 'admin' };

  it('lets a @Public() route through without a token', async () => {
    const request: FakeRequest = { headers: {} };

    await expect(
      guard.canActivate(contextFor(OpenController, 'login', request)),
    ).resolves.toBe(true);
  });

  it('accepts a valid Bearer token and exposes its claims on the request', async () => {
    const token = await jwt.signAsync(claims);
    const request: FakeRequest = {
      headers: { authorization: `Bearer ${token}` },
    };

    await expect(
      guard.canActivate(contextFor(ProtectedController, 'read', request)),
    ).resolves.toBe(true);
    expect(request.user).toMatchObject(claims);
  });

  async function rejects(headers: Record<string, string>) {
    await expect(
      guard.canActivate(contextFor(ProtectedController, 'read', { headers })),
    ).rejects.toThrow(UnauthorizedException);
  }

  it('rejects a request without Authorization', () => rejects({}));

  it('rejects another scheme than Bearer', async () => {
    const token = await jwt.signAsync(claims);
    await rejects({ authorization: `Basic ${token}` });
  });

  it('rejects an empty Bearer token', () =>
    rejects({ authorization: 'Bearer ' }));

  it('rejects a malformed token', () =>
    rejects({ authorization: 'Bearer not-a-jwt' }));

  it('rejects a token signed with another secret', async () => {
    const forged = await new JwtService({ secret: 'attacker' }).signAsync(
      claims,
    );
    await rejects({ authorization: `Bearer ${forged}` });
  });

  it('rejects an expired token', async () => {
    const expired = await jwt.signAsync(claims, { expiresIn: -10 });
    await rejects({ authorization: `Bearer ${expired}` });
  });

  it('rejects a token that uses another algorithm than HS256', async () => {
    const hs512 = await jwt.signAsync(claims, { algorithm: 'HS512' });
    await rejects({ authorization: `Bearer ${hs512}` });
  });

  it('rejects an unsigned (alg none) token', async () => {
    const part = (value: object) =>
      Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned = `${part({ alg: 'none', typ: 'JWT' })}.${part(claims)}.`;
    await rejects({ authorization: `Bearer ${unsigned}` });
  });

  it('ignores X-Jwt-Secret: a token signed with that secret is still rejected', async () => {
    const forged = await new JwtService({ secret: 'attacker' }).signAsync(
      claims,
    );
    await rejects({
      authorization: `Bearer ${forged}`,
      'x-jwt-secret': 'attacker',
    });
  });
});

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  function request(role?: string): FakeRequest {
    return { headers: {}, user: role ? { role } : undefined };
  }

  it('allows any authenticated role on a route without @Roles', () => {
    expect(
      guard.canActivate(
        contextFor(ProtectedController, 'read', request('manager')),
      ),
    ).toBe(true);
  });

  it('allows the admin on an admin-only route', () => {
    expect(
      guard.canActivate(
        contextFor(ProtectedController, 'write', request('admin')),
      ),
    ).toBe(true);
  });

  it('forbids the manager on an admin-only route', () => {
    expect(() =>
      guard.canActivate(
        contextFor(ProtectedController, 'write', request('manager')),
      ),
    ).toThrow(ForbiddenException);
  });

  it('forbids a request that carries no user on a role-restricted route', () => {
    expect(() =>
      guard.canActivate(contextFor(ProtectedController, 'write', request())),
    ).toThrow(ForbiddenException);
  });

  it('lets a @Public() route through', () => {
    expect(
      guard.canActivate(contextFor(OpenController, 'login', request())),
    ).toBe(true);
  });
});
