// ── RAG Upload & Management Routes ──────────────────────────
import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { dirname } from "path";
import { ingestPDF, ingestText } from "../rag/ingest.js";
import { getStats, clearSubject } from "../rag/vectorStore.js";
import { getStatsMongo, clearSubjectMongo, listDocuments, deleteDocument } from "../rag/mongoStore.js";

// Use MongoDB for RAG storage (set USE_MONGO_RAG=true in .env to enable)
const USE_MONGO = process.env.USE_MONGO_RAG === "true";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const UPLOAD_DIR = path.join(__dirname, "..", "knowledge", "pdfs");

// Ensure upload directory exists
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Multer config — accept PDFs up to 20 MB
const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed"), false);
    }
  },
});

const router = Router();

// ── POST /api/rag/ingest — Upload & ingest a PDF ───────────
router.post("/ingest", upload.single("file"), async (req, res) => {
  let pdfPath = null;

  try {
    const file = req.file;
    const subject = req.body.subject || "general";

    if (!file) {
      return res.status(400).json({ error: "No PDF file uploaded" });
    }

    // ── Fix 2: Pre-validate before ingestion ──
    // Reject hidden/temp files (starting with . or ~)
    if (/^[.~]/.test(file.originalname)) {
      return res.status(400).json({ error: "Hidden or temporary files are not accepted" });
    }

    // Reject files that are too small to be a real PDF (< 100 bytes)
    if (file.size < 100) {
      return res.status(400).json({ error: "File too small to be a valid PDF" });
    }

    // Validate PDF magic bytes (%PDF-)
    const headerBuf = Buffer.alloc(5);
    const fd = fs.openSync(file.path, "r");
    fs.readSync(fd, headerBuf, 0, 5, 0);
    fs.closeSync(fd);
    if (headerBuf.toString("ascii") !== "%PDF-") {
      // Clean up the invalid upload
      fs.unlinkSync(file.path);
      return res.status(400).json({ error: "Invalid file: not a real PDF (wrong file header)" });
    }

    // Rename to .pdf extension
    pdfPath = file.path + ".pdf";
    fs.renameSync(file.path, pdfPath);

    console.log(`📄 Ingesting PDF: ${file.originalname} → subject: ${subject}`);

    // ── Fix 1: Try/catch around ingestion ──
    const result = await ingestPDF(pdfPath, subject);

    res.json({
      ...result,
      originalName: file.originalname,
    });
  } catch (err) {
    console.error("❌ Ingest error:", err.message);

    // Clean up failed upload file
    if (pdfPath && fs.existsSync(pdfPath)) {
      try { fs.unlinkSync(pdfPath); } catch (_) {}
    }

    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/rag/ingest-text — Ingest raw text/notes ──────
router.post("/ingest-text", async (req, res) => {
  try {
    const { text, subject, sourceName } = req.body;

    if (!text) {
      return res.status(400).json({ error: "No text provided" });
    }

    const result = await ingestText(text, subject || "general", sourceName || "notes");

    res.json(result);
  } catch (err) {
    console.error("Text ingest error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/rag/stats — Knowledge base stats ──────────────
router.get("/stats", async (_req, res) => {
  try {
    const stats = USE_MONGO ? await getStatsMongo() : getStats();
    res.json({ ...stats, storage: USE_MONGO ? "mongodb" : "file" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/rag/documents — List all uploaded documents (MongoDB only) ──
router.get("/documents", async (_req, res) => {
  if (!USE_MONGO) {
    return res.json({ message: "Document tracking requires USE_MONGO_RAG=true", documents: [] });
  }
  try {
    const documents = await listDocuments();
    res.json(documents);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE /api/rag/document/:id — Delete a specific document (MongoDB only) ──
router.delete("/document/:id", async (req, res) => {
  if (!USE_MONGO) {
    return res.status(400).json({ error: "Document deletion requires USE_MONGO_RAG=true" });
  }
  try {
    const success = await deleteDocument(req.params.id);
    if (success) {
      res.json({ status: "deleted", documentId: req.params.id });
    } else {
      res.status(404).json({ error: "Document not found" });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE /api/rag/:subject — Clear a subject's data ──────
router.delete("/:subject", async (req, res) => {
  try {
    if (USE_MONGO) {
      await clearSubjectMongo(req.params.subject);
    } else {
      clearSubject(req.params.subject);
    }
    res.json({ status: "cleared", subject: req.params.subject });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
