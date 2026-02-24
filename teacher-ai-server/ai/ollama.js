// Shared Ollama caller — all local model adapters use this
export async function callOllama(model, prompt) {
  const res = await fetch("http://localhost:11434/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, prompt, stream: false }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Ollama [${model}] (${res.status}): ${errBody}`);
  }

  const data = await res.json();
  return data.response;
}

// Build a flat text prompt from system prompt + history + user input
export function buildPromptText(systemPrompt, messages, userInput) {
  const history = messages
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n");

  return `${systemPrompt}\n\nConversation:\n${history}\n\nUser: ${userInput}`;
}
