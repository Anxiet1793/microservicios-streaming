import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { unlinkSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function buildEmergencyMessage(user, subject, { html, text }) {
  if (/[\r\n]/.test(subject)) throw new Error("Asunto de correo inválido");
  const boundary = `nevaro-${randomUUID()}`;
  const mimePart = (type, content) => [
    `--${boundary}`,
    `Content-Type: ${type}; charset=UTF-8`,
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(content)
      .toString("base64")
      .match(/.{1,76}/g)
      .join("\r\n"),
  ];
  return [
    `From: ${user}`,
    `To: ${user}`,
    `Date: ${new Date().toUTCString()}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    ...mimePart("text/plain", text),
    ...mimePart("text/html", html),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

export function notifyEmergency(folder, subject, message, env = process.env) {
  const user = env.NEVARO_DRILL_SMTP_USER;
  const password = env.NEVARO_DRILL_SMTP_APP_PASSWORD?.replaceAll(" ", "");
  if (!user && !password) return "sin configurar";
  if (!/^[\w.+-]+@gmail\.com$/i.test(user ?? "") || !/^[a-z0-9]{16}$/i.test(password ?? ""))
    throw new Error("Configuración SMTP del simulacro incompleta o inválida");

  const messageFile = fileURLToPath(new URL("mensaje-temporal.eml", folder));
  writeFileSync(messageFile, buildEmergencyMessage(user, subject, message), {
    flag: "wx",
    mode: 0o600,
  });
  try {
    const curlEnv = Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !name.startsWith("NEVARO_DRILL_")),
    );
    const result = spawnSync(
      "curl",
      [
        "-q",
        "--config",
        "-",
        "--silent",
        "--max-time",
        "20",
        "--url",
        "smtps://smtp.gmail.com:465",
        "--mail-from",
        user,
        "--mail-rcpt",
        user,
        "--upload-file",
        messageFile,
      ],
      {
        env: curlEnv,
        input: `user = "${user}:${password}"\n`,
        stdio: ["pipe", "ignore", "ignore"],
        timeout: 22000,
        windowsHide: true,
      },
    );
    if ([5, 6, 7].includes(result.status))
      throw new Error("No se pudo conectar con Gmail por SMTP");
    if (result.status === 67) throw new Error("Gmail rechazó las credenciales SMTP");
    if (result.status !== 0) throw new Error("Gmail no confirmó la entrega por SMTP");
    return "aceptado por Gmail";
  } finally {
    unlinkSync(messageFile);
  }
}
