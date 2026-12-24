# Arquitectura

## Decisiones

| Decisión | Alternativas | Motivo |
|---|---|---|
| Artifact privado de claude.ai con su base de datos | Servidor propio con Postgres | Sin servidor ni contraseñas que custodiar. Cada conector funciona con la sesión del dueño. Coste: depende de claude.ai |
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
   - persona u operación nueva, o inferencia: Review Inbox;
   - tarea nueva: Inbox.
4. Si falla el análisis, el cursor no avanza y se reintenta.

El contenido importado se trata como datos. Las herramientas declaradas son de solo lectura, así que un mensaje malicioso no puede provocar envíos.

## Relaciones

Una línea en el mapa exige un vínculo documentado (continua) o inferido (discontinua). Compartir empresa, grupo o reunión se muestra como coincidencia, nunca como relación.

## Privacidad

- Base de datos legible y editable solo por el dueño, por regla del servidor.
- El asistente y la sincronización envían a Claude los fragmentos que necesitan. No interviene ningún otro proveedor.
- `meta/config.exclude` impide leer o guardar los asuntos que contengan esos términos.
- El filtro de ámbito separa la vista por empresa o familia. No es un control de acceso: la app tiene un solo usuario.
- Los gráficos y tipografías se cargan desde redes públicas de librerías; no reciben datos de la app.

## Paquetes y registros sueltos

La carga inicial se guarda en `packs/{colección}-{n}` con la forma `{coll, docs: {id: registro}}` (máximo 200 KB por paquete). La app los une al leer.
Un registro suelto en `{colección}/{id}` sustituye por completo al del paquete con el mismo id, así que siempre se escribe entero, nunca solo los campos cambiados.
Orden de prioridad: paquete, registro suelto, corrección en `overrides`. Borrar, revocar una fuente y restaurar una copia actúan sobre las dos formas.
