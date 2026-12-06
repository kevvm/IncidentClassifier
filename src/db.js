const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

<<<<<<< HEAD
// DB_PATH permite guardar la base en un disco persistente (p. ej. /var/data/incidencias.db en Render).
const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'incidencias.db');
const schemaPath = path.join(__dirname, '..', 'sql', 'schema.sql');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

=======
const dbPath = path.join(__dirname, '..', 'incidencias.db');
const schemaPath = path.join(__dirname, '..', 'sql', 'schema.sql');

>>>>>>> 340f56212d79e584d94e1242a62415767c47db19
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error al conectar con SQLite:', err.message);
  } else {
<<<<<<< HEAD
    console.log(`Conectado a la base de datos SQLite (${dbPath}).`);
=======
    console.log('Conectado a la base de datos SQLite.');
>>>>>>> 340f56212d79e584d94e1242a62415767c47db19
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