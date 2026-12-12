import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { enqueueKurakaEmail, kurakaMailConfig, prepareKurakaEmail } from "../lib/kuraka-mail.mjs";
import { notifyEmergency, retryEmergencyEmail } from "../lib/notify-emergency.mjs";

const env = {
  KURAKA_MAIL_BASE_URL: "https://mail.example.test:8443",
  KURAKA_MAIL_TOKEN: "nevaro.fake-secret",
  KURAKA_MAIL_RECIPIENT: "demo@example.test",
};
const receipt = { id: randomUUID(), status: "queued", state: 1 };
const queued = () => Response.json(receipt, { status: 202 });
const content = "Se confirmó el apagado.\nRevisa el informe.";
const html =
  '<!doctype html><html lang="es"><head><title>Simulacro</title></head><body><p style="color: #172554">Se confirmó el apagado.</p></body></html>';

test("sends the same HTTPS request after timeout and honors Retry-After", async () => {
  const key = randomUUID();
  const payload = prepareKurakaEmail({
    recipient: "demo@example.test",
    subject: "Simulacro",
    content,
    html,
  });
  let calls = 0;
  const waits = [];
  assert.deepEqual(
    await enqueueKurakaEmail(kurakaMailConfig(env), key, payload, {
      sleep: async (time) => {
        waits.push(time);
      },
      fetcher: async (url, options) => {
        assert.equal(url.href, "https://mail.example.test:8443/v1/emails");
        assert.equal(options.method, "POST");
        assert.equal(options.redirect, "error");
        assert.equal(options.headers.Authorization, "Bearer nevaro.fake-secret");
        assert.equal(options.headers["Content-Type"], "application/json");
        assert.equal(options.headers["Idempotency-Key"], key);
        assert.equal(options.body, payload);
        assert.deepEqual(JSON.parse(options.body), {
          recipient: "demo@example.test",
          subject: "Simulacro",
          content,
          html,
        });
        calls++;
        if (calls === 1) throw new Error("network error");
        if (calls === 2)
          return new Response(null, { status: 429, headers: { "Retry-After": "2" } });
        return queued();
      },
    }),
    receipt,
  );
  assert.equal(calls, 3);
  assert.deepEqual(waits, [500, 2000]);
});

test("rejects insecure settings, oversized payloads and malformed receipts", async () => {
  assert.throws(() =>
    kurakaMailConfig({ ...env, KURAKA_MAIL_BASE_URL: "http://mail.example.test" }),
  );
  assert.throws(() =>
    kurakaMailConfig({ ...env, KURAKA_MAIL_BASE_URL: "https://mail.example.test/v1" }),
  );
  assert.throws(
    () =>
      prepareKurakaEmail({
        recipient: "demo@example.test",
        subject: "Test",
        content: "水".repeat(6000),
      }),
    /16 KiB/,
  );
  const config = kurakaMailConfig(env);
  const payload = prepareKurakaEmail({ recipient: "demo@example.test", subject: "Test", content });
  await assert.rejects(
    enqueueKurakaEmail(config, randomUUID(), payload, {
      fetcher: async () => Response.json({ ...receipt, status: "bad" }, { status: 202 }),
    }),
    /acuse de registro inválido/,
  );
  await assert.rejects(
    enqueueKurakaEmail(config, randomUUID(), payload, {
      fetcher: async () => new Response("private provider error", { status: 403 }),
    }),
    { message: "Kuraka Mail devolvió HTTP 403." },
  );
});

test("persists the request before sending and recovers it without a new idempotency key", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "nevaro-kuraka-"));
  t.after(() => rm(directory, { force: true, recursive: true }));
  const folder = pathToFileURL(directory + sep);
  const key = randomUUID();
  let originalPayload;
  const requestFile = new URL("kuraka-mail-solicitud.json", folder);
  await assert.rejects(
    notifyEmergency(
      folder,
      key,
      "Simulacro",
      { text: content, html },
      {
        env,
        fetcher: async (_url, options) => {
          const saved = await readFile(requestFile, "utf8");
          assert.ok(!saved.includes(env.KURAKA_MAIL_TOKEN));
          assert.equal(JSON.parse(saved).key, options.headers["Idempotency-Key"]);
          assert.equal(JSON.parse(saved).payload, options.body);
          assert.deepEqual(JSON.parse(options.body), {
            recipient: env.KURAKA_MAIL_RECIPIENT,
            subject: "Simulacro",
            content,
            html,
          });
          originalPayload = options.body;
          return new Response(null, { status: 429, headers: { "Retry-After": "60" } });
        },
      },
    ),
    /HTTP 429 \(reintenta en 60 s\)/,
  );
  await assert.rejects(
    retryEmergencyEmail(folder, key, {
      env: { ...env, KURAKA_MAIL_BASE_URL: "https://other.example.test" },
    }),
    /No hay una solicitud guardada/,
  );
  assert.deepEqual(
    await retryEmergencyEmail(folder, key, {
      env,
      fetcher: async (_url, options) => {
        assert.equal(options.headers["Idempotency-Key"], key);
        assert.equal(options.body, originalPayload);
        return queued();
      },
    }),
    receipt,
  );
  assert.deepEqual(
    await retryEmergencyEmail(folder, key, {
      env,
      fetcher: async () => assert.fail("The stored receipt should prevent another POST"),
    }),
    receipt,
  );
});
