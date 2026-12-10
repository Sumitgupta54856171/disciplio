import { extractErrorMessage } from "@/lib/error-message";

const API_BASE = "/api/v1";
const NO_REFRESH_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/verify-email",
]);

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Honora could not reach the API. Check your connection and retry; no server change was confirmed.", 0);
  }
}

async function parseError(response: Response): Promise<ApiError> {
  let details: unknown;
  try { details = await response.json(); } catch { details = undefined; }
  const message = extractErrorMessage(details, `The API returned ${response.status}. No change was confirmed.`);
  return new ApiError(message, response.status, details);
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response = await request(path, init);

  if (response.status === 401 && !NO_REFRESH_PATHS.has(path)) {
    const refreshed = await request("/auth/refresh", { method: "POST" });
    if (refreshed.ok) response = await request(path, init);
    else {
      const refreshError = await parseError(refreshed);
      throw new ApiError(`${refreshError.message} Sign in again to continue.`, 401, refreshError.details);
    }
  }

  if (!response.ok) throw await parseError(response);
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text.trim()) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("The API returned an unreadable success response. Refresh before retrying so an accepted change is not duplicated.", response.status);
  }
}

export function isApiError(error: unknown, status?: number): error is ApiError {
  return error instanceof ApiError && (status === undefined || error.status === status);
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}
