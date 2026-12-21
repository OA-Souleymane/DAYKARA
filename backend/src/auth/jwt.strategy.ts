import { Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '@prisma/client';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly prisma: PrismaService) {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret === 'ANKABAARA_SECRET') throw new Error('JWT_SECRET must be configured securely');
    super({jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), ignoreExpiration: false, secretOrKey: secret, algorithms: ['HS256']});
  }
  async validate(payload: {sub?: string; sid?: string}) {
    if (typeof payload.sub !== 'string') throw new UnauthorizedException();
    const user = await this.prisma.user.findUnique({where: {id: payload.sub}, select: {id: true, email: true, role: true, isEmailVerified: true, adminEnabled: true}});
    if (!user || !user.isEmailVerified) throw new UnauthorizedException();
    if (user.role === UserRole.ADMIN) {
      if (!user.adminEnabled || typeof payload.sid !== 'string') throw new UnauthorizedException('Session administrative invalide');
      const session = await this.prisma.adminSession.findFirst({where: {id: payload.sid, userId: user.id, revokedAt: null, expiresAt: {gt: new Date()}}});
      if (!session) throw new UnauthorizedException('Session administrative expiree ou revoquee');
      // Transitional fail-closed policy until every legacy admin route is mapped.
      const membership = await this.prisma.adminUserRole.findFirst({where: {userId: user.id, role: {isActive: true, ...(process.env.DAYKARA_ENABLE_SECONDARY_ADMINS === 'true' ? {} : {code: 'SUPER_ADMIN'})}}});
      if (!membership) throw new ForbiddenException('Acces administratif non active');
    }
    return {id: user.id, email: user.email, role: user.role, sessionId: payload.sid};
  }
}
