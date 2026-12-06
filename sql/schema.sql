CREATE TABLE IF NOT EXISTS incidencias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reporte_original TEXT NOT NULL,
    linea_produccion TEXT NOT NULL,
    equipo TEXT NOT NULL,
    categoria TEXT NOT NULL,
    severidad TEXT NOT NULL,
    linea_detenida INTEGER NOT NULL DEFAULT 0,
    resumen_tecnico TEXT NOT NULL,
    accion_sugerida TEXT NOT NULL,
    estado TEXT NOT NULL DEFAULT 'Pendiente',
    creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS logs_ia (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    incidencia_id INTEGER,
    modelo TEXT NOT NULL,
    latencia_ms INTEGER NOT NULL,
    tokens_usados INTEGER DEFAULT 0,
    exito INTEGER NOT NULL DEFAULT 1,
    creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (incidencia_id) REFERENCES incidencias(id)
);