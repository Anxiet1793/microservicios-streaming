# NÉVARO: cómo explicar el proyecto con criterio técnico

Descripción contrastada con el código del repositorio el **23 de octubre de 2026, America/Lima**. Las cifras de pruebas mencionadas más abajo pertenecen al expediente del 21 de octubre, no a una ejecución nueva del 23. La distinción evita presentar evidencia histórica como si acabara de ejecutarse.

## Discurso de aproximadamente dos minutos

> NÉVARO es un MVP académico de streaming. Permite registrar usuarios, explorar un catálogo, guardar títulos, expresar preferencias y reproducir videos conservando el progreso. Lo diseñamos alrededor de responsabilidades del negocio: identidad, descripción editorial del contenido y reproducción.
>
> Aplicamos DDD para definir tres bounded contexts implementados: Usuarios, Catálogo y Reproducción. Un contexto no es una tabla ni una pantalla; es el límite dentro del cual tienen sentido un modelo y sus reglas. Por ejemplo, Catálogo decide si un título está publicado, mientras Reproducción decide si una sesión puede pasar de activa a pausada.
>
> Cada servicio es dueño de sus datos. Usuarios usa PostgreSQL con Drizzle para mantener unicidad y transacciones de identidad y sesiones. Catálogo usa MongoDB para fichas de contenido; Reproducción tiene otro MongoDB para sesiones, progreso y eventos locales. Los videos viven en un bucket privado de MinIO. Entre servicios usamos APIs e identificadores estables, sin consultar bases ajenas ni crear relaciones SQL entre contextos.
>
> El frontend Next.js incluye un BFF que compone las respuestas y mantiene los tokens de API en el servidor mediante sesiones en Redis. Usuarios firma JWT con una clave privada RS256 y publica las claves públicas mediante JWKS: los demás servicios verifican la identidad sin compartir el secreto de firma.
>
> Cuando alguien reproduce, Playback consulta Catálogo, comprueba el título y el asset, crea una sesión y entrega una URL firmada temporal. El navegador obtiene el MP4 desde MinIO, sin hacer pasar todo el video por el frontend. Después enviamos el progreso y podemos retomarlo.
>
> La separación tiene un costo: red, fallos parciales y consistencia entre servicios. Docker Compose y las pruebas ayudan a reproducir y verificar el sistema, pero no eliminan esos problemas. Hoy demostramos un MVP funcional; recomendaciones, pagos y entrega de eventos mediante un broker son evoluciones pendientes.

## La idea que demuestra que entiendes la arquitectura

**La frontera de un microservicio se define por la responsabilidad y las invariantes que protege, no por el número de endpoints ni por la tecnología de su base de datos.**

Una invariante es una condición que debe seguir siendo cierta después de una operación válida. Ejemplos comprobables de este proyecto:

| Contexto     | Regla real                                                                | Por qué pertenece allí                                    |
| ------------ | ------------------------------------------------------------------------- | --------------------------------------------------------- |
| Usuarios     | Email único y un único elemento de Mi Lista por usuario/título            | Protege identidad y organización personal                 |
| Catálogo     | Película requiere referencia de reproducción; serie no tiene video propio | Define el significado editorial de cada tipo de contenido |
| Catálogo     | REGISTRADO → PUBLICADO → RETIRADO; retirado es terminal                   | Conserva el ciclo editorial permitido                     |
| Reproducción | Solo el propietario puede modificar su sesión                             | Protege el recurso y el progreso del usuario              |
| Reproducción | Una sesión completada no puede volver arbitrariamente a activa            | Evita estados contradictorios                             |
| Reproducción | Una sesión sustituida no puede sobrescribir el progreso actual            | Evita que una pestaña antigua destruya el avance reciente |

## Explica una acción completa, no solo una lista de tecnologías

Al pulsar Reproducir:

