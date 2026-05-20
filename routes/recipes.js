const express = require("express");
const router = express.Router();
const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "AIzaSyAd_vZMnCHBvwkplcm7EzFE3eNg0bXGQyE"
});

/**
 * POST /api/recipes/generate
 * Body: { inventory: [ { name, quantity, unit, expirationDays } ] }
 */
router.post("/generate", async (req, res) => {
  try {
    const { inventory = [] } = req.body;

    if (!inventory.length) {
      return res.status(400).json({ error: "El inventario está vacío." });
    }

    // Construir lista de alimentos para el prompt
    const foodList = inventory
      .map(item => `- ${item.name} (${item.quantity} ${item.unit}${item.expirationDays !== undefined ? `, caduca en ${item.expirationDays} días` : ""})`)
      .join("\n");

    const prompt = `Genera recetas con los alimentos del inventario.\n\nInventario disponible:\n${foodList}\n\nPor favor sugiere 3 recetas creativas que aprovechen principalmente los ingredientes próximos a caducar. Para cada receta incluye: nombre, ingredientes del inventario que usa, instrucciones breves (3-4 pasos) y por qué es una buena idea hacerla ahora. Responde en español.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt
    });

    res.json({ recipes: response.text });
  } catch (err) {
    console.error("Error al generar recetas:", err);
    res.status(500).json({ error: "Error al comunicarse con la IA. Verifica tu API key de Gemini." });
  }
});

module.exports = router;
