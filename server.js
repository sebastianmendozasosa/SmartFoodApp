require("dotenv").config();
const express = require("express");
const path    = require("path");

const recipesRouter   = require("./routes/recipes");
const alimentosRouter = require("./routes/alimentos");
const inventarioRouter= require("./routes/inventario");

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/assets", express.static(path.join(__dirname, "public")));

// ─── LOGIN ────────────────────────────────────────────────────
const CREDENTIALS = { username: "admin", password: "root" };

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "login.html"));
});

app.post("/login", (req, res) => {
  const { username, password } = req.body;
  if (username === CREDENTIALS.username && password === CREDENTIALS.password) {
    res.json({ success: true });
  } else {
    res.status(401).json({ success: false, message: "Usuario o contraseña incorrectos" });
  }
});

app.get("/dashboard", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ─── API ──────────────────────────────────────────────────────
app.use("/api/alimentos",  alimentosRouter);
app.use("/api/inventario", inventarioRouter);
app.use("/api/recipes",    recipesRouter);

// ─── START ────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅  SmartFood corriendo en http://localhost:${PORT}`);
});
