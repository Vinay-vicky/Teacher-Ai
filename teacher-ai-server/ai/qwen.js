import { callOllama, buildPromptText } from "./ollama.js";

export async function generate({ systemPrompt, messages, userInput }) {
  const prompt = buildPromptText(systemPrompt, messages, userInput);
  return callOllama("qwen2.5:7b", prompt);
}
