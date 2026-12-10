import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import type { FastifyRequest } from "fastify";
import { PrismaService } from "../database/prisma.service.js";
import { RedisService } from "../redis/redis.service.js";
import { ACCESS_COOKIE, type AuthenticatedRequest } from "./auth.types.js";
import { SessionService } from "./session.service.js";

class AuthAttemptLimitException extends HttpException {
  constructor() {
    super("Too many authentication attempts. Try again later.", 429);
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = request.cookies?.[ACCESS_COOKIE] || bearerToken(request);
    if (!token) throw new UnauthorizedException("Authentication is required.");
    const claims = await this.sessions.verifyAccess(token);
    const user = await this.prisma.user.findUnique({ where: { id: claims.sub }, select: { id: true, role: true, status: true } });
    if (!user) throw new UnauthorizedException("The account no longer exists.");
    if (user.status !== "ACTIVE") throw new ForbiddenException("The account is not active.");
    request.auth = { id: user.id, sid: claims.sid, role: user.role };
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.auth?.role !== "ADMIN") throw new ForbiddenException("Administrator access is required.");
    return true;
  }
}

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  constructor(private readonly redis: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const path = request.url.split("?", 1)[0];
    const limit = path.endsWith("/register") ? { max: 5, window: 3_600_000 }
      : path.endsWith("/forgot-password") ? { max: 5, window: 3_600_000 }
      : path.endsWith("/refresh") ? { max: 60, window: 900_000 }
      : { max: 10, window: 900_000 };
    const key = `auth_rate:${createHash("sha256").update(`${request.ip}:${path}`).digest("hex")}`;
    try {
      const count = await this.redis.client.incr(key);
      if (count === 1) await this.redis.client.pexpire(key, limit.window);
      if (count > limit.max) throw new AuthAttemptLimitException();
      return true;
    } catch (error) {
      if (error instanceof AuthAttemptLimitException) throw error;
      throw new ServiceUnavailableException("Authentication rate limiting is temporarily unavailable.");
    }
  }
}

function bearerToken(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  return header?.startsWith("Bearer ") ? header.slice(7) : undefined;
}
