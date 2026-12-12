export interface RequestLog {
  readonly requestId: string;
  readonly correlationId: string;
  readonly errorCode?: string | undefined;
  readonly endpoint: string;
  readonly method: string;
  readonly statusCode: number;
  readonly durationMs: number;
}

export function logRequest(entry: RequestLog): void {
  console.info(
    JSON.stringify({
      level: entry.statusCode >= 500 ? "error" : "info",
      timestamp: new Date().toISOString(),
      service: "catalog-service",
      event: "http_request",
      requestId: entry.requestId,
      correlationId: entry.correlationId,
      errorCode: entry.errorCode,
      endpoint: entry.endpoint,
      method: entry.method,
      statusCode: entry.statusCode,
      durationMs: entry.durationMs,
    }),
  );
}
