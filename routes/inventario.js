const express = require("express");
const router  = express.Router();
const db      = require("../db");

// GET /api/inventario
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT i.id, i.alimento_id AS foodId, a.nombre AS foodName,
             i.cantidad AS quantity, u.nombre AS unit,
             DATE_FORMAT(i.fecha_compra,    '%Y-%m-%d') AS purchaseDate,
             DATE_FORMAT(i.fecha_caducidad, '%Y-%m-%d') AS expirationDate,
             ub.nombre AS location, i.estado AS status, i.origen AS origin
      FROM inventario i
      JOIN alimentos  a  ON a.id  = i.alimento_id
      JOIN unidades   u  ON u.id  = i.unidad_id
      JOIN ubicaciones ub ON ub.id = i.ubicacion_id
      ORDER BY i.id
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/inventario
router.post("/", async (req, res) => {
  try {
    const { foodId, quantity, unit, purchaseDate, expirationDate, location, status, origin } = req.body;
    const [unitRow] = await db.query("SELECT id FROM unidades    WHERE nombre = ?", [unit]);
    const [locRow]  = await db.query("SELECT id FROM ubicaciones WHERE nombre = ?", [location]);
    if (!unitRow.length || !locRow.length) return res.status(400).json({ error: "Unidad o ubicación no válida" });

    const [result] = await db.query(
      `INSERT INTO inventario
        (alimento_id, cantidad, unidad_id, fecha_compra, fecha_caducidad, ubicacion_id, estado, origen)
       VALUES (?,?,?,?,?,?,?,?)`,
      [foodId, quantity, unitRow[0].id, purchaseDate, expirationDate, locRow[0].id, status, origin]
    );
    res.json({ id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/inventario/:id
router.put("/:id", async (req, res) => {
  try {
    const { foodId, quantity, unit, purchaseDate, expirationDate, location, status, origin } = req.body;
    const [unitRow] = await db.query("SELECT id FROM unidades    WHERE nombre = ?", [unit]);
    const [locRow]  = await db.query("SELECT id FROM ubicaciones WHERE nombre = ?", [location]);
    if (!unitRow.length || !locRow.length) return res.status(400).json({ error: "Unidad o ubicación no válida" });

    await db.query(
      `UPDATE inventario SET
        alimento_id=?, cantidad=?, unidad_id=?, fecha_compra=?,
        fecha_caducidad=?, ubicacion_id=?, estado=?, origen=?
       WHERE id=?`,
      [foodId, quantity, unitRow[0].id, purchaseDate, expirationDate, locRow[0].id, status, origin, req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/inventario/:id/estado  (cambio rápido de estado desde la tabla)
router.patch("/:id/estado", async (req, res) => {
  try {
    const { status } = req.body;
    await db.query("UPDATE inventario SET estado = ? WHERE id = ?", [status, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/inventario/:id
router.delete("/:id", async (req, res) => {
  try {
    await db.query("DELETE FROM inventario WHERE id = ?", [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
