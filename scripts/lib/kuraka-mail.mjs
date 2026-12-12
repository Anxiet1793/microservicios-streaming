import { setTimeout as delay } from "node:timers/promises";

export const mailIdPattern = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;

const statuses = new Set([
  "queued",
  "sending",
  "retry_scheduled",
  "cancelled",
  "failed",
  "smtp_accepted",
  "uncertain",
  "bounced",
]);

export function kurakaMailConfig(env = process.env) {
  const url = URL.parse(env.KURAKA_MAIL_BASE_URL ?? "");
  const token = env.KURAKA_MAIL_TOKEN;
  if (
    url?.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !/^[\w-]+\.[\w-]+$/.test(token ?? "")
  )
    throw new Error("Configura la URL HTTPS de Kuraka Mail y el token del proyecto.");
  return { origin: url.origin, token };
}

export function prepareKurakaEmail({ recipient, subject, content, html, priority }) {
  if (
    typeof recipient !== "string" ||
    recipient.length > 254 ||
    !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(recipient) ||
    typeof subject !== "string" ||
    !subject.trim() ||
    subject.length > 200 ||
    /[\r\n]/.test(subject) ||
    typeof content !== "string" ||
    !content.trim() ||
    content.length > 12000 ||
    (html !== undefined && (typeof html !== "string" || !html.trim())) ||
    (priority !== undefined && (!Number.isInteger(priority) || priority < 1 || priority > 5))
  )
    throw new Error(
      "Destinatario, asunto, contenido, HTML o prioridad inválidos para Kuraka Mail.",
    );
  const payload = JSON.stringify({ recipient, subject, content, html, priority });
  if (Buffer.byteLength(payload) > 16 * 1024)
    throw new Error("La solicitud de Kuraka Mail supera 16 KiB.");
  return payload;
}

export async function enqueueKurakaEmail(
  { origin, token },
  key,
  payload,
  { fetcher = fetch, sleep = delay } = {},
) {
  if (!mailIdPattern.test(key))
    throw new Error("Kuraka Mail exige una clave de idempotencia UUIDv4.");
  const endpoint = new URL("/v1/emails", origin);
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: payload,
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    }).catch(() => null);
    if (response?.status === 202) {
      const receipt = await response.json().catch(() => null);
      if (
        !receipt ||
        typeof receipt.id !== "string" ||
        !mailIdPattern.test(receipt.id) ||
        !statuses.has(receipt.status) ||
        ![1, 2].includes(receipt.state)
      )
        throw new Error("Kuraka Mail devolvió un acuse de registro inválido.");
      return { id: receipt.id, status: receipt.status, state: receipt.state };
    }

    const retryAfter = response?.headers.get("Retry-After");
    const seconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : null;
    await response?.body?.cancel().catch(() => {});
    const retryable = !response || [429, 500, 503].includes(response.status);
    if (!retryable || attempt === 2 || (response?.status === 429 && seconds > 5)) {
      if (!response)
        throw new Error("Kuraka Mail no respondió dentro del plazo o no está accesible.");
      const wait =
        response.status === 429 && Number.isSafeInteger(seconds)
          ? ` (reintenta en ${seconds} s)`
          : "";
      throw new Error(`Kuraka Mail devolvió HTTP ${response.status}${wait}.`);
    }
    await sleep(Math.max(500 * 2 ** attempt, response?.status === 429 ? (seconds ?? 0) * 1000 : 0));
  }
}
