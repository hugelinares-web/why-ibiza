# Instalación y operación

## Instalar

1. Crea un artifact privado con todos los archivos de `app/`.
2. Declara estas capacidades, usando los nombres exactos de tus conectores:

```json
{"db":{"rules":[{"path":"","read":"owner","write":"owner"}]},
 "mcp":{"servers":[
  {"server":"<correo y calendario>","tools":["outlook_email_search","outlook_calendar_search"]},
  {"server":"<WhatsApp, solo lectura>","tools":["list-chats","read-messages","search-messages"]},
  {"server":"<notas de reuniones>","tools":["search_meetings"]}]},
 "sample":{},"downloads":true}
```

3. Crea `meta/config`: `name`, `email`, `exclude[]`, `calSkip[]`, `rotation[]`, `assistantRules`.
4. Abre la app, autoriza cada conector cuando lo pida y pulsa **Sincronizar**.

## Operar

- **Estado de las fuentes, cobertura, errores e historial:** módulo Sistema.
- **Revocar una fuente:** Sistema, Revocar. Borra los registros que solo dependían de ella. Desconecta además el conector en los ajustes de claude.ai.
- **Exportar o restaurar:** Sistema. La exportación es un JSON completo; guárdala en un lugar cifrado.
- **Borrar una ficha:** elimina su contenido y deja una marca para que no vuelva.

## Pruebas

`npm test` cubre correcciones, prioridades, operaciones estancadas, rutas y triaje. `npm run ui` recorre los módulos y las seis vistas de red, y comprueba edición y deshacer, sincronización, revisión, arrastre, asistente, borrado, exportación, revocación, móvil y tema oscuro. Los conectores se simulan: la conexión real se comprueba abriendo la app.

## Límites conocidos

- WhatsApp no permite leer audios, imágenes ni ediciones cifradas.
- La sincronización desde la app funciona solo mientras está abierta. La revisión diaria necesita una tarea programada.
- Los contactos de Apple y LinkedIn no tienen conector; requieren una exportación manual y un importador que aún no existe.
