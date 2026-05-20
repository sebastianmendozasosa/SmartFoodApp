const express = require("express");
const router  = express.Router();
const db      = require("../db");

// GET /api/alimentos
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT a.id, a.nombre AS name, c.nombre AS category,
             u.nombre AS unit, a.dias_caducidad AS days,
             IF(a.activo, 'Activo', 'Inactivo') AS status
      FROM alimentos a
      JOIN categorias  c ON c.id = a.categoria_id
      JOIN unidades    u ON u.id = a.unidad_id
      ORDER BY a.id
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/alimentos
router.post("/", async (req, res) => {
  try {
    const { name, category, unit, days, status } = req.body;
    const [catRow] = await db.query("SELECT id FROM categorias WHERE nombre = ?", [category]);
    const [unitRow] = await db.query("SELECT id FROM unidades WHERE nombre = ?", [unit]);
    if (!catRow.length || !unitRow.length) return res.status(400).json({ error: "Categoría o unidad no válida" });

    const [result] = await db.query(
      "INSERT INTO alimentos (nombre, categoria_id, unidad_id, dias_caducidad, activo) VALUES (?,?,?,?,?)",
      [name, catRow[0].id, unitRow[0].id, days, status === "Activo" ? 1 : 0]
    );
    res.json({ id: result.insertId, name, category, unit, days, status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/alimentos/:id
router.put("/:id", async (req, res) => {
  try {
    const { name, category, unit, days, status } = req.body;
    const [catRow]  = await db.query("SELECT id FROM categorias WHERE nombre = ?", [category]);
    const [unitRow] = await db.query("SELECT id FROM unidades   WHERE nombre = ?", [unit]);
    if (!catRow.length || !unitRow.length) return res.status(400).json({ error: "Categoría o unidad no válida" });

    await db.query(
      "UPDATE alimentos SET nombre=?, categoria_id=?, unidad_id=?, dias_caducidad=?, activo=? WHERE id=?",
      [name, catRow[0].id, unitRow[0].id, days, status === "Activo" ? 1 : 0, req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/alimentos/:id
router.delete("/:id", async (req, res) => {
  try {
    await db.query("DELETE FROM alimentos WHERE id = ?", [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
