import type { FastifyRequest } from "fastify";
import type { UserRole } from "@prisma/client";

export const ACCESS_COOKIE = "honora_access";
export const REFRESH_COOKIE = "honora_refresh";

export interface AuthIdentity {
  id: string;
  sid: string;
  role: UserRole;
}

export type AuthenticatedRequest = FastifyRequest & { auth: AuthIdentity };

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export function identity(request: FastifyRequest): AuthIdentity {
  const auth = (request as FastifyRequest & { auth?: AuthIdentity }).auth;
  if (!auth) throw new Error("Authenticated request identity is missing.");
  return auth;
}
