# Contexto del Proyecto: IncidentClassifier

## 1. Propósito y Contexto de Negocio
Aplicación web operativa para una planta de manufactura industrial. Automatiza el triaje y clasificación de reportes de fallas escritos en lenguaje natural por supervisores de piso, eliminando la captura manual en hojas de cálculo.
- **Objetivo del repositorio:** Proyecto de portafolio enfocado en automatización industrial, integración de APIs de IA, trazabilidad en SQL y reducción de tiempos operativos.
- **Idioma:** Todo el código de interfaz, respuestas de la IA, documentación y mensajes de commit deben estar en **español**.

## 2. Arquitectura y Stack Tecnológico
- **Backend:** Node.js + Express (`src/server.js`), ejecutándose en `PORT=3000`.
- **Base de datos:** SQLite3 (`incidencias.db`, generado automáticamente al iniciar desde `sql/schema.sql` mediante `src/db.js`).
  - Tabla `incidencias`: almacena el reporte original, campos estructurados extraídos por la IA y el estado (`Pendiente`, `En revisión`, `Resuelta`).
  - Tabla `logs_ia`: auditoría de cada llamada a la IA (`modelo`, `latencia_ms`, `tokens_usados`, `exito`).
- **Servicio de IA:** `src/aiService.js` usa `fetch` nativo contra la API REST de Google Gemini (`gemini-3.5-flash` por defecto, configurable con `AI_MODEL` en `.env`; `gemini-2.5-flash` ya no está disponible para cuentas nuevas) forzando salida JSON (`responseMimeType: "application/json"`).
- **Frontend:** HTML5, CSS3 y JavaScript Vanilla en un solo archivo (`public/index.html`) servido estáticamente por Express. Sin frameworks pesados.

## 3. Reglas Estrictas de Desarrollo
1. **Contrato JSON de la IA:** Cualquier cambio en `src/aiService.js` debe respetar exactamente estas claves de salida:
   `linea_produccion`, `equipo`, `categoria`, `severidad` (`Crítica`, `Alta`, `Media`, `Baja`), `linea_detenida` (boolean), `resumen_tecnico` y `accion_sugerida`.
2. **Trazabilidad y Tolerancia a Fallos:** Nunca eliminar el registro en `logs_ia`. Si la API de IA falla o devuelve un error, el servidor debe capturarlo, registrar `exito = 0` en `logs_ia` y responder con un mensaje controlado sin detener Node.js.
3. **Seguridad:** Nunca incluir claves API en el código fuente. Usar siempre `process.env.AI_API_KEY` desde `.env` (ignorado en `.gitignore` junto con `*.db` y `node_modules/`).
4. **Control de versiones:** Usar Conventional Commits en español (`feat:`, `fix:`, `docs:`, `refactor:`).

## 4. Comandos Útiles
- Iniciar servidor: `node src/server.js`
- Instalar dependencias: `npm install`

## 5. Próximos Pasos Pendientes (Roadmap)
- [x] Agregar tarjetas de KPIs en tiempo real en el frontend (total incidencias, paros activos, latencia promedio de IA) y filtro por severidad/estado.
- [x] Crear `docs/guia-usuario.md` (manual breve para supervisores de planta no técnicos).
- [x] Redactar un `README.md` profesional con el problema operativo, impacto medible, diagrama de arquitectura y pasos de instalación.
<<<<<<< HEAD
- [x] Preparar despliegue en nube gratuita: `render.yaml` (Blueprint), chequeo `/api/salud` y `DB_PATH` configurable.
- [ ] Base de datos persistente en la nube (el disco del plan gratuito de Render se borra en cada despliegue).
=======
- [ ] Preparar despliegue en nube gratuita (ej. Render o Railway).
>>>>>>> 340f56212d79e584d94e1242a62415767c47db19
