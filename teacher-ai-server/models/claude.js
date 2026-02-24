import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  apiKey: process.env.CLAUDE_API_KEY,
});

export async function claude(systemPrompt, messages, userInput) {
  const msg = await client.messages.create({
    model: "claude-3-5-sonnet-20240620",
    max_tokens: 800,
    system: systemPrompt,
    messages: [
      ...messages,
      { role: "user", content: userInput },
    ],
  });

  return msg.content[0].text;
}
