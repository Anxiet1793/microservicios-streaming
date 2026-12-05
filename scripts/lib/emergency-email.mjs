import { readFile } from "node:fs/promises";
import { actionPhases } from "./emergency-analysis.mjs";

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character],
  );

const limaTime = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  dateStyle: "medium",
  timeStyle: "medium",
});

export async function renderEmergencyEmail(evidence, analysis) {
  const date = `${limaTime.format(new Date(evidence.alarmaUtc))} (Lima)`;
  const phases = Object.entries(actionPhases);
  const actions = phases
    .map(([key, label], index) => {
      const { accion, verificar } = analysis.acciones[key];
      return `<tr><td width="34" valign="top" style="padding:13px 9px 13px 0;color:#4338ca;font-weight:bold">${index + 1}</td><td style="padding:11px 0;border-bottom:1px solid #e2e8f0"><strong style="color:#172554">${escapeHtml(label)}</strong><br>${escapeHtml(accion)}<br><span style="font-size:13px;color:#475569">Verifica que: ${escapeHtml(verificar)}</span></td></tr>`;
    })
    .join("");
  const data = {
    date,
    id: evidence.id,
    ok: evidence.http200,
    cut: evidence.solicitudDeCorte,
    cancelled: evidence.canceladas,
    summary: analysis.resumen,
    cause: analysis.causaProbable,
    impact: analysis.impacto,
    route: evidence.ruta,
    probe: evidence.sonda,
    source: analysis.modelo ? `${analysis.fuente} · ${analysis.modelo}` : analysis.fuente,
  };
  const template = await readFile(
    new URL("../templates/emergency-email.html", import.meta.url),
    "utf8",
  );
  const html = template.replace(/\{\{([a-z]+)\}\}/g, (_, name) => {
    if (name === "actions") return actions;
    if (!Object.hasOwn(data, name)) throw new Error("Campo de plantilla desconocido");
    return escapeHtml(data[name]);
  });
  const text = [
    "SIMULACRO | NEVARO",
    `Ejecución ${data.id} · ${date}`,
    `${data.ok} respuestas HTTP 200 · corte en la solicitud ${data.cut} · ${data.cancelled} canceladas`,
    `${data.route} · Sonda TCP ${data.probe}`,
    "",
    data.summary,
    `Causa probable: ${data.cause}`,
    `Impacto: ${data.impact}`,
    "",
    "Cómo actuar ante una alerta real",
    ...phases.map(
      ([key, label], index) =>
        `${index + 1}. ${label} — ${analysis.acciones[key].accion} Verifica que: ${analysis.acciones[key].verificar}`,
    ),
    "",
    `Análisis: ${data.source}`,
  ].join("\n");
  return { html, text };
}
