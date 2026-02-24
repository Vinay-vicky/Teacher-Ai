import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export async function gemini(systemPrompt, messages, userInput) {
  const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

  const prompt = `${systemPrompt}

Conversation:
${messages.map((m) => `${m.role}: ${m.content}`).join("\n")}

User: ${userInput}`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}
