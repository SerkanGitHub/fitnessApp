/**
 * In-memory OTP rate limiter.
 *
 * Tracks request counts per normalized phone number.
 * Allows max 3 requests per 10-minute window.
 * Expired entries are cleaned up automatically on each check.
 */

const MAX_REQUESTS = 3;
const WINDOW_MS = 10 * 60 * 1000; // 10 minutes

type RateLimitEntry = {
	count: number;
	resetAt: number;
};

const store = new Map<string, RateLimitEntry>();

/**
 * Check whether a phone number is allowed to request another OTP.
 *
 * @param phone Normalized E.164 phone number
 * @returns `{ allowed: true }` or `{ allowed: false, retryAfter }` with seconds until reset
 */
export function checkRateLimit(phone: string): {
	allowed: boolean;
	retryAfter?: number;
} {
	cleanup();

	const now = Date.now();
	const entry = store.get(phone);

	// No prior requests or window expired
	if (!entry || now >= entry.resetAt) {
		store.set(phone, { count: 1, resetAt: now + WINDOW_MS });
		return { allowed: true };
	}

	// Within window — check count
	if (entry.count < MAX_REQUESTS) {
		entry.count += 1;
		return { allowed: true };
	}

	// Rate limited
	const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
	return { allowed: false, retryAfter };
}

/**
 * Get rate limit state for a phone number (debug/test use).
 *
 * @param phone Normalized E.164 phone number
 * @returns The current entry or null if no state exists
 */
export function getRateLimitState(
	phone: string
): RateLimitEntry | null {
	const entry = store.get(phone);
	if (!entry) return null;
	if (Date.now() >= entry.resetAt) {
		store.delete(phone);
		return null;
	}
	return { ...entry };
}

/**
 * Reset rate limiter state (for testing).
 */
export function resetRateLimiter(): void {
	store.clear();
}

// ---------------------------------------------------------------------------
// Internal
// ---------------------------------------------------------------------------

/** Remove entries whose window has expired. */
function cleanup(): void {
	const now = Date.now();
	for (const [key, entry] of store) {
		if (now >= entry.resetAt) {
			store.delete(key);
		}
	}
}
