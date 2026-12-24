# Instalación

Aplicación web propia, instalable en iPhone. Estático en `app/`, API en `api/` y `server/`, datos en Postgres cifrados por la aplicación.

## 1. Servidor (Vercel)

1. Importa el repositorio como proyecto nuevo y pon **Root Directory** = `executive-os`.
2. En **Storage**, crea una base Postgres y conéctala. Debe definir `DATABASE_URL`.
3. Añade estas variables, solo en Production, y despliega:

| Variable | Valor |
|---|---|
| `DATA_KEY` | `openssl rand -hex 32`. Cifra los datos. Guárdala también en tu gestor de contraseñas: sin ella no se pueden leer. |
| `SETUP_CODE` | `openssl rand -hex 12`. Autoriza el primer dispositivo y caduca al usarse. Cambiarlo permite recuperar el acceso. |
| `CRON_SECRET` | `openssl rand -hex 24`. Protege la sincronización diaria. |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Clave de Claude y modelo, para el asistente y el análisis. |
| `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MS_TENANT` | Registro de aplicación de Microsoft (paso 3). |
| `WHATSAPP_MCP_URL`, `WHATSAPP_MCP_TOKEN` | Servidor MCP de WhatsApp, de solo lectura. |
| `APP_URL` | Solo con dominio propio: `https://tu-dominio`. Fíjalo antes de autorizar dispositivos, porque las passkeys quedan ligadas al dominio. |

La sincronización corre a las 01:17 UTC (05:17 en Dubái). Se cambia en `vercel.json`.

## 2. iPhone

Abre la dirección en Safari, despliega «Primer acceso», escribe el código de alta y confirma con Face ID. Después: Compartir, «Añadir a pantalla de inicio».
Otro dispositivo: Sistema, «Añadir otro dispositivo» genera un código de 10 minutos.

## 3. Outlook

En Microsoft Entra, registra una aplicación web con la dirección de retorno `https://TU-DIRECCION/api/ms/callback` y los permisos delegados `User.Read`, `Mail.Read`, `Calendars.Read` y `offline_access`. Crea un secreto. Según la política de la empresa, puede hacer falta la aprobación de un administrador. Luego: Sistema, Conectar.

## 4. Datos

Sistema, «Restaurar copia» carga un archivo de copia. «Descargar copia» lo exporta todo, sin cifrar: guárdalo en un lugar seguro.

## Desarrollo

`npm install`, `npm run dev` (base local en `.data/`). Pruebas: `npm test`, `npm run ui`, `npm run web`.
