import assert from "node:assert/strict";
import test from "node:test";
import { analyzeEmergency, localEmergencyAnalysis } from "../lib/emergency-analysis.mjs";
import { renderEmergencyEmail } from "../lib/emergency-email.mjs";
import { buildEmergencyMessage } from "../lib/notify-emergency.mjs";

const evidence = {
  id: "simulacro-pruebas",
  http200: 800,
  solicitudDeCorte: 801,
  umbral: 800,
  canceladas: 199,
  alarmaUtc: "2026-12-05T17:00:00Z",
  ruta: "GET /.well-known/jwks.json",
  sonda: "ECONNREFUSED",
};
const { fuente, motivo, ...analysis } = localEmergencyAnalysis(evidence, "Gemini sin configurar");
const env = {
  NEVARO_DRILL_GEMINI_API_KEY: "demo-key",
  NEVARO_DRILL_SMTP_APP_PASSWORD: "local-only",
};
const geminiJson = (value) =>
  Response.json({
    candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(value) }] } }],
  });

test("requests strict Gemini JSON and promotes only a validated response", async () => {
  const report = await analyzeEmergency(evidence, {
    env,
    fetcher: async (url, request) => {
      assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//);
      assert.equal(request.headers["x-goog-api-key"], "demo-key");
      assert.equal(request.redirect, "error");
      assert.ok(!request.body.includes("local-only"));
      const payload = JSON.parse(request.body);
      assert.equal(payload.generationConfig.responseMimeType, "application/json");
      assert.equal(payload.generationConfig.responseJsonSchema.additionalProperties, false);
      assert.deepEqual(JSON.parse(payload.contents[0].parts[0].text), evidence);
      return geminiJson(analysis);
    },
  });
  assert.equal(report.fuente, "Gemini");
  assert.deepEqual(report.acciones, analysis.acciones);
});

test("rejects incomplete Gemini JSON and redacts provider response errors", async () => {
  await assert.rejects(
    analyzeEmergency(evidence, { env, fetcher: async () => geminiJson({ resumen: "Incompleto" }) }),
    /inválido o incompleto/,
  );
  await assert.rejects(
    analyzeEmergency(evidence, {
      env,
      fetcher: async () => new Response("embedded secret in provider error", { status: 403 }),
    }),
    { message: "Gemini devolvió HTTP 403" },
  );
});

test("escapes Gemini text in HTML and creates MIME alternatives", async () => {
  const untrusted = "<img src=x onerror=alert(1)>";
  const message = await renderEmergencyEmail(evidence, { ...analysis, fuente, resumen: untrusted });
  assert.ok(message.html.includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.ok(!message.html.includes(untrusted));
  assert.ok(!message.html.includes("{{"));
  assert.match(
    message.text,
    /800 respuestas HTTP 200 · corte en la solicitud 801 · 199 canceladas/,
  );
  const mime = buildEmergencyMessage("demo@example.test", "NEVARO", message);
  const boundary = /boundary="([^"]+)"/.exec(mime)[1];
  const parts = mime.split(`--${boundary}`);
  const plain = parts[1].split("\r\n\r\n")[1];
  const html = parts[2].split("\r\n\r\n")[1];
  assert.ok(parts[1].includes("Content-Type: text/plain"));
  assert.ok(parts[2].includes("Content-Type: text/html"));
  assert.equal(Buffer.from(plain, "base64").toString(), message.text);
  assert.equal(Buffer.from(html, "base64").toString(), message.html);
});
