# Backend

- `scripts/import-demo-catalog.mjs` usa Users para obtener un JWT ADMIN, comprueba en Playback que el clip de prueba esté `READY` y registra y publica las fichas por la API de Catálogo. El origen público local se usa para resolver los 55 pósteres servidos por Next.js. El entorno universitario monta el JSON de entrada en el contenedor `stack-seed`.
- `scripts/lib/kuraka-mail.mjs` encapsula HTTPS, Bearer, validación de la carga, timeout y reintentos de registro. `scripts/lib/notify-emergency.mjs` guarda la solicitud y el acuse por ejecución. El token vive en el entorno del proceso padre.
- El simulacro es el primer consumidor de la API privada. La configuración y recuperación de solicitudes están en la [guía del simulacro](../quality/SIMULACRO_EMERGENCIA.md).
