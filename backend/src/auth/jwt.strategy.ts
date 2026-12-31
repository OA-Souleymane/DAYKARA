import { Injectable, UnauthorizedException, ForbiddenException, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '@prisma/client';
import { DailyActivityTracker } from './daily-activity';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  private readonly activity = new DailyActivityTracker();
  private readonly activityLogger = new Logger(JwtStrategy.name);
  private lastActivityWarningAt = 0;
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
    // Count a valid authenticated request, including a restored mobile session.
    // Never count anonymous visitors, unverified accounts or administrators.
    if (user.role === UserRole.CLIENT || user.role === UserRole.PROVIDER) {
      try {
        await this.activity.record(user.id, user.role, (day, userId, role) =>
          this.prisma.dailyUserActivity.createMany({
            data: [{ day: new Date(day + 'T00:00:00.000Z'), userId, role }],
            skipDuplicates: true,
          }),
        );
      } catch {
        // Statistics must not deny access to authenticated users.
        if (Date.now() - this.lastActivityWarningAt > 60000) {
          this.lastActivityWarningAt = Date.now();
          this.activityLogger.warn('Statistiques de connexion temporairement indisponibles.');
        }
      }
    }
    return {id: user.id, email: user.email, role: user.role, sessionId: payload.sid};
  }
}
