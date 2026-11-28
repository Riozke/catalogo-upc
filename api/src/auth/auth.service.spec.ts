import { jest } from '@jest/globals';
import bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import { validate } from 'class-validator';
import { AuthService } from './auth.service.js';
import { LoginDto } from './login.dto.js';
import { normalizeUsername } from './username.js';
import type { User } from '../users/user.entity.js';

const SECRET = 'unit-test-secret';
const PASSWORD = 'Admin123!';

function buildService(user: User | null, expiresIn: string | number = '1h') {
  const findOneBy = jest
    .fn<() => Promise<User | null>>()
    .mockResolvedValue(user);
  const jwt = new JwtService({
    secret: SECRET,
    signOptions: { algorithm: 'HS256', expiresIn: expiresIn as never },
  });
  return {
    service: new AuthService({ findOneBy } as never, jwt),
    findOneBy,
    jwt,
  };
}

describe('AuthService.login', () => {
  let admin: User;

  beforeAll(async () => {
    admin = {
      id: 7,
      username: 'admin@prueba.local',
      passwordHash: await bcrypt.hash(PASSWORD, 4),
      role: 'admin',
    };
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns an HS256 token carrying the subject, username and role', async () => {
    const { service, jwt } = buildService(admin);

    const { accessToken } = await service.login('admin@prueba.local', PASSWORD);

    const [header] = accessToken.split('.');
    expect(
      JSON.parse(Buffer.from(header, 'base64url').toString()),
    ).toMatchObject({ alg: 'HS256', typ: 'JWT' });
    const claims = await jwt.verifyAsync(accessToken, {
      algorithms: ['HS256'],
    });
    expect(claims).toMatchObject({
      sub: 7,
      username: 'admin@prueba.local',
      role: 'admin',
    });
  });

  it('sets the expiry from the configured duration', async () => {
    const { service, jwt } = buildService(admin, '2h');

    const { accessToken } = await service.login('admin@prueba.local', PASSWORD);

    const claims = await jwt.verifyAsync(accessToken);
    expect(claims.exp - claims.iat).toBe(2 * 60 * 60);
  });

  it('cannot be verified with another secret', async () => {
    const { service } = buildService(admin);

    const { accessToken } = await service.login('admin@prueba.local', PASSWORD);

    await expect(
      new JwtService({ secret: 'someone-elses-secret' }).verifyAsync(
        accessToken,
      ),
    ).rejects.toThrow();
  });

  it('trims and lowercases the username before the lookup', async () => {
    const { service, findOneBy } = buildService(admin);

    await service.login('  Admin@Prueba.LOCAL ', PASSWORD);

    expect(findOneBy).toHaveBeenCalledWith({ username: 'admin@prueba.local' });
  });

  it('answers the same generic 401 for a wrong password and an unknown user', async () => {
    const wrongPassword = buildService(admin).service.login(
      'admin@prueba.local',
      'nope',
    );
    const unknownUser = buildService(null).service.login('ghost', PASSWORD);

    const errors = await Promise.all(
      [wrongPassword, unknownUser].map((attempt) =>
        attempt.then(
          () => {
            throw new Error('expected a 401');
          },
          (error: unknown) => error,
        ),
      ),
    );
    for (const error of errors) {
      expect(error).toBeInstanceOf(UnauthorizedException);
    }
    const [first, second] = errors as UnauthorizedException[];
    expect(first.getResponse()).toEqual(second.getResponse());
    expect(first.message).toBe('Invalid username or password');
  });

  it('still runs a bcrypt comparison when the user does not exist', async () => {
    const compare = jest.spyOn(bcrypt, 'compare');
    const { service } = buildService(null);

    await expect(service.login('ghost', PASSWORD)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(compare).toHaveBeenCalledTimes(1);
  });
});

describe('LoginDto', () => {
  async function messages(input: Partial<LoginDto>): Promise<string[]> {
    const dto = Object.assign(new LoginDto(), input);
    return (await validate(dto)).flatMap((e) =>
      Object.values(e.constraints ?? {}),
    );
  }

  it('accepts any non-empty username, not only emails', async () => {
    expect(await messages({ username: 'plain-name', password: 'x' })).toEqual(
      [],
    );
  });

  it('rejects an empty username and a missing password', async () => {
    expect(await messages({ username: '' })).toContain(
      'username should not be empty',
    );
    expect(await messages({ username: 'a' })).toContain(
      'password should not be empty',
    );
  });
});

describe('normalizeUsername', () => {
  it('trims and lowercases', () => {
    expect(normalizeUsername('  MiXed@Case ')).toBe('mixed@case');
  });
});
