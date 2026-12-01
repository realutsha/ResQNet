/**
 * Per-Coordinator Sliding Window Rate Limiter & Global 429 Circuit Breaker
 */

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_COORDINATOR_PER_MIN = 10;
const CIRCUIT_BREAKER_MS = 60_000;

const userTimestamps = new Map<string, number[]>();
let circuitOpenUntilMs = 0;

export function checkRateLimit(uid: string, nowMs: number = Date.now()): {
  allowed: boolean;
  reason?: string;
} {
  if (nowMs < circuitOpenUntilMs) {
    return { allowed: false, reason: "CIRCUIT_OPEN" };
  }

  const cutoff = nowMs - WINDOW_MS;
  const existing = (userTimestamps.get(uid) ?? []).filter((ts) => ts > cutoff);

  if (existing.length >= MAX_REQUESTS_PER_COORDINATOR_PER_MIN) {
    userTimestamps.set(uid, existing);
    return { allowed: false, reason: "COORDINATOR_RATE_LIMIT" };
  }

  existing.push(nowMs);
  userTimestamps.set(uid, existing);
  return { allowed: true };
}

export function tripCircuitBreaker(nowMs: number = Date.now()): void {
  circuitOpenUntilMs = nowMs + CIRCUIT_BREAKER_MS;
}

export function resetRateLimitsForTests(): void {
  userTimestamps.clear();
  circuitOpenUntilMs = 0;
}
