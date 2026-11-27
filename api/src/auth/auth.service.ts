import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import type { Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import { normalizeUsername } from './username.js';

// A valid bcrypt hash (cost 10) of a throwaway string. Comparing against it
// when the user does not exist keeps the response time close to a wrong
// password, so timing does not reveal which usernames exist (HU-BE-03 Q-5).
const DUMMY_HASH =
  '$2b$10$JYQQ0IhWyfCqXFoppyRzdOEtguD0jxIgRciICPowdWfwejUALJooK';

export const INVALID_CREDENTIALS = 'Invalid username or password';

export interface AccessTokenClaims {
  sub: number;
  username: string;
  role: User['role'];
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @Inject(JwtService) private readonly jwt: JwtService,
  ) {}

  async login(
    username: string,
    password: string,
  ): Promise<{ accessToken: string }> {
    const user = await this.users.findOneBy({
      username: normalizeUsername(username),
    });

    const matches = await bcrypt.compare(
      password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    if (!user || !matches) throw new UnauthorizedException(INVALID_CREDENTIALS);

    const claims: AccessTokenClaims = {
      sub: user.id,
      username: user.username,
      role: user.role,
    };
    return { accessToken: await this.jwt.signAsync(claims) };
  }
}
