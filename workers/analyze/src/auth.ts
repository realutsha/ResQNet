/**
 * Firebase ID Token Verification (RS256 via Google JWKS + WebCrypto)
 * and Authoritative Firestore Coordinator Role Check.
 *
 * Zero external dependencies; executes in <2ms CPU on Cloudflare Workers.
 */
import { VerifiedFirebaseToken } from "./types";

const JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

export interface JwkKey {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
  n: string;
  e: string;
}

interface JwksCache {
  keys: Map<string, CryptoKey>;
  expiresAtMs: number;
}

let jwksCache: JwksCache | null = null;

function base64UrlToUint8Array(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + "=".repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const bytes = base64UrlToUint8Array(segment);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text) as T;
}

export async function getPublicKeys(fetchFn: typeof fetch = fetch): Promise<Map<string, CryptoKey>> {
  const now = Date.now();
  if (jwksCache && jwksCache.expiresAtMs > now) {
    return jwksCache.keys;
  }

  const resp = await fetchFn(JWKS_URL);
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase JWKS: HTTP ${resp.status}`);
  }

  const cacheControl = resp.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;

  const body = (await resp.json()) as { keys?: JwkKey[] };
  const keyMap = new Map<string, CryptoKey>();

  for (const jwk of body.keys ?? []) {
    if (jwk.kty === "RSA" && jwk.kid) {
      const cryptoKey = await crypto.subtle.importKey(
        "jwk",
        jwk,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"]
      );
      keyMap.set(jwk.kid, cryptoKey);
    }
  }

  jwksCache = {
    keys: keyMap,
    expiresAtMs: now + Math.max(60_000, maxAgeMs),
  };

  return keyMap;
}

export function clearJwksCacheForTests(): void {
  jwksCache = null;
}

export class AuthError extends Error {
  public readonly status: 401 | 403;
  public readonly code: string;

  constructor(status: 401 | 403, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function verifyFirebaseIdToken(
  authHeader: string | null,
  projectId: string,
  fetchFn: typeof fetch = fetch,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): Promise<VerifiedFirebaseToken> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AuthError(401, "AUTH_MISSING", "Missing or malformed Authorization header.");
  }

  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new AuthError(401, "AUTH_INVALID_FORMAT", "Invalid JWT structure.");
  }

  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try {
    header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(parts[0]);
    payload = decodeBase64UrlJson<Record<string, unknown>>(parts[1]);
  } catch {
    throw new AuthError(401, "AUTH_DECODE_FAILED", "Unable to decode token.");
  }

  if (header.alg !== "RS256" || !header.kid) {
    throw new AuthError(401, "AUTH_INVALID_ALG", "Unsupported token algorithm or missing kid.");
  }

  const keys = await getPublicKeys(fetchFn);
  const key = keys.get(header.kid);
  if (!key) {
    throw new AuthError(401, "AUTH_UNKNOWN_KID", "Unknown signing key.");
  }

  const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const signature = base64UrlToUint8Array(parts[2]);
  const verified = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    signature.buffer as ArrayBuffer,
    signingInput
  );

  if (!verified) {
    throw new AuthError(401, "AUTH_INVALID_SIGNATURE", "Token signature verification failed.");
  }

  const expectedIss = `https://securetoken.google.com/${projectId}`;
  if (payload.iss !== expectedIss) {
    throw new AuthError(401, "AUTH_INVALID_ISS", "Invalid token issuer.");
  }
  if (payload.aud !== projectId) {
    throw new AuthError(401, "AUTH_INVALID_AUD", "Invalid token audience.");
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSeconds) {
    throw new AuthError(401, "AUTH_EXPIRED", "Token has expired.");
  }
  if (typeof payload.iat !== "number" || payload.iat > nowSeconds + 60) {
    throw new AuthError(401, "AUTH_INVALID_IAT", "Invalid token issued-at time.");
  }
  if (
    payload.auth_time !== undefined &&
    (typeof payload.auth_time !== "number" || payload.auth_time > nowSeconds + 60)
  ) {
    throw new AuthError(401, "AUTH_INVALID_AUTH_TIME", "Invalid token auth_time claim.");
  }
  if (typeof payload.sub !== "string" || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new AuthError(401, "AUTH_INVALID_SUB", "Invalid token subject.");
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === "string" ? payload.email : undefined,
    iss: payload.iss,
    aud: payload.aud,
    exp: payload.exp,
  };
}

/**
 * Verifies coordinator role against authoritative Cloud Firestore /users/{uid}
 * using the caller's verified Firebase ID token.
 */
export async function verifyCoordinatorRole(
  uid: string,
  bearerToken: string,
  projectId: string,
  fetchFn: typeof fetch = fetch
): Promise<void> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/users/${encodeURIComponent(uid)}`;

  const resp = await fetchFn(url, {
    method: "GET",
    headers: {
      Authorization: bearerToken,
    },
  });

  if (resp.status === 401) {
    throw new AuthError(401, "AUTH_REVOKED", "Firebase session is invalid or revoked.");
  }
  if (!resp.ok) {
    throw new AuthError(403, "ROLE_UNVERIFIED", "Coordinator role verification failed.");
  }

  const doc = (await resp.json()) as {
    fields?: {
      role?: { stringValue?: string };
      uid?: { stringValue?: string };
    };
  };

  const role = doc.fields?.role?.stringValue;
  const docUid = doc.fields?.uid?.stringValue;

  if (role !== "coordinator" || (docUid && docUid !== uid)) {
    throw new AuthError(
      403,
      "FORBIDDEN_NOT_COORDINATOR",
      "Coordinator privileges are required for AI analysis."
    );
  }
}
