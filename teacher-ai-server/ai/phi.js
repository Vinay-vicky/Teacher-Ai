import { callOllama, buildPromptText } from "./ollama.js";

export async function generate({ systemPrompt, messages, userInput }) {
  const prompt = buildPromptText(systemPrompt, messages, userInput);
  return callOllama("phi3:mini", prompt);
}
