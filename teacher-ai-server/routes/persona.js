import { Router } from "express";
import Persona from "../schemas/Persona.js";

const router = Router();

// GET /api/persona - List all personas
router.get("/", async (req, res) => {
  try {
    const personas = await Persona.find().sort({ createdAt: -1 });
    res.json(personas);
  } catch (err) {
    console.error("List personas error:", err.message);
    res.status(500).json({ error: "Failed to fetch personas" });
  }
});

// GET /api/persona/:id - Get single persona
router.get("/:id", async (req, res) => {
  try {
    const persona = await Persona.findById(req.params.id);
    if (!persona) {
      return res.status(404).json({ error: "Persona not found" });
    }
    res.json(persona);
  } catch (err) {
    console.error("Get persona error:", err.message);
    res.status(500).json({ error: "Failed to fetch persona" });
  }
});

// POST /api/persona - Create new persona
router.post("/", async (req, res) => {
  try {
    const { name, subject, style, level, model, verbosity, teachingMode, difficulty } = req.body;

    if (!name || !subject || !style || !level) {
      return res.status(400).json({ error: "name, subject, style, and level are required" });
    }

    const persona = new Persona({
      name,
      subject,
      style,
      level,
      model: model || "auto",
      verbosity: verbosity || "medium",
      teachingMode: teachingMode || "step-by-step",
      difficulty: difficulty || "intermediate",
    });

    const saved = await persona.save();
    console.log(`✅ Persona created: ${saved.name} (${saved._id})`);
    res.status(201).json(saved);
  } catch (err) {
    console.error("Create persona error:", err.message);
    res.status(500).json({ error: "Failed to create persona" });
  }
});

// PUT /api/persona/:id - Update persona
router.put("/:id", async (req, res) => {
  try {
    const { name, subject, style, level, model, verbosity, teachingMode, difficulty } = req.body;

    const updated = await Persona.findByIdAndUpdate(
      req.params.id,
      { name, subject, style, level, model, verbosity, teachingMode, difficulty },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ error: "Persona not found" });
    }

    console.log(`✏️ Persona updated: ${updated.name}`);
    res.json(updated);
  } catch (err) {
    console.error("Update persona error:", err.message);
    res.status(500).json({ error: "Failed to update persona" });
  }
});

// DELETE /api/persona/:id - Delete persona
router.delete("/:id", async (req, res) => {
  try {
    const result = await Persona.findByIdAndDelete(req.params.id);
    if (!result) {
      return res.status(404).json({ error: "Persona not found" });
    }
    console.log(`🗑️ Persona deleted: ${result.name}`);
    res.json({ success: true, message: "Persona deleted" });
  } catch (err) {
    console.error("Delete persona error:", err.message);
    res.status(500).json({ error: "Failed to delete persona" });
  }
});

// GET /api/persona/export/all - Export all personas as JSON
router.get("/export/all", async (req, res) => {
  try {
    const personas = await Persona.find().lean();
    // Remove MongoDB-specific fields for clean export
    const cleaned = personas.map(({ _id, __v, createdAt, ...rest }) => rest);
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", "attachment; filename=personas_export.json");
    res.json(cleaned);
  } catch (err) {
    console.error("Export personas error:", err.message);
    res.status(500).json({ error: "Failed to export personas" });
  }
});

// POST /api/persona/import - Import multiple personas from JSON
router.post("/import", async (req, res) => {
  try {
    const { personas } = req.body;

    if (!personas || !Array.isArray(personas)) {
      return res.status(400).json({ error: "Expected { personas: [...] } array" });
    }

    const results = { imported: 0, skipped: 0, errors: [] };

    for (const p of personas) {
      try {
        // Map alternative field names
        const persona = new Persona({
          name: p.name || p.personaName,
          subject: p.subject,
          style: p.style || p.teachingStyle,
          level: p.level,
          model: p.model || "auto",
          verbosity: p.verbosity || "medium",
          teachingMode: p.teachingMode || "step-by-step",
          difficulty: p.difficulty || "intermediate",
        });

        await persona.save();
        results.imported++;
      } catch (saveErr) {
        results.skipped++;
        results.errors.push(`${p.name || p.personaName}: ${saveErr.message}`);
      }
    }

    console.log(`📥 Imported ${results.imported} personas (${results.skipped} skipped)`);
    res.json(results);
  } catch (err) {
    console.error("Import personas error:", err.message);
    res.status(500).json({ error: "Failed to import personas" });
  }
});

// DELETE /api/persona/all - Delete all personas (dangerous!)
router.delete("/all", async (req, res) => {
  try {
    const result = await Persona.deleteMany({});
    console.log(`🗑️ Deleted all ${result.deletedCount} personas`);
    res.json({ success: true, deleted: result.deletedCount });
  } catch (err) {
    console.error("Delete all personas error:", err.message);
    res.status(500).json({ error: "Failed to delete personas" });
  }
});

export default router;
