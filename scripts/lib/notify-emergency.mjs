import { randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import {
  enqueueKurakaEmail,
  kurakaMailConfig,
  mailIdPattern,
  prepareKurakaEmail,
} from "./kuraka-mail.mjs";

const jsonFile = (folder, name) => new URL(`${name}.json`, folder);

async function readRecord(file) {
  const text = await readFile(file, "utf8").catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  return text === null ? null : JSON.parse(text);
}

async function submit(folder, config, request, transport) {
  const receiptFile = jsonFile(folder, "kuraka-mail-acuse");
  const receipt = await enqueueKurakaEmail(config, request.key, request.payload, transport);
  const tempFile = jsonFile(folder, `kuraka-mail-acuse-${randomUUID()}.tmp`);
  try {
    await writeFile(tempFile, JSON.stringify(receipt) + "\n", {
      flag: "wx",
      mode: 0o600,
      flush: true,
    });
    await rename(tempFile, receiptFile);
  } finally {
    await rm(tempFile, { force: true });
  }
  return receipt;
}

export async function notifyEmergency(
  folder,
  runId,
  subject,
  message,
  { env = process.env, ...transport } = {},
) {
  const recipient = env.KURAKA_MAIL_RECIPIENT?.trim() || env.KURAKA_MAIL_TEST_RECIPIENT?.trim();
  if (!recipient && !env.KURAKA_MAIL_BASE_URL && !env.KURAKA_MAIL_TOKEN) return null;
  const config = kurakaMailConfig(env);
  if (!mailIdPattern.test(runId)) throw new Error("Identificador de simulacro inválido.");
  const request = {
    key: runId,
    origin: config.origin,
    createdAt: Date.now(),
    payload: prepareKurakaEmail({ recipient, subject, content: message.text, html: message.html }),
  };
  await writeFile(jsonFile(folder, "kuraka-mail-solicitud"), JSON.stringify(request) + "\n", {
    flag: "wx",
    mode: 0o600,
    flush: true,
  });
  return submit(folder, config, request, transport);
}

export async function retryEmergencyEmail(folder, runId, { env = process.env, ...transport } = {}) {
  const config = kurakaMailConfig(env);
  const request = await readRecord(jsonFile(folder, "kuraka-mail-solicitud"));
  if (!mailIdPattern.test(runId) || request?.key !== runId || request.origin !== config.origin)
    throw new Error("No hay una solicitud guardada para este simulacro y entorno de Kuraka Mail.");
  const previous = await readRecord(jsonFile(folder, "kuraka-mail-acuse"));
  if (previous) return previous;
  if (
    !Number.isFinite(request.createdAt) ||
    Date.now() - request.createdAt >= 30 * 24 * 60 * 60 * 1000
  )
    throw new Error("Terminó la ventana de idempotencia de Kuraka Mail para esta solicitud.");
  return submit(folder, config, request, transport);
}
