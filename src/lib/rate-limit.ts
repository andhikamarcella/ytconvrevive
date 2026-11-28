import type { NextRequest } from "next/server";

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

const DEFAULT_MAX_REQUESTS = 20;
const DEFAULT_WINDOW_MS = 60_000;

// Module-scoped store (per serverless instance) for lightweight abuse protection.
// For multi-region strict enforcement in high-traffic production, swap with Upstash Redis.
const rateLimitStore = new Map<string, RateLimitBucket>();

function pruneExpiredEntries(now: number) {
  if (rateLimitStore.size < 500) return;
  for (const [key, bucket] of rateLimitStore.entries()) {
    if (bucket.resetAt <= now) {
      rateLimitStore.delete(key);
    }
  }
}

export function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

export function checkRateLimit(
  identifier: string,
  options?: { maxRequests?: number; windowMs?: number }
): RateLimitResult {
  const envMax = Number(process.env.RATE_LIMIT_MAX_REQUESTS);
  const envWindow = Number(process.env.RATE_LIMIT_WINDOW_MS);

  const limit =
    options?.maxRequests ??
    (Number.isFinite(envMax) && envMax > 0 ? envMax : DEFAULT_MAX_REQUESTS);
  const windowMs =
    options?.windowMs ??
    (Number.isFinite(envWindow) && envWindow > 0 ? envWindow : DEFAULT_WINDOW_MS);

  const now = Date.now();
  pruneExpiredEntries(now);

  const existing = rateLimitStore.get(identifier);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    rateLimitStore.set(identifier, { count: 1, resetAt });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      resetAt,
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  existing.count += 1;
  const remaining = Math.max(0, limit - existing.count);
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));

  return {
    allowed: existing.count <= limit,
    limit,
    remaining,
    resetAt: existing.resetAt,
    retryAfterSeconds,
  };
}

export function buildRateLimitHeaders(result: RateLimitResult): HeadersInit {
  return {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
    ...(result.allowed ? {} : { "Retry-After": String(result.retryAfterSeconds) }),
  };
}
