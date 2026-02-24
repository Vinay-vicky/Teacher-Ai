import { Router } from "express";
import { routeAI, route } from "../ai/router.js";
import { buildSystemPrompt, buildExamPrompt, buildExamVerifier } from "../utils/buildPrompt.js";
import { getCached, setCache, makeCacheKey } from "../utils/cache.js";
import { retrieveKnowledge } from "../rag/retrieve.js";
import Conversation from "../schemas/Conversation.js";

const router = Router();

router.post("/", async (req, res) => {
  try {
    const { persona, messages, userInput, model, mode } = req.body;
    const activeMode = mode || "quick";

    if (!persona || !userInput) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // ── 1. Router decides everything ──
    const decision = routeAI({ mode: activeMode, persona });
    console.log(`🧠 Route: mode=${activeMode} → model=${decision.model}, rag=${decision.useRag}, mod=${decision.useModerator}`);

    // ── 2. Cache check (skip debate & multi-turn) ──
    const cacheKey = (messages || []).length === 0
      ? makeCacheKey(activeMode, persona.personaName, userInput)
      : null;

    if (cacheKey) {
      const hit = getCached(cacheKey);
      if (hit) {
        console.log(`⚡ Cache hit: ${activeMode}:${persona.personaName}`);
        return res.json({
          reply: hit.reply,
          model: hit.model,
          cached: true,
          useRag: decision.useRag,
          useModerator: decision.useModerator,
          examVerified: hit.examVerified || false,
          examStatus: hit.examStatus || null,
        });
      }
    }

    // ── 3. RAG context ──
    let ragContext = "";
    if (decision.useRag) {
      ragContext = await retrieveKnowledge(persona.subject, userInput);
      if (ragContext) {
        console.log(`📚 RAG injected ${ragContext.length} chars for ${persona.subject}`);
      } else {
        console.log(`📚 RAG enabled for ${persona.subject} — no matching knowledge found`);
      }
    }

    // ── 4. Build prompt (EXAM uses special examiner prompt) ──
    const systemPrompt = activeMode === "exam"
      ? buildExamPrompt(persona, ragContext)
      : buildSystemPrompt(persona, activeMode, ragContext);

    const chatHistory = (messages || []).map((m) => ({
      role: m.role === "student" ? "user" : "assistant",
      content: m.text,
    }));

    // Explicit model from request overrides router
    const enrichedPersona = { ...persona };
    if (model && model !== "auto") {
      enrichedPersona.model = model;
    }

    // ── 5. Call model via fallback chain ──
    const result = await route({
      persona: enrichedPersona,
      systemPrompt,
      messages: chatHistory,
      userInput,
      mode: activeMode,
    });

    // ── 6. EXAM VERIFICATION (silent examiner via Qwen) ──
    let finalReply = result.reply;
    let examVerified = false;
    let examStatus = null;

    if (activeMode === "exam" && decision.useModerator) {
      try {
        console.log(`🔍 Exam verifier running...`);
        const verifierPrompt = buildExamVerifier(userInput, result.reply);

        const verification = await route({
          persona: { personaName: "Examiner", subject: persona.subject, model: "qwen" },
          systemPrompt: verifierPrompt,
          messages: [],
          userInput: "Verify this answer.",
          mode: "exam",
        });

        const vText = verification.reply || "";

        // Parse verification response
        const statusMatch = vText.match(/Status:\s*(Correct|Incorrect)/i);
        const answerMatch = vText.match(/Final Answer:\s*(.+)/i);

        examStatus = statusMatch ? statusMatch[1].toLowerCase() : "checked";
        examVerified = true;

        if (examStatus === "incorrect" && answerMatch) {
          // Replace with corrected answer
          finalReply = `Answer: ${answerMatch[1].trim()}`;
          console.log(`⚠️ Exam verifier corrected the answer`);
        } else if (answerMatch) {
          finalReply = `Answer: ${answerMatch[1].trim()}`;
        }

        console.log(`✅ Exam verification: ${examStatus}`);
      } catch (verifyErr) {
        console.warn(`⚠️ Exam verifier failed: ${verifyErr.message}`);
        // Continue with original answer
        examVerified = false;
      }
    }

    // ── 7. Cache response ──
    if (cacheKey) {
      setCache(cacheKey, {
        reply: finalReply,
        model: result.model,
        examVerified,
        examStatus,
      });
    }

    // ── 8. Save to MongoDB ──
    let conversationId = req.body.conversationId || null;
    try {
      if (conversationId) {
        // Append to existing conversation
        await Conversation.findByIdAndUpdate(conversationId, {
          $push: {
            messages: [
              { role: "user", content: userInput, personaName: persona.personaName },
              { role: "assistant", content: finalReply, personaName: persona.personaName, modelUsed: result.model },
            ],
          },
        });
      } else {
        // Create new conversation
        const conv = new Conversation({
          mode: activeMode,
          subject: persona.subject,
          messages: [
            { role: "user", content: userInput, personaName: persona.personaName },
            { role: "assistant", content: finalReply, personaName: persona.personaName, modelUsed: result.model },
          ],
        });
        const saved = await conv.save();
        conversationId = saved._id;
      }
      console.log(`💬 Chat saved: ${conversationId}`);
    } catch (saveErr) {
      console.warn("Failed to save chat:", saveErr.message);
    }

    res.json({
      reply: finalReply,
      model: result.model,
      cached: false,
      useRag: decision.useRag,
      useModerator: decision.useModerator,
      examVerified,
      examStatus,
      conversationId,
    });
  } catch (err) {
    console.error("Chat error:", err.message);
    res.status(500).json({ error: "All models failed" });
  }
});

// GET /api/chat/history - List recent conversations
router.get("/history", async (req, res) => {
  try {
    const conversations = await Conversation.find()
      .sort({ updatedAt: -1 })
      .limit(50)
      .select("mode subject createdAt updatedAt messages");
    
    // Return summary with first message preview
    const summary = conversations.map((c) => ({
      _id: c._id,
      mode: c.mode,
      subject: c.subject,
      messageCount: c.messages.length,
      preview: c.messages[0]?.content?.slice(0, 80) || "",
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));
    res.json(summary);
  } catch (err) {
    console.error("Chat history error:", err.message);
    res.status(500).json({ error: "Failed to fetch chat history" });
  }
});

// GET /api/chat/:id - Get full conversation
router.get("/:id", async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    res.json(conversation);
  } catch (err) {
    console.error("Get conversation error:", err.message);
    res.status(500).json({ error: "Failed to fetch conversation" });
  }
});

// DELETE /api/chat/:id - Delete a conversation
router.delete("/:id", async (req, res) => {
  try {
    const result = await Conversation.findByIdAndDelete(req.params.id);
    if (!result) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    res.json({ success: true, message: "Conversation deleted" });
  } catch (err) {
    console.error("Delete conversation error:", err.message);
    res.status(500).json({ error: "Failed to delete conversation" });
  }
});

export default router;
