require('dotenv').config();
const express = require('express');
const path = require('path');
const db = require('./db');
const { clasificarReporte, apiKeyConfigurada, MODELO, MODELO_RESPALDO } = require('./aiService');

const app = express();
const PORT = process.env.PORT || 3000;

const ESTADOS_VALIDOS = ['Pendiente', 'En revisión', 'Resuelta'];
const MAX_LARGO_REPORTE = 2000;

app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

// Registra cada llamada a la IA (éxito o fallo) para trazabilidad.
function registrarLogIA({ incidenciaId = null, modelo = MODELO, latenciaMs = 0, tokensUsados = 0, exito }) {
  db.run(
    `INSERT INTO logs_ia (incidencia_id, modelo, latencia_ms, tokens_usados, exito) VALUES (?, ?, ?, ?, ?)`,
    [incidenciaId, modelo, latenciaMs, tokensUsados, exito ? 1 : 0],
    (err) => {
      if (err) console.error('No se pudo registrar el log de IA:', err.message);
    }
  );
}

<<<<<<< HEAD
// Chequeo de salud para la plataforma de despliegue (Render reinicia el servicio si falla).
app.get('/api/salud', (req, res) => {
  db.get('SELECT 1 AS ok', [], (err) => {
    if (err) return res.status(503).json({ estado: 'error', detalle: 'Base de datos no disponible' });
    res.json({ estado: 'ok', modelo: MODELO, ia_configurada: apiKeyConfigurada() });
  });
});

