import { Router } from "express";
import { route } from "../ai/router.js";
import Debate from "../schemas/Debate.js";

const router = Router();

// Debate-specific system prompt (panel discussion mode)
function buildDebatePrompt(persona) {
  const methods = Array.isArray(persona.teachingMode)
    ? persona.teachingMode.join(", ")
    : "Examples, Step-by-step";

  return `You are ${persona.personaName}, an expert ${persona.subject} teacher.

Teaching Style: ${persona.teachingStyle}
Teaching Level: ${persona.level}
Explanation Depth: ${persona.verbosity || "Medium"}
Teaching Methods: ${methods}

You are participating in a panel discussion with other teachers.
Rules:
- Give YOUR unique perspective based on your teaching style
- Be concise (3-5 sentences max)
- Do NOT repeat what others might say — add unique value
- Stay in character as ${persona.personaName}
- Speak directly and confidently`;
}

// Moderator prompt that synthesizes all teacher responses with scoring
function buildModeratorPrompt(question, responses) {
  const teacherNames = responses.map((r) => r.personaName);
  const discussion = responses
    .map((r) => `${r.personaName} (${r.teachingStyle}): ${r.text}`)
    .join("\n\n");

  return `You are a strict academic moderator and examiner.

A question was asked:
"${question}"

Teacher responses:
${discussion}

You MUST respond in this EXACT JSON format (no markdown, no code fences, just raw JSON):
{
  "summary": "2-3 sentence final takeaway combining best insights",
  "scores": {
    ${teacherNames.map((n) => `"${n}": { "clarity": 8, "correctness": 9, "flag": "" }`).join(",\n    ")}
  },
  "wrongTeachers": []
}

Scoring rules:
- clarity: 1-10 (how clear and student-friendly the explanation is)
- correctness: 1-10 (how factually/scientifically accurate)
- flag: empty string "" if OK, or a SHORT reason if wrong (e.g. "Incorrect", "Too vague", "Overcomplicated")
- wrongTeachers: array of teacher names who gave incorrect information

Summary rules:
- Summarize the discussion in simple terms
- Highlight where teachers agree
- Point out any incorrect explanations
- Provide a final, exam-ready takeaway

RESPOND WITH ONLY THE JSON. NO OTHER TEXT. If you do not return valid JSON, the system will fail.`;
}

