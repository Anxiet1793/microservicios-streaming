import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { POST } from "../../src/app/api/bff/[...path]/route";

vi.mock("server-only", () => ({}));
vi.mock("../../src/lib/server/session", async () => {
  const { upstream } = await import("../../src/lib/server/http");
  return {
    currentUser: async () => ({ role: "USER" }),
    authorized: upstream,
  };
});

const observed = new Map<string, string>();
const downstream = createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const { tituloId } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const correlationId = request.headers["x-correlation-id"];
  if (typeof correlationId === "string")
    observed.set(tituloId, `${request.method} ${request.url} ${correlationId}`);
  response.writeHead(404, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ error: { code: "TITLE_NOT_FOUND" } }));
});

beforeAll(async () => {
  await new Promise<void>((resolve) => downstream.listen(0, "127.0.0.1", resolve));
});
afterAll(async () => {
  downstream.closeAllConnections();
  await new Promise<void>((resolve) => downstream.close(() => resolve()));
});
afterEach(() => vi.unstubAllEnvs());

it("correlates concurrent requests with their own destination and response", async () => {
  const address = downstream.address();
  if (!address || typeof address === "string") throw new Error("Missing test HTTP address");
  vi.stubEnv("PLAYBACK_SERVICE_URL", `http://127.0.0.1:${address.port}`);
  vi.stubEnv("SESSION_SECRET", "0".repeat(64));
  const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
  const incoming = randomUUID();
  const titleIds = [`ttl_${randomUUID()}`, `ttl_${randomUUID()}`];
  const responses = await Promise.all(
    titleIds.map((tituloId) =>
      POST(
        new Request("http://localhost/api/bff/sessions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-nevaro-request": "1",
            "x-correlation-id": incoming,
          },
          body: JSON.stringify({ tituloId }),
        }),
        { params: Promise.resolve({ path: ["sessions"] }) },
      ),
    ),
  );
  const ids = responses.map((response) => response.headers.get("x-correlation-id"));
  expect(new Set(ids).size).toBe(2);
  for (const [index, response] of responses.entries()) {
    const correlationId = ids[index];
    expect(correlationId).toMatch(/^[0-9a-f-]{36}$/);
    expect(correlationId).not.toBe(incoming);
    expect(observed.get(titleIds[index]!)).toBe(`POST /api/v1/playback/sessions ${correlationId}`);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: "TITLE_NOT_FOUND", requestId: correlationId },
    });
    expect(log.mock.calls.map(([entry]) => JSON.parse(entry))).toContainEqual(
      expect.objectContaining({
        event: "upstream_response",
        targetService: "PLAYBACK",
        endpoint: "/api/v1/playback/sessions",
        correlationId,
        statusCode: 404,
      }),
    );
  }
});
