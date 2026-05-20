const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host:     process.env.DB_HOST     || "localhost",
  port:     Number(process.env.DB_PORT) || 3306,
  user:     process.env.DB_USER     || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME     || "smartfood",
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
  timezone: "local"
});

// Verificar conexión al iniciar
pool.getConnection()
  .then(conn => {
    console.log("✅  MySQL conectado:", process.env.DB_HOST, "/", process.env.DB_NAME);
    conn.release();
  })
  .catch(err => {
    console.error("❌  Error de conexión MySQL:", err.message);
    console.error("    Verifica las credenciales en el archivo .env");
  });

module.exports = pool;
