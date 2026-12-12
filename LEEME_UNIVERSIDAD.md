# NÉVARO: llevar y desplegar en la computadora de la universidad

Este paquete contiene el código de una revisión de Git, los cuatro proyectos, las dependencias fijadas en lockfiles, Dockerfiles, Compose, migraciones, inicializadores, pruebas y el material de demostración. `MANIFIESTO_UNIVERSIDAD.json` identifica la revisión y la huella SHA-256 de cada archivo incluido.

## Antes de ir

La computadora de la U debe tener **Docker Desktop funcionando con contenedores Linux**, Docker Compose y acceso a Internet. El ZIP no incluye Docker Desktop, WSL ni sus instaladores. Si la institución restringe su instalación o la virtualización, coordinarlo antes con el responsable del laboratorio: un ZIP de la aplicación no puede habilitar esos componentes.

Para este lanzador Windows basta PowerShell y Docker: **no necesitas Node.js, npm, PostgreSQL, MongoDB, MinIO o Git instalados en el host**. Docker descarga las imágenes y construye las aplicaciones. La primera construcción necesita acceso a Docker Hub, npm, Debian, GitHub y módulos de Go; MinIO se compila desde su fuente fijada. Probarlo antes de la clase, sin asumir que la red institucional permitirá todos esos destinos.

Como margen práctico para la demo, conviene una máquina con 16 GB de RAM y unos 20 GB libres; no son mínimos oficiales ni una medición de rendimiento. Estas cifras contemplan imágenes, cachés de build y volúmenes. Evitar extraer y compilar dentro de un pendrive lento o de una carpeta sincronizada.

## Arranque recomendado en Windows

1. Copiar el ZIP a la computadora y **extraerlo**, por ejemplo en `C:\nevaro-u`. No ejecutar scripts desde dentro del ZIP.
2. Abrir Docker Desktop y esperar a que el motor esté listo.
3. Abrir PowerShell dentro de la carpeta que contiene `docker-compose.yml` y ejecutar:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\INICIAR_EN_LA_U.ps1
```

`ExecutionPolicy Bypass` se aplica solo a ese proceso, no cambia la política permanente del equipo. Si la institución bloquea scripts mediante una política administrada, usar los comandos manuales siguientes según lo permita el laboratorio.

El lanzador:

1. Usa Node 24 **dentro de Docker** para generar un `.env` nuevo con contraseñas y claves JWT aleatorias.
2. Conserva ese archivo si ya existe: no cambia secretos detrás de bases persistentes.
3. Construye e inicia frontend, Users/PostgreSQL, Catalog/MongoDB, Playback/MongoDB replica set, MinIO y Redis.
4. Ejecuta migraciones, inicializadores y seeds. Crea las dos cuentas demo y el MP4 sintético de 12 segundos.
5. Importa y publica las 55 fichas del catálogo mediante la API ADMIN. Cada ficha tiene su póster y apunta al mismo clip sintético de prueba.
6. Ejecuta smoke: health, registro/login, restricciones de acceso, sesión BFF, reproducción por rangos y progreso.

Puedes omitir las 55 fichas con `-SinPeliculas` y conservar el seed básico del clip. Repetir la importación con el mismo clip y origen conserva las fichas existentes y respeta las retiradas. Los títulos, sinopsis y duraciones vienen del catálogo adjunto. El reproductor muestra el clip sintético de 12 segundos.

## URLs y cuentas

| Qué abrir           | Dirección predeterminada                           |
| ------------------- | -------------------------------------------------- |
| Aplicación          | http://localhost:8080                              |
| Users health        | http://localhost:8081/api/health                   |
| Catalog health      | http://localhost:8082/api/health                   |
| Playback health     | http://localhost:8083/api/health                   |
| Consola MinIO       | http://localhost:9001                              |

Usar `localhost` igual que `APP_ORIGIN`; no mezclarlo con `127.0.0.1` en el navegador porque son orígenes diferentes.

- ADMIN: `admin@streaming.local`.
- USER: `demo@streaming.local`.
- Contraseña de ambas: valor de **SEED_PASSWORD del `.env` generado en esa computadora**. Abrir ese archivo localmente; no proyectarlo completo ni compartirlo.

No llevamos las claves o contraseñas de la computadora original. No se migran cuentas personales, cookies ni progreso antiguo. Los datos de demostración se crean de nuevo.

## Verificar, detener y volver a iniciar

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\VERIFICAR_EN_LA_U.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\DETENER_EN_LA_U.ps1
```

El segundo comando conserva volúmenes y `.env`. Para volver a iniciar, ejecutar de nuevo `INICIAR_EN_LA_U.ps1`. **No borrar `.env` mientras conserves las bases**: cambiar el archivo no cambia contraseñas previamente guardadas en PostgreSQL o en las cuentas demo.

