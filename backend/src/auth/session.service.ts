import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { SignJWT, jwtVerify } from "jose";
import { RedisService } from "../redis/redis.service.js";
import { ConfigService } from "../config/config.service.js";
import type { AuthTokens } from "./auth.types.js";

interface AccessClaims {
  sub: string;
  sid: string;
}

@Injectable()
export class SessionService {
  constructor(
    private readonly redis: RedisService,
    private readonly config: ConfigService,
  ) {}

  async createSession(userId: string): Promise<AuthTokens & { sid: string }> {
    const sid = randomUUID();
    const refreshToken = `${sid}.${randomBytes(48).toString("base64url")}`;
    const accessToken = await this.signAccess(userId, sid);
    const key = this.sessionKey(sid);
    const result = await this.redis.client
      .multi()
      .hset(key, { userId, tokenHash: this.hash(refreshToken) })
      .expire(key, this.config.values.refreshTokenTtlSeconds)
      .sadd(this.userSessionsKey(userId), sid)
      .expire(this.userSessionsKey(userId), this.config.values.refreshTokenTtlSeconds)
      .exec();
    if (!result || result.some((entry) => entry[0] !== null)) throw new Error("Could not persist the authentication session.");
    return { accessToken, refreshToken, sid };
  }

  async verifyAccess(token: string): Promise<AccessClaims> {
    try {
      const { payload } = await jwtVerify(token, this.secret(), { algorithms: ["HS256"], issuer: "honora-api", audience: "honora-web" });
      if (payload.typ !== "access" || typeof payload.sub !== "string" || typeof payload.sid !== "string") {
        throw new Error("Invalid access token claims.");
      }
      const userId = await this.redis.client.hget(this.sessionKey(payload.sid), "userId");
      if (userId !== payload.sub) throw new Error("Session is no longer active.");
      return { sub: payload.sub, sid: payload.sid };
    } catch {
      throw new UnauthorizedException("A valid, active access session is required.");
    }
  }

  async rotate(refreshToken: string): Promise<AuthTokens & { userId: string }> {
    const { sid } = this.parseRefresh(refreshToken);
    const nextSid = randomUUID();
    const nextRefresh = `${nextSid}.${randomBytes(48).toString("base64url")}`;
    const userId = await this.redis.client.eval(
      `local oldHash = redis.call('HGET', KEYS[1], 'tokenHash')
       if (not oldHash) or (oldHash ~= ARGV[1]) then return false end
       local userId = redis.call('HGET', KEYS[1], 'userId')
       if not userId then return false end
       redis.call('DEL', KEYS[1])
       redis.call('HSET', KEYS[2], 'userId', userId, 'tokenHash', ARGV[2])
       redis.call('EXPIRE', KEYS[2], ARGV[4])
       local sessions = 'user_sessions:' .. userId
       redis.call('SREM', sessions, ARGV[3])
       redis.call('SADD', sessions, ARGV[5])
       redis.call('EXPIRE', sessions, ARGV[4])
       return userId`,
      2,
      this.sessionKey(sid),
      this.sessionKey(nextSid),
      this.hash(refreshToken),
      this.hash(nextRefresh),
      sid,
      String(this.config.values.refreshTokenTtlSeconds),
      nextSid,
    );
    if (typeof userId !== "string") throw new UnauthorizedException("The refresh session is invalid or has already been rotated.");
    return {
      userId,
      refreshToken: nextRefresh,
      accessToken: await this.signAccess(userId, nextSid),
    };
  }

  async logout(refreshToken?: string): Promise<void> {
    if (!refreshToken) return;
    try {
      const { sid } = this.parseRefresh(refreshToken);
      const userId = await this.redis.client.hget(this.sessionKey(sid), "userId");
      const transaction = this.redis.client.multi().del(this.sessionKey(sid));
      if (userId) transaction.srem(this.userSessionsKey(userId), sid);
      await transaction.exec();
    } catch {
      return;
    }
  }

  async revokeAll(userId: string): Promise<void> {
    const sessionsKey = this.userSessionsKey(userId);
    const ids = await this.redis.client.smembers(sessionsKey);
    const transaction = this.redis.client.multi();
    for (const sid of ids) transaction.del(this.sessionKey(sid));
    transaction.del(sessionsKey);
    await transaction.exec();
  }

  async putOneTimeToken(kind: "verify" | "reset", token: string, userId: string, ttlSeconds: number): Promise<void> {
    await this.redis.client.set(`${kind}_token:${this.hash(token)}`, userId, "EX", ttlSeconds);
  }

  async consumeOneTimeToken(kind: "verify" | "reset", token: string): Promise<string | null> {
    const key = `${kind}_token:${this.hash(token)}`;
    const result = await this.redis.client.eval(
      `local value = redis.call('GET', KEYS[1]); if value then redis.call('DEL', KEYS[1]) end; return value`,
      1,
      key,
    );
    return typeof result === "string" ? result : null;
  }

  private async signAccess(userId: string, sid: string): Promise<string> {
    return new SignJWT({ typ: "access", sid })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(userId)
      .setIssuedAt()
      .setIssuer("honora-api")
      .setAudience("honora-web")
      .setExpirationTime(`${this.config.values.accessTokenTtlSeconds}s`)
      .sign(this.secret());
  }

  private parseRefresh(token: string): { sid: string } {
    const sid = token.split(".", 1)[0];
    if (!/^[0-9a-f-]{36}$/i.test(sid) || token.length < 80) throw new UnauthorizedException("Invalid refresh token.");
    return { sid };
  }

  private hash(value: string): string {
    return createHash("sha256").update(value).digest("hex");
  }

  private secret(): Uint8Array {
    return new TextEncoder().encode(this.config.values.jwtSecret);
  }

  private sessionKey(sid: string): string {
    return `session:${sid}`;
  }

  private userSessionsKey(userId: string): string {
    return `user_sessions:${userId}`;
  }
}
