# IncidentClassifier

**Triaje automático de fallas en planta industrial con IA.** Los supervisores de piso describen una falla en lenguaje natural ("se paró la llenadora de la línea 2, huele a quemado") y el sistema la convierte en un registro estructurado: línea, equipo, categoría, severidad, si la línea está detenida y la acción inmediata recomendada. Todo queda guardado y auditado en SQL.

![Node.js](https://img.shields.io/badge/Node.js-Express_5-339933?logo=node.js&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite&logoColor=white)
![Gemini](https://img.shields.io/badge/IA-Gemini_3.5_Flash-8E75B2?logo=googlegemini&logoColor=white)
![Frontend](https://img.shields.io/badge/Frontend-HTML_·_CSS_·_JS_Vanilla-F7DF1E?logo=javascript&logoColor=black)

![Panel de Incidencias con KPIs, formulario de reporte y lista priorizada por severidad](docs/captura-panel.png)

*Panel con incidencias reales clasificadas por la IA: los paros de línea y las críticas abiertas se destacan en rojo.*

---

## El problema operativo

En muchas plantas de manufactura, los reportes de falla llegan por radio, WhatsApp o papel y alguien los transcribe a mano en una hoja de cálculo. Eso genera:

- **Retraso en el triaje:** un paro de línea crítico puede esperar en la misma cola que un problema menor.
- **Datos inconsistentes:** cada persona escribe el equipo y la categoría a su manera ("banda", "conveyor", "transportador 1"), lo que hace imposible analizar tendencias.
- **Cero trazabilidad:** no queda registro de quién clasificó qué, cuándo ni con qué criterio.

## La solución

| Antes (manual) | Después (IncidentClassifier) |
| --- | --- |
| Transcripción manual a hoja de cálculo | El supervisor escribe tal como habla; la IA estructura el reporte |
| Severidad asignada a criterio de cada persona | Severidad estandarizada (`Crítica`, `Alta`, `Media`, `Baja`) |
| Nombres de equipos y categorías libres | Categorías cerradas y nombres de equipo normalizados |
| Los paros se detectan revisando la lista | Los paros activos y las críticas abiertas se muestran como KPIs en rojo |
| Sin registro del proceso | Cada llamada a la IA queda auditada (modelo, latencia, tokens, éxito o fallo) |

### Impacto medible

El propio sistema registra los datos necesarios para medir su impacto:

- **Tiempo de clasificación:** la latencia de cada llamada a la IA queda en `logs_ia.latencia_ms` y su promedio se muestra en el panel. Se puede comparar contra el tiempo que tomaba la captura manual.
- **Confiabilidad del servicio de IA:** tasa de éxito calculada a partir de `logs_ia.exito`.
- **Costo por reporte:** tokens consumidos por llamada en `logs_ia.tokens_usados`.
- **Tiempo de atención:** cada incidencia guarda su fecha de creación y su estado (`Pendiente` → `En revisión` → `Resuelta`).

---

## Funcionalidades

- **Clasificación con IA** de reportes en texto libre, con salida JSON forzada y validada contra un contrato fijo.
- **Panel en tiempo real** con KPIs: incidencias abiertas, paros de línea activos, críticas sin resolver y latencia promedio de la IA.
- **Lista priorizada** (críticas primero) con filtros por severidad, estado y línea, opción "solo paros" y búsqueda de texto.
- **Flujo de atención:** cambio de estado directamente desde la lista.
- **Tolerancia a fallos:** si el modelo principal está saturado o no responde, el servidor reintenta automáticamente con un modelo de respaldo. Si ambos fallan, responde con un mensaje controlado, registra cada intento y sigue funcionando.
- **Diseño responsivo** con modo oscuro, pensado para usarse también desde el celular en piso de planta.

---

## Arquitectura

```mermaid
flowchart LR
    S["👷 Supervisor de piso<br/>(navegador / celular)"]

    subgraph Servidor["Servidor Node.js + Express"]
        F["public/index.html<br/>Panel (JS Vanilla)"]
        API["src/server.js<br/>API REST"]
        IA["src/aiService.js<br/>Cliente IA + validación"]
    end

    G[("Google Gemini<br/>gemini-3.5-flash")]
    R[("Modelo de respaldo<br/>gemini-3.5-flash-lite")]
    DB[("SQLite<br/>incidencias.db")]

    S -- "HTTP" --> F
    F -- "fetch /api/*" --> API
    API --> IA
    IA -- "prompt + JSON forzado" --> G
    G -- "JSON estructurado" --> IA
    IA -. "si está saturado o tarda > 20 s" .-> R
    R -. "JSON estructurado" .-> IA
    API -- "incidencias" --> DB
    API -- "logs_ia (auditoría)" --> DB
```

### Flujo de un reporte

1. El supervisor escribe el reporte en el panel y lo envía a `POST /api/incidencias/procesar`.
2. `aiService.js` envía el texto a Gemini con `responseMimeType: "application/json"` para forzar una respuesta JSON, y con razonamiento mínimo (`thinkingLevel: "minimal"`) para responder en pocos segundos.
3. Si el modelo principal responde con error temporal (saturación, límite de cuota) o no contesta en 20 s, se **reintenta automáticamente con el modelo de respaldo**.
4. La respuesta se **valida y normaliza** contra el contrato (severidad y categoría solo aceptan valores permitidos).
5. La incidencia se guarda en `incidencias` y **cada intento** queda registrado en `logs_ia`, tanto los exitosos como los fallidos.
6. El panel se actualiza con la nueva incidencia y los KPIs recalculados.

### Contrato JSON de la IA

```json
{
  "linea_produccion": "Línea 2",
  "equipo": "Llenadora",
  "categoria": "Eléctrica",
  "severidad": "Crítica",
  "linea_detenida": true,
  "resumen_tecnico": "Motor principal de llenadora con sobrecalentamiento y disparo de térmico",
  "accion_sugerida": "Bloquear y etiquetar (LOTO), revisar motor y protección térmica"
}
```

### Modelo de datos

| Tabla | Propósito | Campos clave |
| --- | --- | --- |
| `incidencias` | Reporte original y datos estructurados | `severidad`, `linea_detenida`, `estado`, `creado_en` |
| `logs_ia` | Auditoría de cada llamada a la IA | `modelo`, `latencia_ms`, `tokens_usados`, `exito` |

El esquema completo está en [`sql/schema.sql`](sql/schema.sql) y se crea automáticamente al iniciar el servidor.

---

## API REST

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/incidencias` | Lista todas las incidencias, críticas primero |
| `GET` | `/api/kpis` | Indicadores: abiertas, paros activos, críticas, latencia y tasa de éxito de la IA |
| `POST` | `/api/incidencias/procesar` | Clasifica un reporte con IA y lo guarda. Body: `{ "reporte": "texto" }` |
| `PATCH` | `/api/incidencias/:id` | Cambia el estado. Body: `{ "estado": "En revisión" }` |
<<<<<<< HEAD
| `GET` | `/api/salud` | Chequeo de salud (base de datos y configuración de IA), usado por Render |
=======
>>>>>>> 340f56212d79e584d94e1242a62415767c47db19

Códigos de respuesta: `201` creado, `400` datos inválidos, `404` incidencia inexistente, `502` fallo de la IA (controlado, con un mensaje que explica la causa), `503` falta configurar la API key.

---

## Instalación y uso

### Requisitos

<<<<<<< HEAD
- [Node.js](https://nodejs.org/) 20 o superior (usa `fetch` nativo)
=======
- [Node.js](https://nodejs.org/) 18 o superior (usa `fetch` nativo)
>>>>>>> 340f56212d79e584d94e1242a62415767c47db19
- Una API key gratuita de [Google AI Studio](https://aistudio.google.com/apikey)

### Pasos

```bash
# 1. Clonar el repositorio
git clone https://github.com/kevvm/IncidentClassifier.git
cd IncidentClassifier

# 2. Instalar dependencias
npm install

# 3. Configurar variables de entorno
cp .env.example .env
# Edita .env y coloca tu clave en AI_API_KEY

# 4. Iniciar el servidor
npm start
```

Abre **http://localhost:3000** en el navegador. La base de datos `incidencias.db` se crea sola en el primer arranque. Al iniciar, la consola muestra el modelo en uso y avisa si falta la API key.

| Comando | Uso |
| --- | --- |
| `npm start` | Producción. Si cambias `.env`, reinicia el servidor a mano. |
| `npm run dev` | Desarrollo. Se reinicia solo al guardar cambios en `src/` o en `.env`. |

¿Eres supervisor de planta y solo vas a usar el panel? Consulta la **[guía de uso](docs/guia-usuario.md)**.

### Variables de entorno

| Variable | Descripción | Valor por defecto |
| --- | --- | --- |
| `AI_API_KEY` | Clave de la API de Google Gemini | *(obligatoria)* |
| `PORT` | Puerto del servidor | `3000` |
| `AI_MODEL` | Modelo de Gemini a usar | `gemini-3.5-flash` |
| `AI_MODEL_RESPALDO` | Modelo que se usa si el principal está saturado o no responde | `gemini-3.5-flash-lite` |
<<<<<<< HEAD
| `DB_PATH` | Ruta del archivo SQLite (útil con un disco persistente en la nube) | `./incidencias.db` |
=======
>>>>>>> 340f56212d79e584d94e1242a62415767c47db19

### Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| *"El servidor no tiene configurada la API Key"* | `.env` vacío o con el texto de ejemplo | Pega tu clave en `AI_API_KEY` y reinicia el servidor |
| *"La API Key de la IA fue rechazada"* | Clave incompleta, inválida o revocada | Copia la clave con el botón de copiar de AI Studio |
| *"El modelo de IA configurado no está disponible"* | Google retiró el modelo para tu cuenta | Cambia `AI_MODEL` en `.env` |
| *"El servicio de IA de Google está saturado"* | Alta demanda en Google (error 503) | Espera unos minutos; el respaldo ya se intentó |
| La consola dice *"El puerto 3000 ya está en uso"* | Hay otro servidor abierto | Ciérralo con Ctrl + C o cambia `PORT` en `.env` |
| Cambié `.env` y no pasa nada | El servidor solo lee `.env` al arrancar | Reinícialo, o usa `npm run dev` |

---

<<<<<<< HEAD
## Despliegue en Render

El repositorio incluye un [`render.yaml`](render.yaml) (Blueprint) que configura el servicio automáticamente: instala con `npm ci`, arranca con `npm start` y vigila `/api/salud`.

1. Crea una cuenta en [render.com](https://render.com) e inicia sesión con GitHub.
2. En el panel: **New → Blueprint** y elige este repositorio.
3. Render pedirá el valor de **`AI_API_KEY`**: pega tu clave de Google AI Studio. La clave nunca se guarda en el repositorio.
4. Pulsa **Apply / Deploy**. En unos minutos tendrás una URL pública del tipo `https://incidentclassifier.onrender.com`.

Cada push a `main` vuelve a desplegar la app automáticamente.

> **Limitaciones del plan gratuito**
> - **Los datos no son permanentes:** el disco del plan gratuito se borra en cada despliegue o reinicio, así que las incidencias registradas se pierden. Para conservarlas, agrega un [disco persistente](https://render.com/docs/disks) (plan de pago), móntalo en `/var/data` y define `DB_PATH=/var/data/incidencias.db`.
> - **Arranque en frío:** el servicio se suspende tras ~15 minutos sin visitas, y la primera visita después tarda unos segundos en despertar.

---

=======
>>>>>>> 340f56212d79e584d94e1242a62415767c47db19
## Estructura del proyecto

```
IncidentClassifier/
├── docs/
│   ├── guia-usuario.md     # Manual para supervisores de planta
│   └── captura-panel.png   # Captura usada en este README
├── public/
│   └── index.html      # Panel: KPIs, formulario, lista y filtros
├── sql/
│   └── schema.sql      # Tablas incidencias y logs_ia
├── src/
│   ├── server.js       # API REST con Express
│   ├── aiService.js    # Integración con Gemini y validación del contrato JSON
│   └── db.js           # Conexión a SQLite e inicialización del esquema
├── .env.example        # Plantilla de variables de entorno
<<<<<<< HEAD
├── render.yaml         # Configuración de despliegue en Render
=======
>>>>>>> 340f56212d79e584d94e1242a62415767c47db19
└── package.json
```

---

## Decisiones técnicas

- **SQLite en lugar de un servidor de base de datos:** no requiere instalación, es fácil de desplegar y es suficiente para el volumen de una planta. El SQL es estándar y se puede migrar a PostgreSQL.
- **JSON forzado + validación propia:** aunque se le pide JSON a la IA, el servidor no confía ciegamente en la respuesta. Normaliza valores fuera de catálogo para que la base de datos siempre tenga datos consistentes.
- **Auditoría obligatoria:** cada llamada a la IA se registra, incluso cuando falla, para poder medir costo, latencia y confiabilidad.
- **Resiliencia ante el proveedor de IA:** los modelos de IA en la nube se saturan o se retiran sin aviso. Por eso el modelo es configurable, hay un modelo de respaldo con reintento automático y un tiempo máximo por intento, y cada tipo de error tiene su propio mensaje para el usuario.
- **Latencia baja:** clasificar un reporte no requiere razonamiento largo, así que se usa el nivel de razonamiento mínimo del modelo. En pruebas, esto bajó la respuesta de decenas de segundos a 1–3 s cuando el servicio no está saturado.
- **Frontend sin frameworks:** un solo archivo HTML con JavaScript Vanilla. Carga rápido en dispositivos modestos de planta y no necesita paso de compilación.
- **Seguridad básica:** la API key solo vive en `.env`, viaja en una cabecera HTTP (no en la URL) y todo texto se escapa antes de mostrarse para evitar inyección de HTML (XSS).

---

## Próximos pasos

- [x] Tarjetas de KPIs en tiempo real y filtros por severidad y estado
- [x] README profesional
- [x] Guía de usuario para supervisores de planta ([`docs/guia-usuario.md`](docs/guia-usuario.md))
<<<<<<< HEAD
- [x] Configuración de despliegue en Render ([`render.yaml`](render.yaml))
- [ ] Base de datos persistente en la nube (disco de Render o PostgreSQL)
=======
- [ ] Despliegue en nube gratuita (Render o Railway)
>>>>>>> 340f56212d79e584d94e1242a62415767c47db19
- [ ] Pruebas automatizadas de la API

---

## Autor

**Kevin** · [GitHub @kevvm](https://github.com/kevvm)

Proyecto de portafolio enfocado en automatización industrial, integración de APIs de IA y trazabilidad de datos.
