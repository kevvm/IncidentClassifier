const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'incidencias.db');
const schemaPath = path.join(__dirname, '..', 'sql', 'schema.sql');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error al conectar con SQLite:', err.message);
  } else {
    console.log('Conectado a la base de datos SQLite.');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    db.exec(schema, (schemaErr) => {
      if (schemaErr) {
        console.error('Error al inicializar tablas:', schemaErr.message);
      } else {
        console.log('Tablas SQL verificadas correctamente.');
      }
    });
  }
});

module.exports = db;