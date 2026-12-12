import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout } from "node:timers/promises";
import { call, json, serviceUrls } from "./lib/stack-http.mjs";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const services = [
  "frontend",
  "users-service",
  "playback-service",
  "catalog-service",
  "playback-events",
];
const urls = serviceUrls();
const since = new Date().toISOString();
const route = "/api/bff/sessions";
const report = new URL("../.verification/stack-distributed.json", import.meta.url);
const logEvents = new Set(["http_request", "upstream_response", "playback_event_consumed"]);
const traceFields = [
  "timestamp",
  "service",
  "event",
  "requestId",
  "correlationId",
  "targetService",
  "method",
  "operation",
  "endpoint",
  "action",
  "status",
  "statusCode",
  "errorCode",
  "durationMs",
  "eventId",
  "eventType",
  "occurredAt",
  "deliveredAt",
];

function compose(...args) {
  try {
    return execFileSync("docker", ["compose", ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 15000,
      maxBuffer: 8 * 1024 * 1024,
    });
  } catch (error) {
    throw new Error(`Docker Compose ${args[0]} falló (código ${error.status ?? "indisponible"})`);
  }
}

function logs(correlationId) {
  return compose("logs", "--no-color", "--no-log-prefix", "--since", since, ...services)
    .split(/\r?\n/)
    .flatMap((line) => {
      try {
        const entry = JSON.parse(line);
        return entry?.correlationId === correlationId &&
          typeof entry.timestamp === "string" &&
          logEvents.has(entry.event) &&
          services.includes(entry.service === "nevaro" ? "frontend" : entry.service)
          ? [
              Object.fromEntries(
                traceFields
                  .filter((key) => Object.hasOwn(entry, key))
                  .map((key) => [key, entry[key]]),
              ),
            ]
          : [];
      } catch {
        return [];
      }
    })
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

function delivery(correlationId) {
  assert.match(correlationId, uuid);
  const query = `
    const d = db.getSiblingDB("playback_service");
    const row = d.outbox_events.findOne({correlationId: ${JSON.stringify(correlationId)}});
    const total = row && d.playback_event_totals.findOne({_id: row.tituloId + ":" + row.eventType});
    print(JSON.stringify(row ? {
      eventId: row.eventId, eventType: row.eventType, correlationId: row.correlationId,
      deliveryStatus: row.deliveryStatus, occurredAt: row.occurredAt, deliveredAt: row.deliveredAt,
      projectedTotal: total?.total
    } : null));
  `;
  return JSON.parse(
    compose("exec", "-T", "playback-mongodb", "mongosh", "--quiet", "--eval", query),
  );
}

async function publishedMovie() {
  const page = await json(urls.catalog, "/api/v1/catalog?status=2&type=1&limit=100");
  for (const entry of page.data) {
    const detail = await json(urls.catalog, `/api/v1/catalog/${entry.tituloId}`);
    if (detail.playbackReference?.assetId?.startsWith("ast_")) return entry.tituloId;
  }
  throw new Error("El stack necesita una película demo publicada con un MP4 cargado");
}

async function startSession(tituloId, cookie, expected) {
  const incomingId = randomUUID();
  const sentAt = new Date().toISOString();
  const response = await call(urls.frontend, route, {
    method: "POST",
    headers: { "x-nevaro-request": "1", "x-correlation-id": incomingId, Cookie: cookie },
    body: { tituloId },
    expected,
  });
  const correlationId = response.headers.get("x-correlation-id");
  assert.match(correlationId ?? "", uuid);
  assert.notEqual(correlationId, incomingId, "El BFF debe crear el ID de correlación");
  const body = await response.json();
  const received = { timestamp: new Date().toISOString(), status: response.status };
  if (expected === 201) {
    assert.match(body.session?.sessionId ?? "", /^ses_/);
    assert.equal(body.session.tituloId, tituloId);
    received.sessionId = body.session.sessionId;
  } else {
    assert.equal(body.error?.code, "TITLE_NOT_FOUND");
    assert.equal(body.error.requestId, correlationId);
    received.errorCode = body.error.code;
  }
  return { correlationId, sent: { timestamp: sentAt, method: "POST", route, tituloId }, received };
}

function verifyTrace(trace, status) {
  const request = (service, code) =>
    trace.some(
      (entry) =>
        entry.event === "http_request" &&
        entry.service === service &&
        (entry.statusCode ?? entry.status) === code,
    );
  assert.ok(request("users-service", 200), "Falta Users 200 en la traza");
  assert.ok(request("catalog-service", status === 201 ? 200 : 404), "Falta Catalog en la traza");
  assert.ok(request("playback-service", status), "Falta Playback en la traza");
  assert.ok(request("nevaro", status), "Falta BFF en la traza");
  assert.ok(
    trace.some(
      (entry) =>
        entry.event === "upstream_response" &&
        entry.service === "nevaro" &&
        entry.targetService === "PLAYBACK" &&
        entry.endpoint === "/api/v1/playback/sessions" &&
        entry.statusCode === status,
    ),
    "Falta el destino del gateway",
  );
  assert.ok(
    trace.some(
      (entry) =>
        entry.event === "upstream_response" &&
        entry.service === "playback-service" &&
        entry.targetService === "CATALOG" &&
        entry.statusCode === (status === 201 ? 200 : 404),
    ),
    "Falta la llamada de Playback a Catalog",
  );
}

async function verify() {
  compose("ps", "--status", "running", "--services");
  const tituloId = await publishedMovie();
  const email = `audit-${randomUUID()}@example.test`;
  const password = `Audit-${randomUUID()}`;
  const loginInput = { email, password };
  const post = { method: "POST", headers: { "x-nevaro-request": "1" } };
  await call(urls.frontend, "/api/bff/auth/register", {
    ...post,
    body: { ...loginInput, displayName: "Auditoría distribuida" },
    expected: 201,
  });
  const login = await call(urls.frontend, "/api/bff/auth/login", { ...post, body: loginInput });
  const cookie = login.headers
    .getSetCookie()
    .find((entry) => entry.startsWith("nevaro_session="))
    ?.split(";")[0];
  assert.ok(cookie, "El BFF debe dar una sesión web");

  try {
    const success = await startSession(tituloId, cookie, 201);
    const anomaly = await startSession(`ttl_${randomUUID()}`, cookie, 404);
    let receipt;
    let successTrace;
    let consumed;
    const deadline = Date.now() + 25000;
    do {
      receipt = delivery(success.correlationId);
      successTrace = logs(success.correlationId);
      consumed = successTrace.find(
        (entry) => entry.event === "playback_event_consumed" && entry.eventId === receipt?.eventId,
      );
      if (receipt?.deliveryStatus === "DELIVERED" && consumed) break;
      await setTimeout(1000);
    } while (Date.now() < deadline);
    assert.equal(receipt?.deliveryStatus, "DELIVERED");
    assert.equal(receipt?.eventType, "PLAYBACK_STARTED");
    assert.ok(receipt?.projectedTotal >= 1 && consumed, "Falta consumo y proyección");
    verifyTrace(successTrace, 201);

    const anomalyTrace = logs(anomaly.correlationId);
    verifyTrace(anomalyTrace, 404);
    assert.ok(
      anomalyTrace.some(
        (entry) =>
          entry.service === "catalog-service" && entry.errorCode === "CATALOG_TITLE_NOT_FOUND",
      ),
    );
    assert.ok(
      anomalyTrace.some(
        (entry) => entry.service === "playback-service" && entry.errorCode === "TITLE_NOT_FOUND",
      ),
    );
    assert.equal(delivery(anomaly.correlationId), null);

    mkdirSync(new URL(".", report), { recursive: true });
    writeFileSync(
      report,
      JSON.stringify(
        {
          verifiedAt: new Date().toISOString(),
          gateway: { ...success, trace: successTrace },
          event: receipt,
          diagnosis: {
            ...anomaly,
            trace: anomalyTrace,
            hypothesis: "El título pedido no está disponible en Catalog",
            evidence:
              "Users autorizó la solicitud. Catalog respondió 404 con CATALOG_TITLE_NOT_FOUND. Playback devolvió TITLE_NOT_FOUND y el BFF conservó el HTTP 404.",
            cause: "El título de la solicitud se generó para esta prueba y no existe en Catalog.",
          },
        },
        null,
        2,
      ) + "\n",
    );
    console.log(
      "R09, R10, R14 y R15 verificados. Evidencia en .verification/stack-distributed.json",
    );
  } finally {
    await call(urls.frontend, "/api/bff/auth/logout", {
      ...post,
      headers: { ...post.headers, Cookie: cookie },
    });
  }
}

await verify().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