Estado y logs:

```powershell
docker compose -f docker-compose.yml -f docker-compose.universidad.yml ps --all
docker compose -f docker-compose.yml -f docker-compose.universidad.yml logs --tail 100
```

Los servicios init/migration/seed terminan en `Exited (0)`; es correcto. Los nueve servicios permanentes deben estar saludables. Si el lanzador falla, devuelve código distinto de cero; revisar el primer error, no ignorarlo.

## Comandos manuales sin Node instalado

Desde la raíz extraída, preparar `.env` con Node en un contenedor:

```powershell
$campusPath = (Get-Location).Path
docker run --rm --network none --mount "type=bind,source=$campusPath,target=/workspace" --workdir /workspace node:24-bookworm-slim node scripts/setup-stack.mjs
docker compose -f docker-compose.yml -f docker-compose.universidad.yml up --build -d --wait --wait-timeout 600
docker compose -f docker-compose.yml -f docker-compose.universidad.yml run --rm --no-deps stack-seed node /stack-scripts/import-demo-catalog.mjs
docker compose -f docker-compose.yml -f docker-compose.universidad.yml run --rm --no-deps smoke
```

El lanzador usa una imagen Node fijada por digest; la etiqueta abreviada del ejemplo manual también puede requerir descarga. Si ya tienes Node 24 en el host, `npm run stack:up` levanta y verifica el stack básico. Construye con el Compose universitario y ejecuta el importador para agregar las 55 fichas.

## Problemas previsibles

- **Docker no responde:** abrir Docker Desktop; revisar que esté en modo Linux. La inicialización de Docker/WSL puede requerir permisos o reinicio de la máquina.
- **Puerto ocupado:** editar `.env` para elegir puertos libres y actualizar `APP_ORIGIN`/`MEDIA_ORIGIN`. Volver a ejecutar el lanzador: frontend debe reconstruirse porque el origen de video forma parte de su CSP.
- **Red bloqueada durante build:** conservar el error exacto y probar una red permitida. Este ZIP de fuentes requiere Internet; no se presenta como instalador offline.
- **Arranque lento:** el primer build instala paquetes y compila MinIO. `--wait-timeout` aplica a readiness del stack; no promete terminar la construcción en ese tiempo.
- **Contraseña demo no funciona:** comprobar `SEED_PASSWORD` del `.env` de esa instalación. Los seeds conservan contraseñas de cuentas existentes.
- **No aparecen imágenes:** usar el frontend reconstruido de este paquete; su Dockerfile copia `public`. No apuntar los pósteres a una ruta de la computadora de origen.

## Qué exponer y qué está incluido

El flujo recomendado es login → catálogo → detalle → Mi Lista → LIKE/DISLIKE → reproducir → pausar → continuar viendo → reanudar. ADMIN permite demostrar carga de un MP4 pequeño y publicación de fichas.

El paquete incluye tests y workflows como código; no lleva `node_modules`, `.next`, volúmenes Docker, dumps, `.git`, claves privadas ni ENV reales. Para ejecutar suites de desarrollo en el host sí se necesita Node 24 y `npm ci` en cada proyecto. El arranque Docker no instala herramientas de testing en Windows.

El lanzador crea credenciales nuevas para PostgreSQL, MinIO, la sesión del BFF, la firma JWT y las cuentas demo. Kuraka Mail es opcional para el simulacro de emergencia. Para enviar fuera del laboratorio se requiere una instancia de Kuraka Mail con soporte de HTML y su configuración de conexión. [Guía del simulacro](docs/quality/SIMULACRO_EMERGENCIA.md)

Ver [README general](README.md), [guía del catálogo ficticio](catalog-service/examples/PELICULAS_TESTING.md), [explicación para la defensa](docs/EXPLICACION_PARA_EL_PROFE.md) y `MANIFIESTO_UNIVERSIDAD.json` para comprobar el contenido exacto y sus hashes. Recomendaciones/Pagos/broker/CD productivo siguen pendientes, igual que en el proyecto original.

## Verificación de esta entrega

La verificación de esta edición usa una copia extraída, un proyecto Docker independiente y volúmenes nuevos. La construcción local puede aprovechar cachés. La primera construcción en la universidad depende del acceso a los registros y repositorios indicados arriba.

La [evidencia del paquete anterior](docs/quality/universidad/VALIDACION_DESPLIEGUE.json) documenta la edición que cargaba 16 fichas ficticias.

Actualización del 24/10/2026: la cabecera incluye «Administración» y «Subir video» para ADMIN, con acceso equivalente en móvil. Se validaron 19 pruebas de componentes, lint, reconstrucción Docker y navegación real en Chrome. La [evidencia de esta actualización](docs/quality/admin-navigation/VALIDACION.json) distingue estos cambios del despliegue inicial con bases nuevas.
