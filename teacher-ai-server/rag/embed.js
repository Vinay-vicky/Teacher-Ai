// ── Embeddings via Ollama nomic-embed-text ───────────────────
const OLLAMA_URL = "http://localhost:11434/api/embeddings";
const MODEL = "nomic-embed-text";

/**
 * Generate an embedding vector for a text string.
 * Returns a float array (768 dimensions for nomic-embed-text).
 */
export async function embedText(text) {
  const res = await fetch(OLLAMA_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, prompt: text }),
  });

  if (!res.ok) {
    throw new Error(`Embedding failed: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  return data.embedding;
}