1. El navegador llama al BFF. La identidad de la sesión se resuelve en el servidor; no se toma un `userId` arbitrario enviado por el cliente como autorización.
2. Playback verifica el JWT mediante la clave pública de Users y consulta la API de Catálogo para comprobar la publicación y la referencia.
3. Playback consulta **su propio** asset y crea la sesión. No consulta Mongo de Catálogo ni PostgreSQL de Users.
4. Devuelve una URL firmada temporal para el objeto privado de MinIO. Esa URL concede acceso a quien la posea hasta que expire: no debe registrarse ni tratarse como pública.
5. El navegador obtiene el MP4 y envía señales de progreso, pausa y finalización. El progreso consolidado alimenta Continuar viendo e Historial.
6. Las actualizaciones que requieren atomicidad usan la transacción local de MongoDB para sesión, progreso y registro Outbox. No hay una transacción global que incluya otros servicios o MinIO.

Si Catálogo falla al iniciar una reproducción, no se puede verificar ese título; se devuelve un error controlado. La existencia de microservicios no elimina dependencias síncronas ni garantiza que todas las funciones sigan disponibles.

## Preguntas probables y respuestas defendibles

### ¿Por qué no hicieron un monolito?

Un monolito modular habría sido una alternativa razonable y más sencilla para este tamaño de MVP. Elegimos microservicios para trabajar límites de dominio, propiedad de datos y fallos de integración. La autonomía de despliegue y persistencia es una capacidad de diseño; todavía no demostramos operación a gran escala. No se justifica la separación únicamente porque haya muchas rutas.

### ¿Usar Next.js para todo no lo convierte en un monolito?

No. El framework es una decisión de implementación. Los tres backends son aplicaciones con procesos, contratos y persistencias propios; el frontend se ejecuta aparte. Lo relevante es su autonomía y acoplamiento. Compartir la tecnología no obliga a compartir datos ni desplegar toda la plataforma como una sola aplicación.

### ¿Por qué PostgreSQL en Usuarios y MongoDB en Catálogo?

Usuarios necesita restricciones de unicidad, relaciones internas y transacciones para identidad, perfil y sesiones. PostgreSQL las expresa de forma directa y Drizzle mantiene visibles el esquema y las migraciones. En Catálogo la ficha se lee como una unidad documental con listas embebidas; MongoDB encaja con ese acceso. También tiene validadores e índices: usar documentos no significa renunciar al esquema. PostgreSQL también habría sido viable para Catálogo; la elección tiene que justificarse por el modelo, no por una supuesta superioridad universal.

### ¿Cómo relacionan usuarios y películas si no comparten tablas?

Mediante identificadores públicos estables como `usr_...`, `ttl_...` y `ast_...`. Mi Lista almacena `usuarioId` y `tituloId`, sin copiar la sinopsis o el póster. El BFF enriquece las referencias consultando Catálogo. Hay integridad local; la integridad entre servicios se mantiene mediante contratos y verificaciones, no mediante una foreign key que cruce bases. Las referencias pueden quedar temporalmente no disponibles.

### ¿Qué significa Clean Architecture en su implementación?

El dominio contiene reglas y modelos sin depender de Next.js, Zod ni los drivers de base. La capa de aplicación orquesta casos de uso contra interfaces. Los adaptadores de infraestructura implementan persistencia, hashing y tokens. Los handlers HTTP validan y presentan la operación. Esa dirección de dependencias permite probar reglas sin levantar todo el stack. No significa que todas las pruebas deban usar mocks: las integraciones verifican también los adaptadores reales.

### ¿JWT cifra la contraseña? ¿Cerrar sesión invalida todo al instante?

No. La contraseña se almacena como un hash Argon2id, no dentro del JWT. El JWT está firmado: sus claims pueden leerse y no deben contener secretos. Users firma con una clave privada; otros servicios verifican con la pública obtenida de JWKS. El refresh token se almacena hasheado y puede rotarse/revocarse. Logout cierra la sesión correspondiente; no debemos prometer revocación instantánea de cualquier access token ya emitido en todos los servicios: la verificación local y el TTL tienen ese límite. Users realiza controles propios adicionales de estado y versión de autenticación.

### ¿Por qué usar Redis en el frontend?

El BFF mantiene la sesión y los tokens cifrados en el servidor; el navegador conserva una cookie de sesión HttpOnly. Redis permite compartir ese estado y coordinar renovaciones concurrentes. El beneficio es sacar los tokens de API del JavaScript del navegador; el costo es añadir una dependencia de disponibilidad. La cookie y la protección de origen/CSRF siguen siendo necesarias.

### ¿Por qué no guardar los videos en MongoDB?

