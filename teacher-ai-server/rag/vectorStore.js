// ── File-based vector store (no external server needed) ─────
// Stores embeddings as JSON files partitioned by subject.
// Uses cosine similarity for retrieval.
// Drop-in replacement for Chroma — same interface, zero setup.

import fs from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const STORE_DIR = join(__dirname, "..", "knowledge", "vectors");

// Ensure storage directory exists
if (!fs.existsSync(STORE_DIR)) {
  fs.mkdirSync(STORE_DIR, { recursive: true });
}

// ── Cosine similarity ───────────────────────────────────────
function cosineSimilarity(a, b) {
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

// ── Get path for a subject's vector file ────────────────────
function subjectPath(subject) {
  const safe = subject.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  return join(STORE_DIR, `${safe}.json`);
}

// ── Load vectors for a subject ──────────────────────────────
function loadSubject(subject) {
  const path = subjectPath(subject);
  if (!fs.existsSync(path)) return [];
  return JSON.parse(fs.readFileSync(path, "utf-8"));
}

// ── Save vectors for a subject ──────────────────────────────
function saveSubject(subject, entries) {
  fs.writeFileSync(subjectPath(subject), JSON.stringify(entries), "utf-8");
}

// ── Add entries ─────────────────────────────────────────────
export function addEntries(subject, entries) {
  // entries = [{ id, embedding, document, metadata }]
  const existing = loadSubject(subject);
  const existingIds = new Set(existing.map((e) => e.id));

  for (const entry of entries) {
    if (existingIds.has(entry.id)) {
      // Update existing
      const idx = existing.findIndex((e) => e.id === entry.id);
      existing[idx] = entry;
    } else {
      existing.push(entry);
    }
  }

  saveSubject(subject, existing);
  return existing.length;
}

// ── Query by embedding similarity ───────────────────────────
export function query(subject, queryEmbedding, nResults = 3) {
  const entries = loadSubject(subject);
  if (entries.length === 0) return [];

  // Score each entry
  const scored = entries.map((entry) => ({
    ...entry,
    score: cosineSimilarity(queryEmbedding, entry.embedding),
  }));

  // Sort by similarity (highest first)
  scored.sort((a, b) => b.score - a.score);

  // Return top N
  return scored.slice(0, nResults).map((e) => ({
    id: e.id,
    document: e.document,
    score: e.score,
    metadata: e.metadata,
  }));
}

// ── Get stats ───────────────────────────────────────────────
export function getStats() {
  if (!fs.existsSync(STORE_DIR)) return { subjects: [], totalChunks: 0 };

  const files = fs.readdirSync(STORE_DIR).filter((f) => f.endsWith(".json"));
  const subjects = [];
  let totalChunks = 0;

  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(join(STORE_DIR, file), "utf-8"));
    const name = file.replace(".json", "").replace(/_/g, " ");
    subjects.push({ name, chunks: data.length });
    totalChunks += data.length;
  }

  return { subjects, totalChunks };
}

// ── Clear a subject ─────────────────────────────────────────
export function clearSubject(subject) {
  const path = subjectPath(subject);
  if (fs.existsSync(path)) {
    fs.unlinkSync(path);
    return true;
  }
  return false;
}
