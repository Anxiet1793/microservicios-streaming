import { AsyncLocalStorage } from "node:async_hooks";

export const requestContext = new AsyncLocalStorage<string>();

export function correlationIdFor(request: Request, fallback: string): string {
  const supplied = request.headers.get("x-correlation-id") ?? "";
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(supplied)
    ? supplied
    : fallback;
}
