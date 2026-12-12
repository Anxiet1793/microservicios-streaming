import { generateKeyPairSync } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

export const endpoint = "/.well-known/jwks.json";
export const limit = 800;
export const alarmCode = "DRILL_SHUTDOWN_THRESHOLD";

// The private entry point runs only as a child owned by the drill.
if (process.send && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = fileURLToPath(new URL("../../users-service/", import.meta.url));
  const require = createRequire(new URL("../../users-service/package.json", import.meta.url));
  const next = require("next");
  const keys = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { format: "pem", type: "pkcs8" },
    publicKeyEncoding: { format: "pem", type: "spki" },
  });
  Object.assign(process.env, {
    NODE_ENV: "production",
    APP_ENV: "test",
    APP_ORIGIN: "http://127.0.0.1",
    DATABASE_URL: "postgresql://127.0.0.1:1/drill",
    JWT_KEY_ID: "nevaro-drill",
    JWT_PRIVATE_KEY: keys.privateKey,
    JWT_PUBLIC_KEY: keys.publicKey,
  });

  const app = next({ dev: false, dir, hostname: "127.0.0.1", quiet: true });
  await app.prepare();
  const handler = app.getRequestHandler();
  let received = 0;
  let closed = false;
  async function stop() {
    if (closed) return;
    closed = true;
    await new Promise((resolve) => server.close(resolve));
    await app.close();
    if (process.connected) process.disconnect();
  }

  const server = createServer((request, response) => {
    if (request.method !== "GET" || request.url !== endpoint) {
      response.writeHead(404).end();
      return;
    }
    received += 1;
    if (received <= limit) {
      void handler(request, response).catch(() => {
        if (!response.headersSent) response.writeHead(500);
        response.end();
      });
      return;
    }
    const detectedAt = new Date().toISOString();
    response
      .writeHead(503, { "Content-Type": "application/json", Connection: "close" })
      .end(JSON.stringify({ code: alarmCode, received }));
    if (received === limit + 1) {
      process.send({ type: "threshold", received, detectedAt });
      void stop().catch(() => {
        process.exitCode = 1;
        if (process.connected) process.disconnect();
      });
    }
  });
  process.once("disconnect", () => void stop());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  process.send({ type: "ready", port: server.address().port });
}
