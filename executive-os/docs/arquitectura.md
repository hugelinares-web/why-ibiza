# Arquitectura

## Decisiones

| Decisión | Alternativas | Motivo |
|---|---|---|
| Aplicación web propia con API y Postgres | App nativa de App Store; artifact de claude.ai | Dirección propia, se instala en iPhone desde Safari y se actualiza sola. Coste: hay cuentas y claves que custodiar |
| Passkeys (Face ID) y sesión opaca | Contraseña | Nada que recordar ni que robar por phishing |
| Cifrado en la aplicación (AES-256-GCM) | Solo el del proveedor | La base solo ve identificadores, fechas y tamaños |
| Documentos más un grafo en memoria | Base de grafos dedicada | Con unos cientos o miles de personas, las rutas se calculan al instante en el navegador |
| Búsqueda por texto normalizado más asistente que consulta con herramientas | Índice vectorial | No exige enviar los datos a otro proveedor. Si el volumen crece mucho, conviene revisarlo |
| Correcciones en una colección aparte | Editar el registro original | Ninguna sincronización puede pisar una corrección manual |

## Modelo de datos

- Base: `people`, `orgs`, `deals`, `projects`, `tasks`, `links`, `goals`, `events`, `reviews`.
- `overrides/{colección}--{id}`: correcciones, fusiones y borrados del dueño. Siempre ganan al leer.
- `log/{día}`: historial de cambios. `backups/correcciones-{día}`: copia diaria de las correcciones.
- `meta/*`: configuración, estado de cada fuente, cobertura, patrones y preferencias.
- `evidence[]`: fuente, referencia, fecha y paráfrasis de cada dato. No se guarda el mensaje original.
- `inferred[]`: campos que son inferencia. La interfaz los marca.

## Sincronización

1. Se lee solo lo nuevo desde el cursor de cada fuente, con un máximo de siete días hacia atrás.
2. Las reglas fijas actualizan solas el último contacto y los eventos.
3. Claude propone cambios citando los mensajes que los prueban. `triage()` decide:
   - sin cita válida: se descarta;
   - campo corregido a mano: no se toca;
   - cambio con prueba explícita: se aplica y queda en el historial;
   - persona u operación nueva, o inferencia: «Por revisar»;
   - tarea nueva: Inbox.
4. Si falla el análisis, el cursor no avanza y se reintenta.

El contenido importado se trata como datos. Las herramientas declaradas son de solo lectura, así que un mensaje malicioso no puede provocar envíos.

## Relaciones

Una línea en el mapa exige un vínculo documentado (continua) o inferido (discontinua). Compartir empresa, grupo o reunión se muestra como coincidencia, nunca como relación.

## Privacidad

- Toda la API exige sesión, salvo el acceso, el retorno de Microsoft (estado de un solo uso) y la tarea diaria (secreto).
- Los tokens y claves viven en el servidor y nunca llegan al navegador. Las herramientas externas son una lista cerrada de solo lectura.
- El asistente y la sincronización envían a Claude los fragmentos que necesitan. El servidor y la base los alojan los proveedores elegidos al instalar.
- `meta/config.exclude` impide leer o guardar los asuntos que contengan esos términos.
- El filtro de ámbito separa la vista por empresa o familia. No es un control de acceso: la app tiene un solo usuario.
- Gráficos y tipografías se sirven desde la propia app; la política de contenido bloquea cualquier otro origen.

## Paquetes y registros sueltos

La carga inicial se guarda en `packs/{colección}-{n}` con la forma `{coll, docs: {id: registro}}` (máximo 200 KB por paquete). La app los une al leer.
Un registro suelto en `{colección}/{id}` sustituye por completo al del paquete con el mismo id, así que siempre se escribe entero, nunca solo los campos cambiados.
Orden de prioridad: paquete, registro suelto, corrección en `overrides`. Borrar, revocar una fuente y restaurar una copia actúan sobre las dos formas.
