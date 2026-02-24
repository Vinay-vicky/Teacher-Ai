import { useState, useRef, useEffect } from "react";

const MODE_LABELS = {
  quick:    { icon: "\u26A1", tag: "Quick",      cls: "rt-conf-quick" },
  learning: { icon: "\uD83D\uDCD6", tag: "Learning",   cls: "rt-conf-learning" },
  exam:     { icon: "\uD83D\uDCDD", tag: "Exam",       cls: "rt-conf-exam" },
};

export default function ChatPanel({
  activePersona,
  messages,
  onSend,
  loading,
  onOpenConfig,
  mode,
}) {
  const [input, setInput] = useState("");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    if (!input.trim() || !activePersona || loading) return;
    onSend(input);
    setInput("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSend();
  };

  const modelLabel = activePersona.model === "auto" || !activePersona.model
    ? "Auto"
    : activePersona.model;

  const modeInfo = MODE_LABELS[mode] || MODE_LABELS.quick;
  const isExam = mode === "exam";

  return (
    <div className="rt-chat-panel w-100 mt-4 p-3 p-md-4 rounded-3 mx-auto">
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center mb-3 gap-2">
        <div className="small text-secondary">
          {isExam ? "Exam Mode" : "Speaking with:"}{" "}
          <span className="rt-chat-speaker fw-medium">
            {activePersona.personaName}
          </span>
          <span className="ms-2 opacity-50 d-none d-sm-inline" style={{ fontSize: "0.7rem" }}>
            {activePersona.teachingStyle} | {modelLabel}
          </span>
        </div>

        <div className="d-flex gap-2 align-items-center flex-wrap">
          <span className={"badge " + modeInfo.cls} style={{ fontSize: "0.65rem" }}>
            {modeInfo.icon} {modeInfo.tag}
          </span>
          <button
            type="button"
            onClick={onOpenConfig}
            className="btn btn-sm rt-btn-secondary"
            title="Configure persona"
          >
            {"\u2699\uFE0F"} <span className="d-none d-sm-inline">Config</span>
          </button>
        </div>
      </div>

      <div className="rt-chat-messages mb-3 pe-2">
        {messages.length === 0 && (
          <p className="text-secondary small">
            {isExam
              ? "Ask a question \u2014 you\u2019ll get only the verified final answer."
              : "Start the conversation..."}
          </p>
        )}

        {messages.map((msg, i) => {
          // Student messages: always show normally
          if (msg.role === "student") {
            return (
              <div key={i} className="mb-2 small text-end">
                <div className="d-inline-block px-3 py-2 rounded-3 rt-chat-bubble rt-chat-student">
                  <span className="d-block small opacity-75 mb-1">You</span>
                  {msg.text}
                </div>
              </div>
            );
          }

          // EXAM MODE: special verified answer card
          if (isExam && msg.examVerified) {
            return (
              <div key={i} className="mb-2 small text-start">
                <div className={"rt-exam-card" + (msg.examStatus === "incorrect" ? " rt-exam-corrected" : "")}>
                  <div className="rt-exam-card-header">
                    {msg.examStatus === "correct"
                      ? "\u2714\uFE0F Exam Verified"
                      : "\u26A0\uFE0F Corrected by Examiner"}
                  </div>
                  <div className="rt-exam-card-answer">
                    {msg.text}
                  </div>
                  <div className="rt-exam-card-meta">
                    {msg.model && <span className="rt-debate-model-tag">{msg.model}</span>}
                    {msg.cached && <span className="badge rt-conf-cached">{"\u26A1"} cached</span>}
                    <span className="badge rt-conf-verified">{"\u2714"} verified</span>
                  </div>
                </div>
              </div>
            );
          }

          // EXAM MODE: unverified fallback (verifier failed)
          if (isExam) {
            return (
              <div key={i} className="mb-2 small text-start">
                <div className="rt-exam-card">
                  <div className="rt-exam-card-header">{"\uD83D\uDCDD"} Exam Answer</div>
                  <div className="rt-exam-card-answer">{msg.text}</div>
                  <div className="rt-exam-card-meta">
                    {msg.model && <span className="rt-debate-model-tag">{msg.model}</span>}
                  </div>
                </div>
              </div>
            );
          }

          // NORMAL MODE: regular teacher bubble with confidence signals
          return (
            <div key={i} className="mb-2 small text-start">
              <div className="d-inline-block px-3 py-2 rounded-3 rt-chat-bubble rt-chat-teacher">
                <span className="d-block small opacity-75 mb-1">{msg.personaName}</span>
                {msg.text}
                <div className="d-flex flex-wrap gap-1 mt-1 align-items-center" style={{ fontSize: "0.6rem" }}>
                  {msg.model && <span className="rt-debate-model-tag">{msg.model}</span>}
                  {msg.cached && <span className="badge rt-conf-cached">{"\u26A1"} cached</span>}
                  {msg.useRag && <span className="badge rt-conf-rag">{"\uD83D\uDCDA"} syllabus</span>}
                  {msg.useModerator && <span className="badge rt-conf-verified">{"\u2714"} verified</span>}
                </div>
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="mb-2 small text-start">
            {isExam ? (
              <div className="rt-exam-card">
                <div className="rt-exam-card-header">{"\uD83D\uDD0D"} Solving & Verifying...</div>
                <div className="rt-exam-card-answer">
                  <span className="rt-typing">Running exam verification...</span>
                </div>
              </div>
            ) : (
              <div className="d-inline-block px-3 py-2 rounded-3 rt-chat-teacher">
                <span className="d-block small opacity-75 mb-1">{activePersona.personaName}</span>
                <span className="rt-typing">Thinking...</span>
              </div>
            )}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="d-flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={isExam ? "Enter exam question..." : "Ask your question..."}
          className="form-control rt-input grow"
          disabled={loading}
        />
        <button
          onClick={handleSend}
          className="btn rt-btn-primary px-4"
          disabled={loading}
        >
          {loading ? "..." : isExam ? "Solve" : "Send"}
        </button>
      </div>
    </div>
  );
}