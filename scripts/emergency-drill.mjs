import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createConnection } from "node:net";
import { fileURLToPath } from "node:url";
import { endpoint, limit, alarmCode } from "./lib/emergency-drill-target.mjs";
import { mailIdPattern } from "./lib/kuraka-mail.mjs";
import { notifyEmergency, retryEmergencyEmail } from "./lib/notify-emergency.mjs";
import { analyzeEmergency, localEmergencyAnalysis } from "./lib/emergency-analysis.mjs";
import { renderEmergencyEmail } from "./lib/emergency-email.mjs";

const planned = 1000;
const concurrency = 8;
const runFolder = (id) => new URL(`../.verification/emergency/${id}/`, import.meta.url);
const runId = randomUUID();
const folder = runFolder(runId);
const reportFile = new URL("informe-simulacro-nevaro.md", folder);
const manifestFile = new URL("manifiesto-emergencia-nevaro.txt", folder);
const htmlFile = new URL("manifiesto-emergencia-nevaro.html", folder);
const analysisFile = new URL("analisis-incidente.json", folder);
const subject = "[SIMULACRO] NEVARO | Apagado preventivo de API";
const localTime = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  dateStyle: "medium",
  timeStyle: "medium",
});
const now = () => new Date().toISOString();
const state = { launched: 0, codes: {}, latencies: [] };

function verifyPortClosed(port) {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    socket.setTimeout(3000, () => socket.destroy(new Error("La sonda TCP agotó su plazo")));
    socket.once("connect", () => {
      socket.destroy();
      reject(new Error("El puerto sigue abierto tras el apagado"));
    });
    socket.once("error", (error) => {
      if (error.code === "ECONNREFUSED") resolve(error.code);
      else reject(error);
    });
  });
}

async function sendRequest(port, expectedStatus) {
  state.launched += 1;
  const started = performance.now();
  const response = await fetch(`http://127.0.0.1:${port}${endpoint}`, {
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  state.codes[response.status] = (state.codes[response.status] ?? 0) + 1;
  const body = await response.json();
  assert.equal(response.status, expectedStatus, "Estado inesperado de Users");
  if (expectedStatus === 200) {
    assert.equal(body.keys?.[0]?.kid, "nevaro-drill");
    state.latencies.push(performance.now() - started);
  } else {
    assert.equal(body.code, alarmCode);
    assert.equal(body.received, limit + 1);
  }
}

async function drill() {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^(?:NEVARO_DRILL_|KURAKA_MAIL_)/i.test(name)),
  );
  env.NEXT_TELEMETRY_DISABLED = "1";
  const child = fork(fileURLToPath(new URL("./lib/emergency-drill-target.mjs", import.meta.url)), {
    execArgv: [],
    stdio: ["ignore", "ignore", "inherit", "ipc"],
    env,
  });
  let threshold;
  const exited = new Promise((resolve) => {
    child.once("exit", (code, signal) => resolve({ code, signal }));
    child.once("error", () => resolve({ code: null, signal: null }));
  });
  const onMessage = new Promise((resolve, reject) => {
    child.on("message", (message) => {
      if (message.type === "ready") resolve(message.port);
      if (message.type === "threshold") threshold = message;
    });
    exited.then(() => reject(new Error("Users terminó antes de iniciar el simulacro")));
  });
  let timeout;
  try {
    const port = await Promise.race([
      onMessage,
      new Promise((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Users no inició dentro de 30 segundos")),
          30000,
        );
      }),
    ]);
    clearTimeout(timeout);
    state.startedAt = now();
    for (let start = 0; start < limit; start += concurrency) {
      const batchSize = Math.min(concurrency, limit - start);
      const result = await Promise.allSettled(
        Array.from({ length: batchSize }, () => sendRequest(port, 200)),
      );
      const failed = result.find((entry) => entry.status === "rejected");
      if (failed) throw failed.reason;
    }
    await sendRequest(port, 503);
    const exit = await Promise.race([
      exited,
      new Promise((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Users no se apagó dentro de 10 segundos")),
          10000,
        );
      }),
    ]);
    clearTimeout(timeout);
    assert.equal(exit.code, 0, "El proceso Users debe salir por su propio cierre");
    assert.equal(threshold?.received, limit + 1, "La API debe registrar la alarma");
    state.triggeredAt = threshold.detectedAt;
    state.closedAt = now();
    state.probe = await verifyPortClosed(port);
    state.verifiedAt = now();
  } finally {
    clearTimeout(timeout);
    if (child.exitCode === null && child.signalCode === null) child.kill();
  }
}

