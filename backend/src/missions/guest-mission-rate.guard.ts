import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from "@nestjs/common";

// Limite locale par IP avant parsing multipart et compression.
// En production distribuée, compléter par une limite sur le reverse proxy.
@Injectable()
export class GuestMissionRateGuard implements CanActivate {
  private readonly limits = new Map<string, { count: number; until: number }>();
  private nextCleanup = 0;

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const key = String(request.ip || request.socket?.remoteAddress || "unknown");
    const now = Date.now();
    if (now >= this.nextCleanup) {
      for (const [ip, entry] of this.limits) {
        if (entry.until <= now) this.limits.delete(ip);
      }
      this.nextCleanup = now + 60_000;
    }
    let entry = this.limits.get(key);
    if (!entry || entry.until <= now) {
      if (!entry && this.limits.size >= 10000) {
        throw new HttpException("Service momentanément limité. Réessayez plus tard.", HttpStatus.TOO_MANY_REQUESTS);
      }
      entry = { count: 0, until: now + 10 * 60_000 };
      this.limits.set(key, entry);
    }
    if (entry.count >= 30) {
      throw new HttpException("Trop de demandes. Réessayez dans quelques minutes.", HttpStatus.TOO_MANY_REQUESTS);
    }
    entry.count++;
    return true;
  }
}
