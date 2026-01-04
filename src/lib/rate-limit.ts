/**
 * Simple in-memory rate limiter for API routes
 * Note: For production with multiple instances, use Redis-based rate limiting
 */

interface RateLimitRecord {
    count: number;
    resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitRecord>();

// Clean up old entries every 5 minutes
setInterval(() => {
    const now = Date.now();
    for (const [key, record] of rateLimitStore.entries()) {
        if (record.resetTime < now) {
            rateLimitStore.delete(key);
        }
    }
}, 5 * 60 * 1000);

export interface RateLimitConfig {
    /** Maximum requests allowed in the window */
    limit: number;
    /** Time window in seconds */
    windowSeconds: number;
}

export interface RateLimitResult {
    success: boolean;
    limit: number;
    remaining: number;
    resetTime: number;
}

/**
 * Check if a request should be rate limited
 * @param identifier - Unique identifier (usually IP or userId)
 * @param config - Rate limit configuration
 * @returns RateLimitResult with success status and metadata
 */
export function rateLimit(
    identifier: string,
    config: RateLimitConfig = { limit: 100, windowSeconds: 60 }
): RateLimitResult {
    const now = Date.now();
    const key = identifier;
    const record = rateLimitStore.get(key);

    // If no record or window expired, create new record
    if (!record || record.resetTime < now) {
        const resetTime = now + config.windowSeconds * 1000;
        rateLimitStore.set(key, { count: 1, resetTime });
        return {
            success: true,
            limit: config.limit,
            remaining: config.limit - 1,
            resetTime,
        };
    }

    // Increment count
    record.count++;
    rateLimitStore.set(key, record);

    // Check if over limit
    if (record.count > config.limit) {
        return {
            success: false,
            limit: config.limit,
            remaining: 0,
            resetTime: record.resetTime,
        };
    }

    return {
        success: true,
        limit: config.limit,
        remaining: config.limit - record.count,
        resetTime: record.resetTime,
    };
}

/**
 * Get client IP from request headers
 */
export function getClientIp(request: Request): string {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) {
        return forwarded.split(",")[0].trim();
    }
    const realIp = request.headers.get("x-real-ip");
    if (realIp) {
        return realIp;
    }
    return "unknown";
}

/**
 * Rate limit presets for different route types
 */
export const RATE_LIMITS = {
    /** Standard API calls: 100 req/min */
    standard: { limit: 100, windowSeconds: 60 },
    /** Auth endpoints: 10 req/min (prevent brute force) */
    auth: { limit: 10, windowSeconds: 60 },
    /** AI endpoints: 20 req/min (expensive operations) */
    ai: { limit: 20, windowSeconds: 60 },
    /** Heavy operations: 5 req/min */
    heavy: { limit: 5, windowSeconds: 60 },
} as const;