function renderReport(error, notification, analysis) {
  const successful = !error;
  const sorted = state.latencies.toSorted((a, b) => a - b);
  const p95 = sorted.length ? sorted[Math.ceil(sorted.length * 0.95) - 1].toFixed(1) : "—";
  return [
    "# Informe de simulacro de emergencia NEVARO",
    "",
    `Ejecución \`${runId}\` · ${localTime.format(new Date(state.startedAt ?? now()))} (Lima)`,
    "",
    successful
      ? "**Resultado.** Users se apagó al superar las 800 solicitudes. La sonda TCP posterior confirmó que el puerto quedó cerrado."
      : `**Resultado.** El simulacro no pudo verificarse. ${error.message}`,
    "",
    "| Medición | Resultado |",
    "| --- | ---: |",
    `| Solicitudes programadas | ${planned} |`,
    `| Concurrencia máxima de clientes | ${concurrency} |`,
    `| Solicitudes iniciadas | ${state.launched} |`,
    `| HTTP 200 | ${state.codes[200] ?? 0} |`,
    `| HTTP 503 | ${state.codes[503] ?? 0} |`,
    `| Solicitudes pendientes canceladas | ${planned - state.launched} |`,
    `| Percentil 95 de respuestas HTTP 200 | ${p95} ms |`,
    "",
    "## Línea de tiempo UTC",
    "",
    `- Inicio de solicitudes. ${state.startedAt ?? "Pendiente"}`,
    `- Alarma \`${alarmCode}\`. ${state.triggeredAt ?? "Sin verificar"}`,
    `- Fin del proceso Users. ${state.closedAt ?? "Sin verificar"}`,
    `- Sonda posterior al cierre. ${state.verifiedAt ?? "Sin verificar"} · ${state.probe ?? "Sin resultado"}`,
    "",
    "## Alcance y respuesta",
    "",
    `La prueba ejercitó la API real de Users con \`GET ${endpoint}\` en 127.0.0.1. El umbral cuenta solicitudes acumuladas en esta ejecución. El resultado cubre esta ruta de solo lectura y el apagado de la instancia del simulacro.`,
    "",
    ...(analysis
      ? [
          `Fuente del análisis: ${analysis.fuente}${analysis.modelo ? ` · ${analysis.modelo}` : ""}`,
          ...(analysis.motivo ? [`Estado de Gemini: ${analysis.motivo}.`] : []),
          "El análisis y las acciones están en `analisis-incidente.json` y en el manifiesto.",
          "",
        ]
      : []),
    `Registro en Kuraka Mail. ${notification}.`,
    "",
  ].join("\n");
}

async function runDrill() {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  let failure;
  let analysis;
  let notification = "sin configurar";
  try {
    await drill();
  } catch (error) {
    failure = error;
    console.error(error.message);
    process.exitCode = 1;
  }
  await writeFile(reportFile, renderReport(failure, notification), "utf8");
  if (!failure) {
    const evidence = {
      id: runId,
      ambiente: "simulacro local aislado",
      servicio: "Users",
      ruta: `GET ${endpoint}`,
      umbral: limit,
      solicitudDeCorte: limit + 1,
      programadas: planned,
      enviadas: state.launched,
      http200: state.codes[200],
      http503: state.codes[503],
      canceladas: planned - state.launched,
      alarma: alarmCode,
      alarmaUtc: state.triggeredAt,
      cierreUtc: state.closedAt,
      sonda: state.probe,
    };
    try {
      analysis = await analyzeEmergency(evidence);
    } catch (error) {
      analysis = localEmergencyAnalysis(evidence, error.message);
      if (process.env.NEVARO_DRILL_GEMINI_API_KEY) process.exitCode = 1;
    }
    const message = await renderEmergencyEmail(evidence, analysis);
    await Promise.all([
      writeFile(
        analysisFile,
        JSON.stringify({ evidencia: evidence, analisis: analysis }, null, 2) + "\n",
        "utf8",
      ),
      writeFile(manifestFile, message.text + "\n", "utf8"),
      writeFile(htmlFile, message.html, "utf8"),
    ]);
    try {
      const receipt = await notifyEmergency(folder, runId, subject, message);
      if (receipt) notification = `${receipt.status} · ID ${receipt.id}`;
    } catch (error) {
      notification = error.message;
      process.exitCode = 1;
    }
    await writeFile(reportFile, renderReport(failure, notification, analysis), "utf8");
  }
  console.log(
    JSON.stringify({
      runId,
      successful: !failure,
      planned,
      launched: state.launched,
      codes: state.codes,
      probe: state.probe,
      notification,
      analysisSource: analysis?.fuente,
      geminiStatus: analysis?.motivo,
      report: fileURLToPath(reportFile),
      manifest: failure ? null : fileURLToPath(manifestFile),
      html: failure ? null : fileURLToPath(htmlFile),
      analysis: failure ? null : fileURLToPath(analysisFile),
    }),
  );
}

const args = process.argv.slice(2);
try {
  if (!args.length) await runDrill();
  else if (args.length === 2 && args[0] === "--reintentar-correo" && mailIdPattern.test(args[1]))
    console.log(JSON.stringify(await retryEmergencyEmail(runFolder(args[1]), args[1])));
  else throw new Error("Uso: npm run drill:emergency [-- --reintentar-correo <id-del-simulacro>]");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
