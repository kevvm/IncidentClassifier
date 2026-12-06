// gemini-2.5-flash ya no está disponible para cuentas nuevas; ambos modelos se pueden cambiar en .env.
const MODELO = (process.env.AI_MODEL || 'gemini-3.5-flash').trim();
// Si el modelo principal está saturado o tarda demasiado, se reintenta con este.
const MODELO_RESPALDO = (process.env.AI_MODEL_RESPALDO || 'gemini-3.5-flash-lite').trim();

// Tiempo máximo por intento. Con dos intentos, el peor caso queda por debajo de ~45 s.
const TIMEOUT_POR_INTENTO_MS = 20000;

// Errores temporales del proveedor: ante estos vale la pena probar con el modelo de respaldo.
const ERRORES_REINTENTABLES = ['IA_NO_DISPONIBLE', 'TIEMPO_AGOTADO', 'LIMITE_CUOTA', 'MODELO_NO_DISPONIBLE'];

const SEVERIDADES = ['Crítica', 'Alta', 'Media', 'Baja'];
const CATEGORIAS = ['Eléctrica', 'Mecánica', 'Seguridad', 'Calidad', 'Operativa'];

// Texto de ejemplo de .env.example: si sigue ahí, la clave no se ha configurado.
const PLACEHOLDER_API_KEY = 'tu_clave_de_google_gemini_aqui';

function apiKeyConfigurada() {
  const clave = (process.env.AI_API_KEY || '').trim();
  return clave !== '' && clave !== PLACEHOLDER_API_KEY;
}

/**
 * Valida y normaliza la respuesta de la IA para garantizar el contrato JSON:
 * linea_produccion, equipo, categoria, severidad, linea_detenida, resumen_tecnico, accion_sugerida.
 */
function normalizarResultado(crudo) {
  if (!crudo || typeof crudo !== 'object') {
    throw new Error('La IA no devolvió un objeto JSON válido.');
  }

  const texto = (valor, porDefecto) =>
    typeof valor === 'string' && valor.trim() ? valor.trim() : porDefecto;

  const severidad = SEVERIDADES.includes(crudo.severidad) ? crudo.severidad : 'Media';
  const categoria = CATEGORIAS.includes(crudo.categoria) ? crudo.categoria : 'Operativa';

  return {
    linea_produccion: texto(crudo.linea_produccion, 'No especificada'),
    equipo: texto(crudo.equipo, 'No identificado'),
    categoria,
    severidad,
    linea_detenida: crudo.linea_detenida === true || crudo.linea_detenida === 'true',
    resumen_tecnico: texto(crudo.resumen_tecnico, 'Sin resumen disponible'),
    accion_sugerida: texto(crudo.accion_sugerida, 'Inspección en sitio por técnico de turno')
  };
}

function construirPrompt(textoReporte) {
  return `Eres un ingeniero de mantenimiento industrial. Analiza el siguiente reporte de falla en planta y extrae los datos en formato JSON exacto con estas claves:
- "linea_produccion": string ("Línea 1", "Línea 2", "Línea 3" o "No especificada")
- "equipo": string (nombre estandarizado de la máquina)
- "categoria": string ("Eléctrica", "Mecánica", "Seguridad", "Calidad" u "Operativa")
- "severidad": string ("Crítica", "Alta", "Media" o "Baja")
- "linea_detenida": boolean (true si la producción está parada, false si sigue operando)
- "resumen_tecnico": string (máximo 15 palabras)
- "accion_sugerida": string (acción inmediata recomendada para el técnico)

Reporte del operador: """${textoReporte}"""`;
}

function crearError(mensaje, { tipo, latenciaMs, modelo }) {
  const error = new Error(mensaje);
  error.tipo = tipo;
  error.latenciaMs = latenciaMs;
  error.modelo = modelo;
  return error;
}

/** Hace una sola llamada a un modelo concreto. Lanza un error con `tipo` si falla. */
async function llamarModelo(modelo, prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;
  const inicio = Date.now();

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // La clave va en cabecera (no en la URL) para que no aparezca en logs de proxies.
        'x-goog-api-key': process.env.AI_API_KEY.trim()
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          // Clasificar no requiere razonamiento largo: "minimal" reduce mucho la latencia.
          thinkingConfig: { thinkingLevel: 'minimal' }
        }
      }),
      signal: AbortSignal.timeout(TIMEOUT_POR_INTENTO_MS)
    });
  } catch (errorRed) {
    const timeout = errorRed.name === 'TimeoutError';
    throw crearError(
      timeout
        ? `${modelo} no respondió en ${TIMEOUT_POR_INTENTO_MS / 1000} s`
        : `No se pudo conectar con la IA (${modelo}): ${errorRed.message}`,
      { tipo: timeout ? 'TIEMPO_AGOTADO' : 'IA_NO_DISPONIBLE', latenciaMs: Date.now() - inicio, modelo }
    );
  }

  const latenciaMs = Date.now() - inicio;

  if (!response.ok) {
    const errorTexto = await response.text();
    let tipo;
    if (response.status === 400 && /API key|API_KEY/i.test(errorTexto)) tipo = 'API_KEY_INVALIDA';
    else if (response.status === 401 || response.status === 403) tipo = 'API_KEY_INVALIDA';
    else if (response.status === 404) tipo = 'MODELO_NO_DISPONIBLE';
    else if (response.status === 429) tipo = 'LIMITE_CUOTA';
    else if (response.status >= 500) tipo = 'IA_NO_DISPONIBLE';
    throw crearError(`Error API IA ${modelo} (${response.status}): ${errorTexto}`, { tipo, latenciaMs, modelo });
  }

  const data = await response.json();
  const textoJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textoJson) {
    throw crearError(`${modelo} respondió sin contenido (posible bloqueo de seguridad).`, { latenciaMs, modelo });
  }

  let crudo;
  try {
    crudo = JSON.parse(textoJson);
  } catch {
    throw crearError(`${modelo} devolvió JSON mal formado.`, { latenciaMs, modelo });
  }

  return {
    resultado: normalizarResultado(crudo),
    modelo,
    latenciaMs,
    tokensUsados: data.usageMetadata?.totalTokenCount || 0
  };
}

/**
 * Clasifica un reporte. Prueba el modelo principal y, si falla por un error temporal,
 * el modelo de respaldo. Devuelve también los intentos fallidos para registrarlos en logs_ia.
 */
async function clasificarReporte(textoReporte) {
  if (!apiKeyConfigurada()) {
    throw crearError('AI_API_KEY no está configurada en el archivo .env (vacía o con el texto de ejemplo)', {
      tipo: 'SIN_API_KEY',
      latenciaMs: 0,
      modelo: MODELO
    });
  }

  const prompt = construirPrompt(textoReporte);
  const modelos = [...new Set([MODELO, MODELO_RESPALDO].filter(Boolean))];
  const intentosFallidos = [];

  for (const modelo of modelos) {
    try {
      const exito = await llamarModelo(modelo, prompt);
      return { ...exito, intentosFallidos };
    } catch (error) {
      intentosFallidos.push({ modelo, latenciaMs: error.latenciaMs || 0, mensaje: error.message });
      const quedanModelos = modelo !== modelos[modelos.length - 1];
      if (!quedanModelos || !ERRORES_REINTENTABLES.includes(error.tipo)) {
        error.intentosFallidos = intentosFallidos;
        throw error;
      }
      console.warn(`Reintentando con ${MODELO_RESPALDO}: ${error.message.slice(0, 120)}`);
    }
  }
}

module.exports = { clasificarReporte, apiKeyConfigurada, MODELO, MODELO_RESPALDO };
