export async function localLLM(systemPrompt, messages, userInput, model) {
  const prompt = `
${systemPrompt}

Conversation:
${messages.map((m) => `${m.role}: ${m.content}`).join("\n")}

User: ${userInput}
`;

  const res = await fetch("http://localhost:11434/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Ollama error (${res.status}): ${errBody}`);
  }

  const data = await res.json();
  return data.response;
}
