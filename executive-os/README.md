# Executive OS

Aplicación privada que une CRM, mapa de relaciones, pipeline, proyectos, tareas GTD y agenda personal, y se mantiene con las fuentes autorizadas de su dueño.

**Este repositorio solo contiene código genérico y datos de prueba ficticios.** Los datos reales viven en la base privada del artifact y nunca se guardan aquí.

| Carpeta | Contenido |
|---|---|
| `app/` | La aplicación (HTML, CSS y módulos JavaScript, sin compilación) |
| `tests/` | Pruebas de lógica y prueba completa en navegador, con datos ficticios |
| `docs/arquitectura.md` | Decisiones, modelo de datos y reglas de sincronización |
| `docs/instalacion.md` | Instalación, permisos, copias, recuperación y pruebas |

## Probar

```bash
npm test                                # lógica
NODE_PATH=$(npm root -g) npm run ui     # navegador; necesita Playwright
```
