import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { config } from '../config.js';
import { User } from '../users/user.entity.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    JwtModule.registerAsync({
      useFactory: () => {
        if (!config.jwtSecret) {
          throw new Error('JWT_SECRET is not set: the API cannot sign tokens');
        }
        return {
          secret: config.jwtSecret,
          // The algorithm is pinned so a token cannot pick a weaker one.
          signOptions: {
            algorithm: 'HS256',
            expiresIn: config.jwtExpiresIn as never,
          },
          verifyOptions: { algorithms: ['HS256'] },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [JwtModule],
})
export class AuthModule {}
