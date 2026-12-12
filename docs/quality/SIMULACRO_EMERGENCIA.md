# Simulacro de apagado de emergencia de NEVARO

El comando `npm run drill:emergency` programa 1.000 clientes de una solicitud cada uno. Usa hasta ocho solicitudes concurrentes en una instancia de Users creada para la ejecución. Las primeras 800 se procesan en la ruta pública de solo lectura `GET /.well-known/jwks.json`. En la solicitud 801 la instancia devuelve HTTP 503 con `DRILL_SHUTDOWN_THRESHOLD`, cierra su puerto y termina. El comando cancela los 199 clientes restantes y comprueba que el puerto rechaza nuevas conexiones.

El contador mide solicitudes acumuladas durante el simulacro. El umbral y el apagado forman parte del ejecutable de prueba. El puerto se asigna en `127.0.0.1` y las claves RSA se crean para cada ejecución.

## Ejecutar

Con Node.js 24 y una compilación de Users disponible, ejecutar desde la raíz:

```powershell
npm run drill:emergency
```

Si falta la compilación, instalar las dependencias y compilar primero. Este ejemplo usa webpack.

```powershell
npm ci --prefix users-service
Push-Location users-service
node node_modules/next/dist/bin/next build --webpack
Pop-Location
```

Cada ejecución guarda el informe en `.verification/emergency/<id>/informe-simulacro-nevaro.md`. Al confirmar el apagado, guarda `analisis-incidente.json` con la evidencia medida y el análisis, y el manifiesto en las versiones `manifiesto-emergencia-nevaro.html` y `manifiesto-emergencia-nevaro.txt`.

## Análisis de Gemini y correo automático

El script envía únicamente los datos medidos del simulacro a Gemini y valida el JSON devuelto. Las cifras de la plantilla siempre salen de la evidencia local. El manifiesto usa el análisis validado para el resumen, la causa probable, el impacto y las acciones de contención, verificación, recuperación y seguimiento. Si Gemini no está disponible, el mensaje identifica el resumen de contingencia de NEVARO.

El ejecutable envía el manifiesto HTML completo como cuerpo del correo y el manifiesto de texto como alternativa. Usa la API privada de Kuraka Mail con soporte para `html`. Configura las variables en el entorno o en `.env.emergency.local` de la raíz, que Git ignora.

| Variable                         | Valor                                            |
| -------------------------------- | ------------------------------------------------ |
| `NEVARO_DRILL_GEMINI_API_KEY`    | Clave de la API de Gemini                        |
| `NEVARO_DRILL_GEMINI_MODEL`      | Modelo opcional. Por defecto, `gemini-3.8-flash` |
| `KURAKA_MAIL_BASE_URL`          | Origen HTTPS privado de Kuraka Mail              |
| `KURAKA_MAIL_TOKEN`             | Credencial del proyecto con permiso `plain-message` |
| `KURAKA_MAIL_RECIPIENT`         | Dirección que recibe el aviso. Puede ser tu propio correo |

`KURAKA_MAIL_TEST_RECIPIENT` sigue funcionando como nombre anterior. Para una CA privada, exporta `NODE_EXTRA_CA_CERTS` en la sesión de PowerShell antes de ejecutar `npm run drill:emergency`. El backend del simulacro requiere acceso de red al origen privado.

El ejecutable guarda el manifiesto y `kuraka-mail-solicitud.json` antes del primer `POST /v1/emails`. Al recibir `202`, guarda el ID, `status` y `state` en `kuraka-mail-acuse.json`. Un estado `queued` indica registro en cola. `smtp_accepted` indica aceptación por el servidor SMTP. Para confirmar recepción, revisa el buzón.

Si la API no responde después de los reintentos, puedes recuperar la solicitud guardada del mismo simulacro. Usa la misma URL y una credencial del mismo proyecto. El comando conserva el destinatario, el contenido y el UUID del primer intento, y muestra el acuse existente si ya fue guardado.

```powershell
npm run drill:emergency -- --reintentar-correo $idDelSimulacro
```

El modo local genera el informe y el manifiesto cuando las tres variables de Kuraka Mail están vacías. Una configuración incompleta o un fallo del proveedor dejan el informe disponible y el proceso devuelve código 1.
