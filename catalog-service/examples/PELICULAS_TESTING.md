# Películas ficticias para testing y demostración visual

El archivo [peliculas.testing.json](peliculas.testing.json) contiene **16 películas inventadas**. Títulos, sinopsis, reparto, dirección, años, idiomas y duraciones son datos sintéticos. Las ilustraciones vectoriales se crearon para este proyecto: no dependen de una API de imágenes, de fotografías remotas ni de pósteres comerciales.

## Qué se entrega

- Payload `{ "items": [...] }` compatible con el esquema actual de `POST /api/v1/catalog/bulk`.
- 16 pósteres SVG de 600 × 900 y 16 fondos SVG de 1600 × 900. Son editables y escalables.
- Copias PNG de las 32 imágenes y una lámina `mosaico.png` para compartir o usar en diapositivas.
- Galería HTML independiente para revisar el material sin importar registros ni conectarse a una base.

Las imágenes y la galería están en `frontend/public/testing/peliculas/`. Abre `index.html` directamente, o visita `http://localhost:8080/testing/peliculas/index.html` con el frontend del stack actualizado. En desarrollo local, usa el puerto 3003. El Dockerfile copia ahora `public` a la imagen final; una imagen Docker anterior necesita reconstruirse:

```sh
docker compose up --build -d frontend
```

La galería es una vista de fixtures; no sustituye las pantallas del producto ni afirma que estas películas ya estén importadas.

## Uso del JSON y límite de reproducción

Los `assetId` son **referencias ficticias**. No existen videos asociados. El JSON sirve para validación de fichas, búsqueda, filtros y diseño. No atribuye películas comerciales ni proporciona películas completas.

El contrato exige una referencia de reproducción para cada película, por eso no se usó `null`. Catálogo valida la estructura de esa referencia; Playback comprueba después que el asset exista. No se relajó ninguna regla del dominio para crear el fixture.

Para una demostración de reproducción, sube primero un MP4 sintético con una cuenta ADMIN mediante Playback y reemplaza `playbackReference.assetId` y `manifestKey` por la referencia real **antes de importar**. Por ejemplo, el formato de manifestKey actual es `asset:ast_<UUID>`. Puedes asociar todas las fichas al mismo clip si explicas que es un recurso de prueba compartido; las duraciones editoriales siguen siendo ficticias y la duración real del reproductor será la del clip.

Usa una clave de importación distinta para esa variante, por ejemplo `nevaro:testing:clip-v1:<assetId>:<slug>`. Repetir una importación idéntica no duplica títulos; cambiar el contenido con la misma `importKey` genera conflicto. El endpoint PATCH de ficha no modifica `playbackReference`.

Ejemplo de importación en el stack local con un JWT ADMIN vigente guardado únicamente en una variable de entorno:

```powershell
curl.exe -X POST "http://localhost:8082/api/v1/catalog/bulk" `
  -H "Authorization: Bearer $env:ADMIN_ACCESS_TOKEN" `
  -H "Content-Type: application/json" `
  --data-binary "@catalog-service/examples/peliculas.testing.json"
```

Revisa `success`, `summary` y cada elemento de `results`, no solo el código HTTP: bulk admite resultados parciales. Esta instrucción importa la versión con referencias ficticias; sustituye el archivo por tu variante con assets reales si necesitas reproducir.

El servicio asigna los `tituloId` y fechas; por eso no aparecen inventados en el payload de alta. Cada título empieza en `REGISTRADO` (1). El frontend público muestra `PUBLICADO` (2), por lo que un ADMIN debe publicar cada título por el endpoint existente o el panel administrativo, después de preparar su referencia válida:

```powershell
$body = '{"publicationStatusId":2}'
Invoke-RestMethod -Method Patch `
  -Uri "http://localhost:8082/api/v1/catalog/<tituloId-real>/publication-status" `
  -Headers @{Authorization="Bearer $env:ADMIN_ACCESS_TOKEN"} `
  -ContentType "application/json" -Body $body
```

No se importaron ni publicaron registros automáticamente al generar estos archivos. Se conserva el aislamiento: no se escribe directamente en MongoDB ni se guarda metadata de Catálogo en Users.

## Convenciones reales del contrato

`typeId: 1` significa película. Géneros, idiomas y clasificación usan los IDs de `src/modules/catalog/domain/models.ts`; sus nombres se calculan al responder. No se agregaron campos como `rating`, `trailerUrl` o `featured` que el esquema estricto actual rechazaría.

Las URLs del JSON apuntan por defecto a `http://localhost:8080/testing/peliculas/`. Para usar otro origen, regenera desde la raíz con Node 24:

```powershell
$env:TEST_IMAGES_ORIGIN = "http://localhost:3003"
node scripts/generate-testing-movies.mjs
Remove-Item Env:TEST_IMAGES_ORIGIN
```

El generador reproduce el JSON, las fuentes SVG y la galería sin red ni bases de datos. Las exportaciones PNG son copias auxiliares; el catálogo usa los SVG para no depender de un conversor al regenerar. La política de imágenes actual del frontend admite estos recursos del mismo origen.

Después de regenerar, aplica el formateador existente a la galería y ambos JSON. No se necesita instalar nuevas dependencias de producción.
