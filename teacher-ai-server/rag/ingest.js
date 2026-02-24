// ── PDF Ingestion: PDF → chunks → embeddings → vector store ──
import fs from "fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { embedText } from "./embed.js";
import { addEntries } from "./vectorStore.js";
import { addEntriesMongo } from "./mongoStore.js";

// Use MongoDB for RAG storage (set USE_MONGO_RAG=true in .env to enable)
const USE_MONGO = process.env.USE_MONGO_RAG === "true";

const CHUNK_SIZE = 800;   // characters per chunk
const CHUNK_OVERLAP = 100; // overlap for context continuity

/**
 * Split text into overlapping chunks.
 */
function chunkText(text, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  const chunks = [];
  let start = 0;

  // Clean up whitespace
  const cleaned = text.replace(/\s+/g, " ").trim();

  while (start < cleaned.length) {
    const end = Math.min(start + size, cleaned.length);
    const chunk = cleaned.slice(start, end).trim();
    if (chunk.length > 50) { // skip tiny fragments
      chunks.push(chunk);
    }
    start += size - overlap;
  }

  return chunks;
}

/**
 * Extract text from a PDF buffer using pdfjs-dist (correct API).
 */
async function extractPdfText(buffer) {
  // CRITICAL: pdfjs-dist requires { data: buffer } syntax
  const uint8Array = new Uint8Array(buffer);
  const loadingTask = getDocument({ data: uint8Array });
  const pdf = await loadingTask.promise;

  const numPages = pdf.numPages;
  let text = "";

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map((item) => item.str).join(" ");
    text += pageText + "\n";
  }

  return { text, numpages: numPages };
}

/**
 * Ingest a PDF file into the vector store.
 * @param {string} filePath - Path to PDF file
 * @param {string} subject - Subject name (e.g. "Mathematics", "Physics")
 * @returns {object} { chunks, subject, status }
 */
export async function ingestPDF(filePath, subject) {
  console.log(`📄 Ingesting PDF: ${filePath} → subject: ${subject}`);

  // 0. Pre-validate: check file exists and is not empty
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }
  const stat = fs.statSync(filePath);
  if (stat.size === 0) {
    throw new Error("PDF file is empty (0 bytes)");
  }

  // 1. Read & validate PDF magic bytes
  const buffer = fs.readFileSync(filePath);
  if (!isValidPDF(buffer)) {
    throw new Error("Invalid PDF: file does not start with %PDF header");
  }

  // 2. Parse PDF (wrapped in try/catch for corrupted files)
  let data;
  try {
    data = await extractPdfText(buffer);
  } catch (parseErr) {
    throw new Error(`PDF parsing failed: ${parseErr.message}`);
  }

  const text = data.text;
  console.log(`   Pages: ${data.numpages}, Characters: ${text.length}`);

  if (!text || text.trim().length < 20) {
    throw new Error("PDF has no extractable text (may be scanned/image-only)");
  }

  // 3. Chunk text
  const chunks = chunkText(text);
  console.log(`   Chunks: ${chunks.length}`);

  if (chunks.length === 0) {
    throw new Error("No usable text chunks extracted from PDF");
  }

  // 4. Generate embeddings + store (skip failed chunks)
  const entries = [];
  let skipped = 0;

  for (let i = 0; i < chunks.length; i++) {
    process.stdout.write(`\r   Embedding chunk ${i + 1}/${chunks.length}...`);

    try {
      const embedding = await embedText(chunks[i]);

      entries.push({
        id: `${subject.toLowerCase().replace(/\s+/g, "_")}-${Date.now()}-${i}`,
        embedding,
        document: chunks[i],
        metadata: {
          subject,
          chunkIndex: i,
          source: filePath.split(/[\\/]/).pop(),
        },
      });
    } catch (embedErr) {
      skipped++;
      console.warn(`\n   ⚠️ Skipped chunk ${i}: ${embedErr.message}`);
    }
  }

  console.log(""); // newline after progress

  if (entries.length === 0) {
    throw new Error("All chunks failed to embed — nothing stored");
  }

  // 5. Store in vector DB (MongoDB or file-based)
  let totalStored;
  if (USE_MONGO) {
    totalStored = await addEntriesMongo(subject, entries, {
      filename: filePath.split(/[\\/]/).pop(),
    });
    console.log(`   ✅ Stored ${entries.length} chunks in MongoDB (skipped ${skipped})`);
  } else {
    totalStored = addEntries(subject, entries);
    console.log(`   ✅ Stored ${entries.length} chunks (skipped ${skipped}, total for ${subject}: ${totalStored})`);
  }

  return {
    status: "success",
    subject,
    chunks: entries.length,
    totalChunks: totalStored,
    pages: data.numpages,
    skipped,
  };
}

/**
 * Ingest raw text (not PDF) into the vector store.
 */
/**
 * Validate PDF magic bytes (%PDF-)
 */
function isValidPDF(buffer) {
  if (!buffer || buffer.length < 5) return false;
  // PDF files must start with %PDF-
  const header = buffer.slice(0, 5).toString("ascii");
  return header === "%PDF-";
}

/**
 * Ingest raw text (not PDF) into the vector store.
 */
export async function ingestText(text, subject, sourceName = "manual") {
  if (!text || text.trim().length < 20) {
    throw new Error("Text too short to ingest (minimum 20 characters)");
  }

  const chunks = chunkText(text);
  const entries = [];
  let skipped = 0;

  for (let i = 0; i < chunks.length; i++) {
    try {
      const embedding = await embedText(chunks[i]);
      entries.push({
        id: `${subject.toLowerCase().replace(/\s+/g, "_")}-text-${Date.now()}-${i}`,
        embedding,
        document: chunks[i],
        metadata: { subject, chunkIndex: i, source: sourceName },
      });
    } catch (embedErr) {
      skipped++;
      console.warn(`   ⚠️ Skipped text chunk ${i}: ${embedErr.message}`);
    }
  }

  let totalStored;
  if (USE_MONGO) {
    totalStored = await addEntriesMongo(subject, entries, { filename: sourceName });
  } else {
    totalStored = addEntries(subject, entries);
  }
  return { status: "success", subject, chunks: entries.length, totalChunks: totalStored };
}
