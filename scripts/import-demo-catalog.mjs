/** Carga de demostración por APIs. Nunca accede directamente a una base de datos. */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { json, serviceUrls } from "./lib/stack-http.mjs";

const posterPath = /^posters\/[a-z0-9-]+\.(?:jpg|png|webp)$/;

async function main() {
  if (process.env.DEMO_SEED_ENABLED === "false") {
    console.log("Películas demo omitidas: DEMO_SEED_ENABLED=false.");
    return;
  }
  if (!process.env.SEED_PASSWORD) throw new Error("Falta SEED_PASSWORD.");
  const urls = serviceUrls();
  const state = JSON.parse(
    await readFile(process.env.SEED_STATE_FILE || "/app/public/stack-seed.json", "utf8"),
  );
  if (state.version !== 1 || !/^ast_[0-9a-f-]{36}$/.test(state.assetId || ""))
    throw new Error("Primero debe completarse el seed del clip sintético.");
  const origin = new URL(process.env.FRONTEND_PUBLIC_ORIGIN || "http://localhost:8080");
  if (
    !["http:", "https:"].includes(origin.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname) ||
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash
  )
    throw new Error("El origen de imágenes debe pertenecer a este entorno local.");
  const fixture = JSON.parse(
    (
      await readFile(
        process.env.DEMO_CATALOG_FILE ||
          new URL("../catalog-service/examples/catalogo_peliculas.json", import.meta.url),
        "utf8",
      )
    ).replace(/^\uFEFF/, ""),
  );
  if (!Array.isArray(fixture.items) || !fixture.items.length)
    throw new Error("El catálogo de demostración está vacío o tiene un formato inválido.");
  const originKey = createHash("sha256").update(origin.origin).digest("hex").slice(0, 8);
  const keys = new Set();
  const items = fixture.items.map((item, index) => {
    if (
      item?.typeId !== 1 ||
      typeof item.importKey !== "string" ||
      !/^[a-z0-9][a-z0-9:-]*$/.test(item.importKey) ||
      typeof item.ficha?.posterUrl !== "string" ||
      !posterPath.test(item.ficha.posterUrl)
    )
      throw new Error(`Tipo, clave o ruta de póster inválida en la ficha ${index + 1}.`);
    const importKey = `nevaro:universidad:v2:${state.assetId}:${originKey}:${item.importKey}`;
    if (importKey.length > 160 || keys.has(importKey))
      throw new Error(`Clave de importación inválida o repetida en la ficha ${index + 1}.`);
    keys.add(importKey);
    return {
      importKey,
      typeId: 1,
      ficha: {
        ...item.ficha,
        posterUrl: new URL(`/${item.ficha.posterUrl}`, origin).href,
      },
      playbackReference: {
        providerId: 1,
        assetId: state.assetId,
        manifestKey: `asset:${state.assetId}`,
      },
    };
  });
  const login = await json(urls.users, "/api/v1/auth/login", {
    method: "POST",
    body: { email: "admin@streaming.local", password: process.env.SEED_PASSWORD },
  });
  if (login.user.role !== "ADMIN") throw new Error("Se requiere la cuenta demo ADMIN.");
  const token = login.accessToken;
  const metadata = await json(urls.playback, `/api/v1/media/assets/${state.assetId}`, { token });
  if (metadata.asset?.status !== "READY") throw new Error("El clip demo no está disponible.");
  const imported = await json(urls.catalog, "/api/v1/catalog/bulk", {
    method: "POST",
    token,
    body: { items },
  });
  if (!imported.success || imported.results?.length !== items.length)
    throw new Error("La carga no confirmó todas las películas; revisar estado de las APIs.");
  let published = 0,
    alreadyPublished = 0,
    withdrawn = 0;
  for (const result of imported.results) {
    if (!/^ttl_[0-9a-f-]{36}$/.test(result.tituloId || ""))
      throw new Error("Catálogo no devolvió un identificador válido.");
    const title = await json(urls.catalog, `/api/v1/catalog/${result.tituloId}`);
    if (title.playbackReference?.assetId !== state.assetId)
      throw new Error("La ficha demo no coincide con el clip esperado.");
    if (title.publicationStatusId === 1) {
      await json(urls.catalog, `/api/v1/catalog/${result.tituloId}/publication-status`, {
        method: "PATCH",
        token,
        body: { publicationStatusId: 2 },
      });
      published++;
    } else if (title.publicationStatusId === 2) alreadyPublished++;
    else if (title.publicationStatusId === 3) withdrawn++;
    else throw new Error("Estado editorial desconocido.");
  }
  console.log(
    JSON.stringify({
      event: "university_demo_catalog_ready",
      received: items.length,
      inserted: imported.summary.inserted,
      duplicates: imported.summary.duplicates,
      published,
      alreadyPublished,
      withdrawn,
      sharedSyntheticClip: true,
    }),
  );
}
try {
  await main();
} catch (error) {
  console.error(error?.message || "No se pudo cargar el catálogo demo.");
  process.exitCode = 1;
}