=======
>>>>>>> 340f56212d79e584d94e1242a62415767c47db19
// 1. Obtener todas las incidencias (priorizando Críticas y Altas)
app.get('/api/incidencias', (req, res) => {
  const sql = `
    SELECT * FROM incidencias
    ORDER BY
      CASE severidad
        WHEN 'Crítica' THEN 1
        WHEN 'Alta' THEN 2
        WHEN 'Media' THEN 3
        ELSE 4
      END,
      creado_en DESC
  `;
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// 2. Indicadores operativos (KPIs) para el panel
app.get('/api/kpis', (req, res) => {
  const sql = `
    SELECT
      (SELECT COUNT(*) FROM incidencias) AS total,
      (SELECT COUNT(*) FROM incidencias WHERE estado != 'Resuelta') AS abiertas,
      (SELECT COUNT(*) FROM incidencias WHERE linea_detenida = 1 AND estado != 'Resuelta') AS paros_activos,
      (SELECT COUNT(*) FROM incidencias WHERE severidad = 'Crítica' AND estado != 'Resuelta') AS criticas_abiertas,
      (SELECT ROUND(AVG(latencia_ms)) FROM logs_ia WHERE exito = 1) AS latencia_promedio_ms,
      (SELECT COUNT(*) FROM logs_ia) AS llamadas_ia,
      (SELECT COUNT(*) FROM logs_ia WHERE exito = 1) AS llamadas_exitosas
  `;
  db.get(sql, [], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(row);
  });
});

// 3. Procesar un nuevo reporte con IA y guardar en SQL
app.post('/api/incidencias/procesar', async (req, res) => {
  const reporte = typeof req.body?.reporte === 'string' ? req.body.reporte.trim() : '';
  if (!reporte) {
    return res.status(400).json({ error: 'El texto del reporte es obligatorio.' });
  }
  if (reporte.length > MAX_LARGO_REPORTE) {
    return res.status(400).json({ error: `El reporte no puede superar ${MAX_LARGO_REPORTE} caracteres.` });
  }

  let clasificacion;
  try {
    clasificacion = await clasificarReporte(reporte);
  } catch (error) {
    console.error('Fallo al procesar con IA:', error.message);
    // Cada intento (principal y respaldo) queda en logs_ia con exito = 0.
    const intentos = error.intentosFallidos?.length
      ? error.intentosFallidos
      : [{ modelo: error.modelo || MODELO, latenciaMs: error.latenciaMs || 0 }];
    intentos.forEach((i) => registrarLogIA({ modelo: i.modelo, latenciaMs: i.latenciaMs, exito: false }));
    const mensajes = {
      SIN_API_KEY: 'El servidor no tiene configurada la API Key de la IA (AI_API_KEY en .env). Avisa a sistemas.',
      API_KEY_INVALIDA: 'La API Key de la IA fue rechazada (inválida o revocada). Avisa a sistemas.',
      MODELO_NO_DISPONIBLE: `El modelo de IA configurado (${MODELO}) no está disponible. Avisa a sistemas para cambiar AI_MODEL en .env.`,
      TIEMPO_AGOTADO: 'La IA tardó demasiado en responder (servicio de Google saturado). Inténtalo de nuevo en un momento.',
      LIMITE_CUOTA: 'Se alcanzó el límite de uso de la IA. Espera un minuto e inténtalo de nuevo.',
      IA_NO_DISPONIBLE: 'El servicio de IA de Google está saturado en este momento. Inténtalo de nuevo en unos minutos.'
    };
    const mensaje = mensajes[error.tipo] || 'No se pudo procesar el reporte con la IA. Inténtalo de nuevo en un momento.';
    return res.status(error.tipo === 'SIN_API_KEY' ? 503 : 502).json({ error: mensaje });
  }

  const { resultado, modelo, latenciaMs, tokensUsados, intentosFallidos } = clasificacion;

  // Si el modelo principal falló antes de que respondiera el de respaldo, ese intento también se audita.
  intentosFallidos.forEach((i) => registrarLogIA({ modelo: i.modelo, latenciaMs: i.latenciaMs, exito: false }));

  const insertIncidencia = `
    INSERT INTO incidencias
    (reporte_original, linea_produccion, equipo, categoria, severidad, linea_detenida, resumen_tecnico, accion_sugerida)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    reporte,
    resultado.linea_produccion,
    resultado.equipo,
    resultado.categoria,
    resultado.severidad,
    resultado.linea_detenida ? 1 : 0,
    resultado.resumen_tecnico,
    resultado.accion_sugerida
  ];

  db.run(insertIncidencia, params, function (err) {
    // La llamada a la IA sí ocurrió: se registra aunque falle el guardado.
    registrarLogIA({ incidenciaId: err ? null : this.lastID, modelo, latenciaMs, tokensUsados, exito: true });

    if (err) return res.status(500).json({ error: 'La IA respondió, pero no se pudo guardar la incidencia.' });

    res.status(201).json({
      id: this.lastID,
      ...resultado,
      estado: 'Pendiente',
      auditoria: { modelo, latenciaMs, tokensUsados, reintentos: intentosFallidos.length }
    });
  });
});

// 4. Actualizar estado de atención (Pendiente -> En revisión -> Resuelta)
app.patch('/api/incidencias/:id', (req, res) => {
  const { estado } = req.body || {};
  if (!ESTADOS_VALIDOS.includes(estado)) {
    return res.status(400).json({ error: `Estado inválido. Valores permitidos: ${ESTADOS_VALIDOS.join(', ')}.` });
  }

  db.run(`UPDATE incidencias SET estado = ? WHERE id = ?`, [estado, req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Incidencia no encontrada.' });
    res.json({ actualizado: true, id: Number(req.params.id), estado });
  });
});

const servidor = app.listen(PORT, (err) => {
  if (err) return; // lo maneja el evento 'error' de abajo
  console.log(`Servidor corriendo en http://localhost:${PORT} · modelo de IA: ${MODELO} (respaldo: ${MODELO_RESPALDO})`);
  if (!apiKeyConfigurada()) {
    console.warn('⚠️  AI_API_KEY no está configurada en .env (vacía o con el texto de ejemplo): la clasificación con IA no funcionará.');
  }
});

servidor.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`❌ El puerto ${PORT} ya está en uso: probablemente hay otro servidor de IncidentClassifier abierto.`);
    console.error('   Ciérralo (Ctrl + C en su terminal) o cambia PORT en .env, y vuelve a intentarlo.');
  } else {
    console.error('❌ No se pudo iniciar el servidor:', err.message);
  }
  process.exit(1);
});
