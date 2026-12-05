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

Con acceso a Gmail, el ejecutable envía un mensaje con versiones HTML y texto a la misma cuenta que autentica. Configura las variables en el entorno o en `.env.emergency.local` de la raíz, que Git ignora.

| Variable                         | Valor                                            |
| -------------------------------- | ------------------------------------------------ |
| `NEVARO_DRILL_GEMINI_API_KEY`    | Clave de la API de Gemini                        |
| `NEVARO_DRILL_GEMINI_MODEL`      | Modelo opcional. Por defecto, `gemini-3.8-flash` |
| `NEVARO_DRILL_SMTP_USER`         | Dirección de la cuenta Gmail                     |
| `NEVARO_DRILL_SMTP_APP_PASSWORD` | Contraseña de aplicación de esa cuenta           |

El envío requiere `curl` con soporte SMTPS y conectividad a Gmail. Consulta la documentación oficial de [Gemini](https://ai.google.dev/gemini-api/docs/structured-output), [SMTP de Gmail](https://knowledge.workspace.google.com/admin/gmail/send-email-from-a-printer-scanner-or-app?hl=es-419) y [contraseñas de aplicación](https://support.google.com/accounts/answer/185833?hl=es).

El ejecutable guarda el informe inicial antes de llamar a Gemini y el manifiesto antes de contactar con Gmail. Si un proveedor configurado falla, el informe conserva el resultado y el proceso termina con código 1.