router.post("/", async (req, res) => {
  try {
    const { personas, question, mode } = req.body;

    if (!personas || !Array.isArray(personas) || personas.length < 2 || !question) {
      return res.status(400).json({ error: "Need at least 2 personas and a question" });
    }

    console.log(`\n--- DEBATE: "${question.slice(0, 50)}..." with ${personas.length} teachers ---`);

    // Call all personas in parallel
    const promises = personas.map(async (persona) => {
      const systemPrompt = buildDebatePrompt(persona);

      try {
        const result = await route({
          persona,
          systemPrompt,
          messages: [],
          userInput: question,
          mode: mode || "quality",
        });

        return {
          personaName: persona.personaName,
          teachingStyle: persona.teachingStyle,
          subject: persona.subject,
          text: result.reply,
          model: result.model,
        };
      } catch (err) {
        console.warn(`Debate: ${persona.personaName} failed: ${err.message}`);
        return {
          personaName: persona.personaName,
          teachingStyle: persona.teachingStyle,
          subject: persona.subject,
          text: "I couldn't formulate my response this time.",
          model: null,
        };
      }
    });

    const responses = await Promise.all(promises);

    console.log(`Got ${responses.length} debate responses`);

    // Generate moderator summary with scoring
    let summary = null;
    let moderatorScores = {};
    let wrongTeachers = [];
    try {
      const modPrompt = buildModeratorPrompt(question, responses);
      const modResult = await route({
        persona: { model: "auto" },
        systemPrompt: "You are a strict JSON-only academic moderator. Output ONLY valid JSON.",
        messages: [],
        userInput: modPrompt,
        mode: "quality",
      });

      const raw = modResult.reply || "";
      console.log("MODERATOR RAW:", raw.slice(0, 200));

      // Parse JSON response
      try {
        const cleaned = raw.replace(/```json\s*/gi, "").replace(/```\s*/gi, "").trim();
        const parsed = JSON.parse(cleaned);
        summary = {
          text: parsed.summary || raw,
          model: modResult.model,
        };
        moderatorScores = parsed.scores || {};
        wrongTeachers = parsed.wrongTeachers || [];
        console.log("Moderator scores parsed:", Object.keys(moderatorScores));
      } catch (parseErr) {
        console.warn("Moderator JSON parse failed, using raw text:", parseErr.message);
        summary = {
          text: raw,
          model: modResult.model,
        };
      }
    } catch (err) {
      console.warn("Moderator summary failed:", err.message);
    }

    // Save debate to MongoDB with scores
    let debateId = null;
    try {
      const debateDoc = new Debate({
        question,
        subject: personas[0]?.subject || "General",
        responses: responses.map((r) => {
          const score = moderatorScores[r.personaName] || {};
          return {
            personaName: r.personaName,
            modelUsed: r.model,
            content: r.text,
            scoreClarity: score.clarity || null,
            scoreCorrectness: score.correctness || null,
            isIncorrect: wrongTeachers.includes(r.personaName),
          };
        }),
        moderatorEnabled: !!summary,
        moderatorSummary: summary?.text || null,
        finalTakeaway: summary?.text || null,
      });
      const saved = await debateDoc.save();
      debateId = saved._id;
      console.log(`Debate saved to MongoDB: ${debateId}`);
    } catch (saveErr) {
      console.warn("Failed to save debate:", saveErr.message);
    }

    // Include scores in response for frontend (ensure flag is present)
    const scoresWithFlags = {};
    for (const [name, score] of Object.entries(moderatorScores)) {
      scoresWithFlags[name] = {
        clarity: score.clarity || 5,
        correctness: score.correctness || 5,
        flag: score.flag || (wrongTeachers.includes(name) ? "Incorrect" : ""),
      };
    }

    res.json({ 
      responses: responses.map((r) => ({
        ...r,
        scoreClarity: scoresWithFlags[r.personaName]?.clarity || null,
        scoreCorrectness: scoresWithFlags[r.personaName]?.correctness || null,
        isIncorrect: wrongTeachers.includes(r.personaName),
      })),
      summary,
      scores: scoresWithFlags,
      wrongTeachers,
      debateId,
    });
  } catch (err) {
    console.error("Debate error:", err.message);
    res.status(500).json({ error: "Debate failed" });
  }
});

// GET /api/debate/history - List past debates
router.get("/history", async (req, res) => {
  try {
    const debates = await Debate.find()
      .sort({ createdAt: -1 })
      .limit(50)
      .select("question subject createdAt responses.personaName");
    res.json(debates);
  } catch (err) {
    console.error("Debate history error:", err.message);
    res.status(500).json({ error: "Failed to fetch debate history" });
  }
});

// GET /api/debate/:id - Get full debate details
router.get("/:id", async (req, res) => {
  try {
    const debate = await Debate.findById(req.params.id);
    if (!debate) {
      return res.status(404).json({ error: "Debate not found" });
    }
    res.json(debate);
  } catch (err) {
    console.error("Get debate error:", err.message);
    res.status(500).json({ error: "Failed to fetch debate" });
  }
});

// DELETE /api/debate/:id - Delete a debate
router.delete("/:id", async (req, res) => {
  try {
    const result = await Debate.findByIdAndDelete(req.params.id);
    if (!result) {
      return res.status(404).json({ error: "Debate not found" });
    }
    res.json({ success: true, message: "Debate deleted" });
  } catch (err) {
    console.error("Delete debate error:", err.message);
    res.status(500).json({ error: "Failed to delete debate" });
  }
});

export default router;
