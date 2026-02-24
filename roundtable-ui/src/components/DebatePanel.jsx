import { useState, useRef, useEffect } from "react";

const PERSONA_COLORS = [
  "#a78bfa", // violet
  "#34d399", // emerald
  "#60a5fa", // blue
  "#fbbf24", // amber
];

export default function DebatePanel({ personas, mode }) {
  const [input, setInput] = useState("");
  const [debateMessages, setDebateMessages] = useState([]);
  const [isDebateLoading, setIsDebateLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => personas.map((p) => p.id));

  // Moderator state
  const [moderatorSummary, setModeratorSummary] = useState(null);
  const [isModeratorLoading, setIsModeratorLoading] = useState(false);
  const [moderatorEnabled, setModeratorEnabled] = useState(true);

  // Scores & highlights from moderator
  const [teacherScores, setTeacherScores] = useState({}); // { personaName: { clarity, correctness, flag } }

  // Exam mode
  const [examMode, setExamMode] = useState(false);

  // Saved study notes
  const [savedNotes, setSavedNotes] = useState([]);

  const bottomRef = useRef(null);

  useEffect(() => {
    setSelectedIds((prev) => {
      const validIds = personas.map((p) => p.id);
      const filtered = prev.filter((id) => validIds.includes(id));
      const newIds = validIds.filter((id) => !prev.includes(id));
      return [...filtered, ...newIds];
    });
  }, [personas]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [debateMessages, isDebateLoading, moderatorSummary, isModeratorLoading]);

  const togglePersona = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const debatePersonas = personas.filter((p) => selectedIds.includes(p.id));

  const colorFor = (name) => {
    const idx = personas.findIndex((p) => p.personaName === name);
    return PERSONA_COLORS[idx >= 0 ? idx % PERSONA_COLORS.length : 0];
  };

  // ======== MODERATOR with scoring + highlighting ========
  function buildModeratorPrompt(question, responses) {
    return `You are a senior moderator and examiner.

A question was asked:
"${question}"

Below are responses from multiple teachers:
${responses.map((m, i) => `${i + 1}. ${m.personaName} (${m.teachingStyle}): ${m.text}`).join("\n")}

You MUST respond in this EXACT JSON format (no markdown, no code fences, just raw JSON):
{
  "summary": "Your 2-3 sentence final takeaway for students",
  "scores": {
    "${responses.map((r) => r.personaName).join('": { "clarity": 8, "correctness": 9, "flag": "" }, "')}": { "clarity": 8, "correctness": 9, "flag": "" }
  }
}

Rules for scores:
- clarity: 1-10 (how clear and student-friendly)
- correctness: 1-10 (how factually accurate)
- flag: empty string "" if OK, or a SHORT reason if wrong/overcomplicated (e.g. "Too vague", "Incorrect definition", "Overcomplicated")

Rules for summary:
- Summarize the discussion in simple terms
- Highlight where teachers agree
- Point out any incorrect or overcomplicated explanations
- Provide a final, exam-ready takeaway
- Keep it concise and student-friendly

RESPOND WITH ONLY THE JSON. NO OTHER TEXT.`;
  }

  const generateModeratorSummary = async (question, responses) => {
    setIsModeratorLoading(true);
    setModeratorSummary(null);
    setTeacherScores({});

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          persona: {
            personaName: "Moderator",
            subject: "Meta Analysis",
            teachingStyle: "Neutral",
            level: "Examiner",
            model: "auto",
          },
          messages: [],
          userInput: buildModeratorPrompt(question, responses),
          model: "auto",
          mode: "quality",
        }),
      });

      const data = await res.json();
      const raw = data.reply || "";

      // Try to parse JSON response
      try {
        // Strip markdown code fences if model wraps them
        const cleaned = raw.replace(/```json\s*/gi, "").replace(/```\s*/gi, "").trim();
        const parsed = JSON.parse(cleaned);
        setModeratorSummary(parsed.summary || raw);
        if (parsed.scores) {
          setTeacherScores(parsed.scores);
        }
      } catch (parseErr) {
        // Fallback: use raw text as summary
        setModeratorSummary(raw);
      }
    } catch (err) {
      setModeratorSummary("\u26A0\uFE0F Unable to generate moderator summary.");
    }

    setIsModeratorLoading(false);
  };

  // ======== DEBATE ENGINE (uses debate API for proper saving) ========
  const sendDebateMessage = async (message) => {
    if (debatePersonas.length < 2 || isDebateLoading) return;

    setDebateMessages((prev) => [...prev, { role: "student", text: message }]);
    setIsDebateLoading(true);
    setModeratorSummary(null);
    setTeacherScores({});

    try {
      // Call debate API which saves to MongoDB
      const res = await fetch("/api/debate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personas: debatePersonas,
          question: message,
          mode: mode || "quality",
        }),
      });

      const data = await res.json();

      // Transform responses for UI (include scores from API)
      const responses = (data.responses || []).map((r) => ({
        role: "debate",
        personaId: debatePersonas.find((p) => p.personaName === r.personaName)?.id,
        personaName: r.personaName,
        teachingStyle: r.teachingStyle || "",
        text: r.text || r.content || "No response.",
        model: r.model || null,
        scoreClarity: r.scoreClarity,
        scoreCorrectness: r.scoreCorrectness,
        isIncorrect: r.isIncorrect,
      }));

      setDebateMessages((prev) => [...prev, ...responses]);

      // Use scores from debate API
      if (data.scores) {
        setTeacherScores(data.scores);
        console.log("✅ Teacher scores received:", data.scores);
      }

      // Use moderator summary from debate API if available
      if (data.summary?.text) {
        setModeratorSummary(data.summary.text);
      } else if (moderatorEnabled) {
        // Fallback to separate moderator call if needed
        generateModeratorSummary(message, responses);
      }
      
      console.log("✅ Debate saved to database:", data.debateId);
    } catch (err) {
      console.error("Debate error:", err);
      // Fallback to individual chat calls if debate API fails
      const responses = await Promise.all(
        debatePersonas.map(async (persona) => {
          try {
            const res = await fetch("/api/chat", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                persona,
                messages: [],
                userInput: message,
                model: persona.model || "auto",
                mode,
              }),
            });

            const data = await res.json();

            return {
              role: "debate",
              personaId: persona.id,
              personaName: persona.personaName,
              teachingStyle: persona.teachingStyle,
              text: data.reply || "No response.",
              model: data.model || null,
            };
          } catch (err) {
            return {
              role: "debate",
              personaId: persona.id,
              personaName: persona.personaName,
              teachingStyle: persona.teachingStyle,
              text: "\u26A0\uFE0F Unable to respond",
              model: null,
            };
          }
        })
      );

      setDebateMessages((prev) => [...prev, ...responses]);

      if (moderatorEnabled) {
        generateModeratorSummary(message, responses);
      }
    }

    setIsDebateLoading(false);
  };

  // ======== SAVE AS STUDY NOTES ========
  const saveStudyNotes = () => {
    const questions = debateMessages.filter((m) => m.role === "student");
    const lastQ = questions[questions.length - 1]?.text || "Unknown question";

    // Get teacher responses after the last question
    const lastQIndex = debateMessages.lastIndexOf(questions[questions.length - 1]);
    const teacherResponses = debateMessages.slice(lastQIndex + 1).filter((m) => m.role === "debate");

    let note = `STUDY NOTES\n`;
    note += `${"=".repeat(50)}\n`;
    note += `Date: ${new Date().toLocaleString()}\n\n`;
    note += `QUESTION: ${lastQ}\n\n`;
    note += `${"=".repeat(50)}\n`;
    note += `TEACHER RESPONSES:\n\n`;

    teacherResponses.forEach((r, i) => {
      const score = teacherScores[r.personaName];
      note += `${i + 1}. ${r.personaName} (${r.teachingStyle})`;
      if (score) {
        note += ` [Clarity: ${score.clarity}/10, Correctness: ${score.correctness}/10]`;
        if (score.flag) note += ` \u26A0\uFE0F ${score.flag}`;
      }
      note += `\n${r.text}\n\n`;
    });

    if (moderatorSummary) {
      note += `${"=".repeat(50)}\n`;
      note += `MODERATOR SUMMARY (EXAM-READY TAKEAWAY):\n`;
      note += `${moderatorSummary}\n`;
    }

    // Download as text file
    const blob = new Blob([note], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `study-notes-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);

    setSavedNotes((prev) => [...prev, { question: lastQ, timestamp: Date.now() }]);
  };

  const handleSubmit = () => {
    if (!input.trim() || debatePersonas.length < 2 || isDebateLoading) return;
    sendDebateMessage(input.trim());
    setInput("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSubmit();
  };

  // Helper: get score badge color
  const scoreBadge = (val) => {
    if (val >= 8) return "rt-score-high";
    if (val >= 5) return "rt-score-mid";
    return "rt-score-low";
  };

  return (
    <div className="rt-debate-panel w-100 mt-4 p-3 p-md-4 rounded-3 mx-auto">
      {/* Header */}
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center mb-3 gap-2">
        <div className="d-flex align-items-center gap-2">
          <h6 className="mb-0 fw-semibold">
            {"\uD83C\uDFD3"} Panel Discussion
          </h6>
          <span className="badge rt-badge-count">
            {debatePersonas.length} selected
          </span>
        </div>

        <span className="badge rt-conf-debate" style={{ fontSize: "0.65rem" }}>
          {"\uD83C\uDFD3"} Debate Mode
        </span>
      </div>

      {/* Controls row: persona chips + toggles */}
      <div className="d-flex flex-wrap gap-2 mb-2">
        {personas.map((p) => {
          const selected = selectedIds.includes(p.id);
          const color = colorFor(p.personaName);
          return (
            <button
              key={p.id}
              type="button"
              className={"btn btn-sm rt-debate-chip" + (selected ? " rt-debate-chip-on" : "")}
              style={{
                borderColor: color,
                background: selected ? color : "transparent",
                color: selected ? "#fff" : color,
              }}
              onClick={() => togglePersona(p.id)}
              disabled={isDebateLoading}
            >
              {selected ? "\u2713 " : ""}{p.personaName}
            </button>
          );
        })}
      </div>

      {/* Feature toggles */}
      <div className="d-flex flex-wrap gap-3 mb-3 align-items-center">
        <label className="rt-toggle-label d-flex align-items-center gap-1">
          <input
            type="checkbox"
            checked={moderatorEnabled}
            onChange={(e) => setModeratorEnabled(e.target.checked)}
            className="form-check-input rt-toggle-check"
            disabled={isDebateLoading}
          />
          <span className="small">{"\uD83E\uDDD1\u200D\u2696\uFE0F"} Moderator</span>
        </label>

        <label className="rt-toggle-label d-flex align-items-center gap-1">
          <input
            type="checkbox"
            checked={examMode}
            onChange={(e) => setExamMode(e.target.checked)}
            className="form-check-input rt-toggle-check"
          />
          <span className="small">{"\uD83D\uDCDD"} Exam Mode</span>
        </label>

        {debateMessages.some((m) => m.role === "debate") && (
          <button
            className="btn btn-sm rt-btn-secondary"
            onClick={saveStudyNotes}
            disabled={isDebateLoading}
          >
            {"\uD83D\uDCBE"} Save Notes
          </button>
        )}

        {savedNotes.length > 0 && (
          <span className="small text-secondary">
            {savedNotes.length} saved
          </span>
        )}
      </div>

      {debatePersonas.length < 2 && (
        <div className="small text-warning mb-2" style={{ fontSize: "0.75rem" }}>
          Select at least 2 teachers to start a discussion.
        </div>
      )}

      {/* Debate messages */}
      <div className="rt-debate-history mb-3 pe-2">
        {debateMessages.length === 0 && !isDebateLoading && (
          <p className="text-secondary small text-center mt-4">
            Ask a question and selected teachers will each share their perspective.
          </p>
        )}

        {debateMessages.map((msg, index) => {
          if (msg.role === "student") {
            return (
              <div key={index} className="rt-debate-question mb-3 mt-3">
                <span className="rt-debate-q-label">Q</span>
                <span>{msg.text}</span>
              </div>
            );
          }

          // In exam mode, hide teacher cards (only show moderator summary)
          if (examMode) return null;

          const color = colorFor(msg.personaName);
          const score = teacherScores[msg.personaName];
          const isFlagged = score && score.flag && score.flag.length > 0;

          return (
            <div
              key={index}
              className={"card mb-2 rt-debate-card-bs" + (isFlagged ? " rt-debate-flagged" : "")}
              style={{ borderLeft: "4px solid " + color }}
            >
              <div className="card-header rt-debate-card-header py-1 d-flex justify-content-between align-items-center">
                <div className="d-flex align-items-center gap-2">
                  <strong style={{ color }}>{msg.personaName}</strong>
                  {isFlagged && (
                    <span className="badge rt-flag-badge">{"\u26A0\uFE0F"} {score.flag}</span>
                  )}
                </div>
                <div className="d-flex gap-2 align-items-center">
                  {score && (
                    <>
                      <span className={"badge " + scoreBadge(score.clarity)} title="Clarity">
                        {"\uD83D\uDCA1"} {score.clarity}
                      </span>
                      <span className={"badge " + scoreBadge(score.correctness)} title="Correctness">
                        {"\u2705"} {score.correctness}
                      </span>
                    </>
                  )}
                  <span className="rt-debate-style-tag">{msg.teachingStyle}</span>
                  {msg.model && (
                    <span className="rt-debate-model-tag">{msg.model}</span>
                  )}
                </div>
              </div>
              <div className="card-body py-2">
                <p className="mb-0 small" style={{ lineHeight: 1.7 }}>{msg.text}</p>
              </div>
            </div>
          );
        })}

        {isDebateLoading && (
          <div className="text-center py-3">
            <span className="rt-typing">Teachers are discussing...</span>
          </div>
        )}

        {/* Moderator Summary */}
        {moderatorEnabled && (isModeratorLoading || moderatorSummary) && (
          <div className="card mt-3 rt-moderator-card">
            <div className="card-header rt-moderator-header py-1 d-flex align-items-center gap-2">
              <span>{"\uD83E\uDDD1\u200D\u2696\uFE0F"}</span>
              <strong>{examMode ? "Exam-Ready Takeaway" : "Moderator Summary"}</strong>
            </div>
            <div className="card-body py-2">
              {isModeratorLoading ? (
                <span className="rt-typing">Analyzing discussion...</span>
              ) : (
                <p className="mb-0 small" style={{ lineHeight: 1.7 }}>{moderatorSummary}</p>
              )}
            </div>
          </div>
        )}

        {/* Exam mode hint */}
        {examMode && !moderatorEnabled && debateMessages.some((m) => m.role === "debate") && (
          <div className="alert rt-alert-exam small py-2 mt-3">
            Enable Moderator to see the exam-ready takeaway.
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="d-flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask all teachers a question..."
          className="form-control rt-input grow"
          disabled={isDebateLoading || debatePersonas.length < 2}
        />
        <button
          onClick={handleSubmit}
          className="btn rt-btn-primary px-4"
          disabled={isDebateLoading || debatePersonas.length < 2}
        >
          {isDebateLoading ? "..." : "Debate"}
        </button>
      </div>
    </div>
  );
}