Guardamos metadata y referencias en la base; el objeto binario vive en MinIO, compatible con S3. Una URL firmada permite al navegador descargar por rangos desde el almacenamiento. El servidor de aplicación no necesita retransmitir todos los bytes. Esto no implementa automáticamente CDN, transcodificación adaptativa, DRM ni la infraestructura de una plataforma comercial.

### ¿Ya hay recomendaciones mediante eventos?

Users registra LIKE/DISLIKE. Playback guarda los eventos de reproducción en una outbox y un consumidor local actualiza el contador por título y tipo de evento. La confirmación de consumo y el incremento se guardan en la misma transacción. Para ofrecer recomendaciones personalizadas quedan pendientes el broker y el servicio de recomendaciones.

### ¿Qué pasa si se sube un video pero falla el alta del título?

La subida en Playback/MinIO y el alta en Catálogo son operaciones distintas. Puede quedar un asset sin ficha. El flujo y el seed usan referencias y estado para poder reintentar; el bulk de Catálogo tiene claves de importación idempotentes. Eso no equivale a una transacción distribuida ni a una saga completa implementada. La compensación/reconciliación de huérfanos sigue siendo un aspecto que debe operarse o evolucionar.

### ¿Cómo probaron que funciona?

Hay pruebas unitarias, de componentes, API, contrato, integración y E2E con dependencias aisladas. El expediente del **21/10/2026** registra 379 pruebas Vitest, 12 E2E y 227 aserciones Bruno aprobadas. Son grupos distintos; no se cuentan las peticiones Bruno como si fueran tests Vitest. La cobertura se presenta por proyecto y alcance; no significa porcentaje de requisitos completos. Los workflows de GitHub Actions están configurados, pero el expediente no acredita un run remoto exitoso del código final. Para exponer cifras, abrir el reporte real y mencionar su fecha.

## Qué mostrar en una demo breve

1. Iniciar sesión con una cuenta sintética y explicar que Users es dueño de la identidad.
2. Abrir Catálogo y una ficha; señalar que el póster y la sinopsis pertenecen a ese contexto.
3. Agregar a Mi Lista y cambiar LIKE a DISLIKE: se guardan referencias y señales, no una copia de la película.
4. Reproducir el MP4 sintético real, avanzar, pausar, volver a Inicio y retomar desde Continuar viendo.
5. Mostrar una prueba de permiso: un USER no puede ejecutar una operación administrativa aunque manipule el cliente.
6. Abrir un reporte de pruebas y el Compose, distinguiendo evidencia local de CI remoto.

El JSON nuevo de películas contiene assets ficticios: sirve para la galería y fichas, no demuestra reproducción. Para ese paso usa el clip seed existente o vincula un asset real antes de importar la variante reproducible. Ver [guía del fixture](../catalog-service/examples/PELICULAS_TESTING.md).

## Límites que conviene reconocer

Recomendaciones y Pagos aún no están implementados; no hay bus operativo, API Gateway independiente ni CD productivo acreditado. El BFF actual tiene un alcance concreto. La reproducción es MP4 con URLs temporales, no streaming adaptativo con DRM. El replica set de desarrollo no demuestra alta disponibilidad. La colección de episodios de Catálogo está preparada, pero no hay un flujo de reproducción de episodios implementado.

Reconocer esos límites demuestra que distingues entre una arquitectura diseñada, un MVP implementado y un sistema operado en producción.

## Archivos para respaldar la explicación

- [Arquitectura, arranque y smoke](../README.md).
- [Reglas y modelo de Usuarios](../users-service/src/modules/users/domain/user.ts).
- [Agregado y reglas de Catálogo](../catalog-service/src/modules/catalog/domain/entities/catalog-title.ts).
- [Máquina de estados de Playback](../playback-service/src/modules/playback/domain/model.ts).
- [Transacciones y Outbox local](../playback-service/src/modules/playback/infrastructure/mongo.ts).
- [JWT RS256](../users-service/src/modules/users/infrastructure/security/tokens.ts).
- [Sesión del BFF](../frontend/src/lib/server/session.ts).
- [Pipeline](../.github/workflows/ci.yml).
- [Evidencia de las ejecuciones del 21/10](EVIDENCIA_EP.md).
