# Contratos

- **Ficha de película**. Metadata editorial de `typeId: 1`. Las rutas `posters/...` del archivo fuente se convierten en URLs absolutas del frontend. Catálogo recibe `POST /api/v1/catalog/bulk` con JWT ADMIN y registra cada ficha por su clave de importación.
- **Referencia de reproducción**. Identifica un asset `READY` de Playback. En la demo, las fichas comparten el asset del clip sintético.
- **Aviso de simulacro**. Correo transaccional que se registra por `POST /v1/emails` con `recipient`, `subject`, `html`, `content` como alternativa de texto y Bearer con permiso `plain-message`. El UUIDv4 de la ejecución es la clave de idempotencia al repetir el mismo cuerpo.
- **Acuse de Kuraka Mail**. `202` identifica el envío registrado por `id`, `status` y `state`. `queued` indica encolado y `smtp_accepted` indica aceptación por SMTP.
