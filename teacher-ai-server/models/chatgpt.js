import OpenAI from "openai";

export async function chatGPT(systemPrompt, messages, userInput) {
  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

  const res = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      ...messages,
      { role: "user", content: userInput },
    ],
  });

  return res.choices[0].message.content;
}
