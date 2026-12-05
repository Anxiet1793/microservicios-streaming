# Verificación de R09, R10, R14 y R15

| Requisito                    | Flujo que comprueba la prueba                                                                                                                                                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R09 · API Gateway            | El BFF recibe `POST /api/bff/sessions`, valida la sesión con Users, llama a `POST /api/v1/playback/sessions` y responde HTTP 201 para una película publicada.                                                                                            |
| R10 · Comunicación asíncrona | Playback guarda `PLAYBACK_STARTED` en MongoDB dentro de la misma transacción que la sesión. El proceso independiente `playback-events` lee el outbox, incrementa el total por título y tipo en `playback_event_totals` y marca el evento `DELIVERED`.    |
| R14 · Observabilidad         | El BFF genera `X-Correlation-Id` y lo devuelve al cliente. Users, Playback y Catalog registran ese valor y conservan su `X-Request-Id` local. Playback propaga la correlación a Catalog y la guarda en el outbox para vincular el consumo.               |
| R15 · Diagnóstico            | Se solicita reproducir un título inexistente. La línea temporal por correlación muestra Users 200, Catalog 404 con `CATALOG_TITLE_NOT_FOUND`, Playback 404 con `TITLE_NOT_FOUND` y BFF 404. La consulta verifica que esa solicitud no originó un evento. |

## Ejecución

Desde la raíz, con Docker operativo, Node 24 y la carga de datos demo habilitada:

```powershell
npm run stack:setup
npm run stack:up
npm run audit:distributed
```

La verificación escribe `.verification/stack-distributed.json` al validar ambas solicitudes, los logs del consumidor y MongoDB. El informe incluye la ruta de entrada, el destino, los códigos HTTP, el ID del evento y la línea temporal con hipótesis, evidencia y causa. La ejecución usa una cuenta de prueba y cierra su sesión. El JSON omite contraseñas, cookies, tokens y URLs de reproducción firmadas.

GitHub Actions ejecuta la misma prueba tras el smoke del Compose raíz y conserva el JSON en el artefacto `root-stack` del intento. El [run auditado](https://github.com/Anxiet1793/microservicios-streaming/actions/runs/40007264810) registró éxito en los cuatro jobs de calidad y un fallo en E2E. GitHub no devolvió pasos, logs ni artefactos de E2E para establecer la causa del fallo histórico.

En la validación de este cambio pasaron las pruebas locales sin Docker. La evidencia del stack completo sigue pendiente porque el entorno devolvió acceso denegado al motor de Docker Desktop.

## Consumo y reintentos

MongoDB actúa como cola persistente dentro del contexto Playback. El HTTP de inicio puede responder una vez confirmada la escritura del outbox. El consumidor realiza la confirmación y el incremento en una sola transacción: si falla el incremento, el evento vuelve a quedar disponible para reintento. La actualización exige el estado `PENDING`, de modo que dos consumidores no pueden aplicar el mismo evento dos veces. Los eventos anteriores al cambio se consumen aunque carezcan de correlación.

El log de consumo sale después del commit. El documento con `deliveryStatus` y `deliveredAt` conserva el resultado si el proceso termina entre el commit y la escritura del log. El consumidor se despliega con Compose y no abre un puerto HTTP.
