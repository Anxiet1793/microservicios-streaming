import { AsyncLocalStorage } from "node:async_hooks";

export const requestContext = new AsyncLocalStorage<string>();

export function logUpstream(
  service: string,
  path: string,
  method: string,
  statusCode: number | null,
  started: number,
) {
  const correlationId = requestContext.getStore();
  if (!correlationId) return;
  console.info(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      service: "nevaro",
      event: "upstream_response",
      correlationId,
      targetService: service,
      endpoint: path.split("?")[0]?.replace(/\/(ttl|ses|ast)_[^/]+/g, "/:$1Id"),
      method,
      statusCode,
      durationMs: Date.now() - started,
    }),
  );
}
