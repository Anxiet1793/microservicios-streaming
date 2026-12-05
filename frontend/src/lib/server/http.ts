import "server-only";
import { config } from "./config";
import { logUpstream, requestContext } from "./observability";
export class ServiceError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly retryAfter?: string | null,
  ) {
    super(code);
  }
}
export type Service = "USERS" | "CATALOG" | "PLAYBACK";
export async function upstream(service: Service, path: string, init: RequestInit = {}) {
  const c = config();
  const headers = new Headers(init.headers);
  const correlationId = requestContext.getStore();
  if (correlationId) headers.set("x-correlation-id", correlationId);
  const started = Date.now();
  const method = init.method ?? "GET";
  let response: Response;
  try {
    response = await fetch(c[`${service}_SERVICE_URL`] + path, {
      ...init,
      headers,
      cache: "no-store",
      redirect: "error",
      signal: init.signal ?? AbortSignal.timeout(10000),
    });
  } catch {
    logUpstream(service, path, method, null, started);
    throw new ServiceError(503, "SERVICE_UNAVAILABLE");
  }
  logUpstream(service, path, method, response.status, started);
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ServiceError(
      response.status,
      typeof error.error?.code === "string" ? error.error.code : "SERVICE_UNAVAILABLE",
      response.headers.get("retry-after"),
    );
  }
  return response;
}
