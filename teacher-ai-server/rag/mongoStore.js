// ── MongoDB-based vector store for RAG ─────────────────────
// Uses MongoDB to store knowledge chunks with embeddings.
// Falls back to file-based store if MongoDB is unavailable.

import { KnowledgeChunk, Document } from "../schemas/Knowledge.js";

// ── Cosine similarity ───────────────────────────────────────
function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

// ── Add entries to MongoDB ──────────────────────────────────
export async function addEntriesMongo(subject, entries, documentInfo = {}) {
  try {
    // Create document record if provided
    let documentId = null;
    if (documentInfo.filename) {
      const doc = new Document({
        filename: documentInfo.filename,
        subject,
        totalChunks: entries.length,
        uploadedBy: documentInfo.uploadedBy || "system",
      });
      const savedDoc = await doc.save();
      documentId = savedDoc._id;
    }

    // Bulk insert chunks
    const chunks = entries.map((entry, idx) => ({
      documentId,
      subject,
      content: entry.document,
      embedding: entry.embedding,
      chunkIndex: idx,
    }));

    await KnowledgeChunk.insertMany(chunks);
    console.log(`📦 MongoDB: Stored ${chunks.length} chunks for subject "${subject}"`);

    return chunks.length;
  } catch (err) {
    console.error("MongoDB addEntries error:", err.message);
    throw err;
  }
}

// ── Query by embedding similarity (MongoDB) ─────────────────
export async function queryMongo(subject, queryEmbedding, nResults = 3) {
  try {
    // Get all chunks for the subject
    const chunks = await KnowledgeChunk.find({ subject }).lean();

    if (chunks.length === 0) return [];

    // Score each chunk
    const scored = chunks.map((chunk) => ({
      id: chunk._id.toString(),
      document: chunk.content,
      score: cosineSimilarity(queryEmbedding, chunk.embedding),
      metadata: {
        documentId: chunk.documentId,
        subject: chunk.subject,
        chunkIndex: chunk.chunkIndex,
      },
    }));

    // Sort by similarity (highest first)
    scored.sort((a, b) => b.score - a.score);

    return scored.slice(0, nResults);
  } catch (err) {
    console.error("MongoDB query error:", err.message);
    return [];
  }
}

// ── Get stats from MongoDB ──────────────────────────────────
export async function getStatsMongo() {
  try {
    const chunks = await KnowledgeChunk.aggregate([
      { $group: { _id: "$subject", count: { $sum: 1 } } },
    ]);

    const subjects = chunks.map((c) => ({
      name: c._id,
      chunks: c.count,
    }));

    const totalChunks = subjects.reduce((sum, s) => sum + s.chunks, 0);

    const documents = await Document.find().sort({ createdAt: -1 }).limit(50);

    return { subjects, totalChunks, documents };
  } catch (err) {
    console.error("MongoDB getStats error:", err.message);
    return { subjects: [], totalChunks: 0, documents: [] };
  }
}

// ── Clear a subject from MongoDB ────────────────────────────
export async function clearSubjectMongo(subject) {
  try {
    const result = await KnowledgeChunk.deleteMany({ subject });
    await Document.deleteMany({ subject });
    console.log(`🗑️ MongoDB: Cleared ${result.deletedCount} chunks for "${subject}"`);
    return result.deletedCount > 0;
  } catch (err) {
    console.error("MongoDB clearSubject error:", err.message);
    return false;
  }
}

// ── List all documents ──────────────────────────────────────
export async function listDocuments() {
  try {
    return await Document.find().sort({ createdAt: -1 });
  } catch (err) {
    console.error("MongoDB listDocuments error:", err.message);
    return [];
  }
}

// ── Delete a specific document and its chunks ───────────────
export async function deleteDocument(documentId) {
  try {
    await KnowledgeChunk.deleteMany({ documentId });
    await Document.findByIdAndDelete(documentId);
    return true;
  } catch (err) {
    console.error("MongoDB deleteDocument error:", err.message);
    return false;
  }
}
