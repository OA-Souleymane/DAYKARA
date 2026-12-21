import { MailModule } from '../mail/mail.module';
import 'dotenv/config';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { PrismaModule } from '../prisma/prisma.module';
@Module({imports: [MailModule, PrismaModule, PassportModule, JwtModule.registerAsync({useFactory: () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === 'ANKABAARA_SECRET') throw new Error('JWT_SECRET must be configured securely');
  return {secret, signOptions: {expiresIn: '7d' as const, algorithm: 'HS256' as const}};
}})], controllers: [AuthController], providers: [AuthService, JwtStrategy]})
export class AuthModule {}
