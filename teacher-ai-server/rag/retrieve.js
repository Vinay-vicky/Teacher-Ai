// ── RAG Retrieval: question → relevant chunks ───────────────
import { embedText } from "./embed.js";
import { query } from "./vectorStore.js";
import { queryMongo } from "./mongoStore.js";

// Use MongoDB for RAG storage (set USE_MONGO_RAG=true in .env to enable)
const USE_MONGO = process.env.USE_MONGO_RAG === "true";

/**
 * Retrieve relevant knowledge chunks for a question.
 * @param {string} subject - Subject to search in
 * @param {string} question - User's question
 * @param {number} nResults - Number of chunks to return (default 3)
 * @returns {string} Concatenated relevant text (or empty string)
 */
export async function retrieveKnowledge(subject, question, nResults = 3) {
  try {
    // 1. Embed the question
    const queryEmbedding = await embedText(question);

    // 2. Search vector store (MongoDB or file-based)
    const results = USE_MONGO
      ? await queryMongo(subject, queryEmbedding, nResults)
      : query(subject, queryEmbedding, nResults);

    if (results.length === 0) {
      return "";
    }

    // 3. Filter by minimum similarity threshold
    const MIN_SIMILARITY = 0.3;
    const relevant = results.filter((r) => r.score >= MIN_SIMILARITY);

    if (relevant.length === 0) {
      return "";
    }

    // 4. Concatenate relevant chunks
    const context = relevant
      .map((r, i) => `[Source: ${r.metadata?.source || "notes"}, Relevance: ${(r.score * 100).toFixed(0)}%]\n${r.document}`)
      .join("\n\n---\n\n");

    console.log(`📚 Retrieved ${relevant.length} chunks for "${question.slice(0, 50)}..." (best score: ${(relevant[0].score * 100).toFixed(0)}%)`);

    return context;
  } catch (err) {
    console.warn(`⚠️ RAG retrieval failed: ${err.message}`);
    return "";
  }
}
