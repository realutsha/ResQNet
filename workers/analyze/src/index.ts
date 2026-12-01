/**
 * ResQNet AI Proxy — Cloudflare Worker Entrypoint
 * Endpoint: POST /api/analyze | GET /health
 */
import { AuthError, verifyCoordinatorRole, verifyFirebaseIdToken } from "./auth";
import { callGeminiFreeTier, UpstreamGeminiError } from "./gemini";
import { InputSanitizationError, sanitizeAndRedactDescription } from "./pii";
import { checkRateLimit, tripCircuitBreaker } from "./rateLimit";
import { SchemaValidationError, validateAndBuildAdvisoryResponse } from "./schema";
import { AnalyzeRequestBody, ProxyErrorResponse, WorkerEnv } from "./types";

const SAFE_UNAVAILABLE_MESSAGE =
  "AI analysis temporarily unavailable. Continue with manual assessment.";

function corsHeaders(origin: string | null, allowedOrigin: string): Record<string, string> {
  const allow =
    origin && (allowedOrigin === "*" || origin === allowedOrigin)
      ? origin
      : allowedOrigin;
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...headers,
    },
  });
}

function errorJson(
  status: number,
  code: string,
  message: string,
  headers: Record<string, string>
): Response {
  const payload: ProxyErrorResponse = { error: true, code, message };
  return jsonResponse(status, payload, headers);
}

export interface WorkerDeps {
  fetchFn?: typeof fetch;
  nowSeconds?: () => number;
  nowMs?: () => number;
}

export async function handleRequest(
  request: Request,
  env: WorkerEnv,
  deps: WorkerDeps = {}
): Promise<Response> {
  const fetchFn = deps.fetchFn ?? fetch;
  const nowSeconds = deps.nowSeconds ?? (() => Math.floor(Date.now() / 1000));
  const nowMs = deps.nowMs ?? (() => Date.now());

  const allowedOrigin = env.ALLOWED_ORIGIN || "http://localhost:5173";
  const headers = corsHeaders(request.headers.get("Origin"), allowedOrigin);
  const url = new URL(request.url);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  if (url.pathname === "/health" && request.method === "GET") {
    return jsonResponse(
      200,
      {
        ok: true,
        service: "resqnet-ai-proxy",
        aiConfigured: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0),
        model: env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      },
      headers
    );
  }

  if (url.pathname !== "/api/analyze" || request.method !== "POST") {
    return errorJson(404, "NOT_FOUND", "Endpoint not found.", headers);
  }

  const projectId = env.FIREBASE_PROJECT_ID || "resqnet-ce2e5";
  const model = env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  // 1 & 2. Verify Firebase ID token & authoritative Firestore coordinator role
  const authHeader = request.headers.get("Authorization");
  let uid: string;
  try {
    const token = await verifyFirebaseIdToken(authHeader, projectId, fetchFn, nowSeconds());
    uid = token.uid;
    await verifyCoordinatorRole(uid, authHeader as string, projectId, fetchFn);
  } catch (err) {
    if (err instanceof AuthError) {
      return errorJson(err.status, err.code, err.message, headers);
    }
    return errorJson(401, "AUTH_ERROR", "Authentication failed.", headers);
  }

  // 3. Rate limit check
  const rl = checkRateLimit(uid, nowMs());
  if (!rl.allowed) {
    return errorJson(429, rl.reason || "RATE_LIMITED", SAFE_UNAVAILABLE_MESSAGE, headers);
  }

  // 4. Parse & validate request body
  let body: AnalyzeRequestBody;
  try {
    const rawBody = await request.text();
    if (rawBody.length > 4096) {
      return errorJson(400, "PAYLOAD_TOO_LARGE", "Request payload exceeds 4KB limit.", headers);
    }
    body = JSON.parse(rawBody) as AnalyzeRequestBody;
  } catch {
    return errorJson(400, "INVALID_JSON", "Malformed JSON request body.", headers);
  }

  if (!body || typeof body.caseId !== "string" || !/^[A-Za-z0-9_-]{3,64}$/.test(body.caseId)) {
    return errorJson(400, "INVALID_CASE_ID", "A valid caseId is required.", headers);
  }

  // 5. Sanitize & redact PII (refuse if uncertain)
  let sanitizedText: string;
  try {
    const res = sanitizeAndRedactDescription(body.description);
    sanitizedText = res.sanitizedText;
  } catch (err) {
    if (err instanceof InputSanitizationError) {
      return errorJson(err.status, err.code, err.message, headers);
    }
    return errorJson(400, "INPUT_ERROR", "Invalid description.", headers);
  }

  // 6. Check server-side secret availability
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return errorJson(503, "AI_NOT_CONFIGURED", SAFE_UNAVAILABLE_MESSAGE, headers);
  }

  // 7 & 8. Call Gemini free tier & validate strict JSON schema
  try {
    const rawAiText = await callGeminiFreeTier(apiKey, model, sanitizedText, fetchFn);
    const validated = validateAndBuildAdvisoryResponse(rawAiText, model);
    return jsonResponse(200, validated, headers);
  } catch (err) {
    if (err instanceof UpstreamGeminiError) {
      if (err.status === 429) {
        tripCircuitBreaker(nowMs());
      }
      return errorJson(err.status, err.code, SAFE_UNAVAILABLE_MESSAGE, headers);
    }
    if (err instanceof SchemaValidationError) {
      return errorJson(502, err.code, SAFE_UNAVAILABLE_MESSAGE, headers);
    }
    return errorJson(503, "AI_UNAVAILABLE", SAFE_UNAVAILABLE_MESSAGE, headers);
  }
}

export default {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleRequest(request, env);
  },
};
