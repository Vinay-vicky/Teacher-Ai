import { useState } from "react";
import RoundtableCanvas from "./components/RoundtableCanvas";
import PersonaBuilder from "./components/PersonaBuilder/PersonaBuilder";
import PersonaConfig from "./components/PersonaConfig";
import ChatPanel from "./components/ChatPanel";
import DebatePanel from "./components/DebatePanel";
import KnowledgeUpload from "./components/KnowledgeUpload";
import HistoryPanel from "./components/HistoryPanel";
import PersonasManager from "./components/PersonasManager";

const MODES = [
  { id: "quick",    icon: "\u26A1", label: "Quick",    desc: "Fast, direct answers" },
  { id: "learning", icon: "\uD83D\uDCD6", label: "Learning", desc: "Step-by-step explanations" },
  { id: "exam",     icon: "\uD83D\uDCDD", label: "Exam",     desc: "Strict, exam-ready" },
  { id: "debate",   icon: "\uD83C\uDFD3", label: "Debate",   desc: "Multi-teacher discussion" },
];

export default function App() {
  const [personas, setPersonas] = useState([]);
  const [openBuilder, setOpenBuilder] = useState(false);
  const [activePersonaId, setActivePersonaId] = useState(null);
  const [messagesByPersona, setMessagesByPersona] = useState({});
  const [configOpen, setConfigOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [personasOpen, setPersonasOpen] = useState(false);

  // Single unified mode: quick | learning | exam | debate
  const [appMode, setAppMode] = useState("quick");

  const isDebateMode = appMode === "debate";

  const addPersona = async (persona) => {
    try {
      // Save to backend (transform field names to match schema)
      const res = await fetch("/api/persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: persona.personaName,
          subject: persona.subject,
          style: persona.teachingStyle,
          level: persona.level,
          model: persona.model || "auto",
          verbosity: persona.verbosity?.toLowerCase() || "medium",
          teachingMode: Array.isArray(persona.teachingMode) 
            ? persona.teachingMode.join(", ") 
            : persona.teachingMode || "step-by-step",
          difficulty: persona.difficulty?.toLowerCase() || "intermediate",
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        console.error("Failed to save persona:", err);
        return;
      }

      const saved = await res.json();
      
      // Use backend ID, but keep frontend field names for UI compatibility
      const newPersona = {
        ...persona,
        id: saved._id,
        _id: saved._id,
      };
      
      setPersonas((prev) => [...prev, newPersona]);
      setMessagesByPersona((prev) => ({ ...prev, [newPersona.id]: [] }));
      if (personas.length === 0) setActivePersonaId(newPersona.id);
      setOpenBuilder(false);
      
      console.log("✅ Persona saved to database:", saved.name);
    } catch (err) {
      console.error("Error saving persona:", err);
    }
  };

  const updatePersona = (updated) => {
    setPersonas((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p))
    );
  };

  const importPersona = (persona) => {
    // This is called when importing from PersonasManager (already saved in DB)
    // or when loading existing personas - use _id if available
    const newPersona = { ...persona, id: persona._id || persona.id || crypto.randomUUID() };
    setPersonas((prev) => [...prev, newPersona]);
    setMessagesByPersona((prev) => ({ ...prev, [newPersona.id]: [] }));
    if (personas.length === 0) setActivePersonaId(newPersona.id);
  };

  const activePersona = personas.find((p) => p.id === activePersonaId);
  const activeMessages = messagesByPersona[activePersonaId] || [];

  // ======== Single-teacher handler ========
  const handleSendMessage = async (text) => {
    if (!activePersonaId || !activePersona) return;

    const updatedMessages = [
      ...(messagesByPersona[activePersonaId] || []),
      { role: "student", text },
    ];

    setMessagesByPersona((prev) => ({
      ...prev,
      [activePersonaId]: updatedMessages,
    }));

    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          persona: activePersona,
          messages: updatedMessages,
          userInput: text,
          model: activePersona.model || "auto",
          mode: appMode,
        }),
      });

      const data = await res.json();

      setMessagesByPersona((prev) => ({
        ...prev,
        [activePersonaId]: [
          ...(prev[activePersonaId] || []),
          {
            role: "teacher",
            text: data.reply || "Sorry, no response received.",
            personaName: activePersona.personaName,
            model: data.model || null,
            cached: data.cached || false,
            useRag: data.useRag || false,
            useModerator: data.useModerator || false,
            examVerified: data.examVerified || false,
            examStatus: data.examStatus || null,
          },
        ],
      }));
    } catch (err) {
      setMessagesByPersona((prev) => ({
        ...prev,
        [activePersonaId]: [
          ...(prev[activePersonaId] || []),
          {
            role: "teacher",
            text: "Connection error. Is the server running?",
            personaName: activePersona.personaName,
          },
        ],
      }));
    } finally {
      setLoading(false);
    }
  };

  const canDebate = personas.length >= 2;

  return (
    <div className="rt-app d-flex flex-column align-items-center w-100 py-4 py-md-5">
      <RoundtableCanvas
        personas={personas}
        activePersonaId={activePersonaId}
        onSelectPersona={setActivePersonaId}
        onAdd={() => setOpenBuilder(true)}
      />

      {/* 4-Mode Selector */}
      {personas.length > 0 && (
        <div className="d-flex flex-column flex-md-row align-items-center gap-2 mt-3 px-2 w-100" style={{ maxWidth: "100%" }}>
          <div className="rt-mode-bar d-inline-flex flex-wrap justify-content-center gap-1">
            {MODES.map((m) => {
              const disabled = m.id === "debate" && !canDebate;
              return (
                <button
                  key={m.id}
                  className={"btn btn-sm rt-mode-btn" + (appMode === m.id ? " rt-mode-btn-active" : "")}
                  onClick={() => !disabled && setAppMode(m.id)}
                  disabled={disabled}
                  title={m.desc}
                >
                  {m.icon} <span className="rt-hide-mobile">{m.label}</span>
                </button>
              );
            })}
          </div>
          <div className="d-flex flex-wrap justify-content-center gap-2">
            <button
              className="btn btn-sm btn-outline-info"
              onClick={() => setKnowledgeOpen(true)}
              title="Upload PDFs / notes to the knowledge base"
            >
              📚 <span className="d-none d-sm-inline">Knowledge</span>
            </button>
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={() => setHistoryOpen(true)}
              title="View chat and debate history"
            >
              📜 <span className="d-none d-sm-inline">History</span>
            </button>
            <button
              className="btn btn-sm btn-outline-warning"
              onClick={() => setPersonasOpen(true)}
              title="Manage saved personas"
            >
              👥 <span className="d-none d-sm-inline">Personas</span>
            </button>
          </div>
        </div>
      )}

      {/* Single-teacher chat (Quick / Learning / Exam) */}
      {!isDebateMode && activePersona && (
        <ChatPanel
          activePersona={activePersona}
          messages={activeMessages}
          onSend={handleSendMessage}
          loading={loading}
          onOpenConfig={() => setConfigOpen(true)}
          mode={appMode}
        />
      )}

      {/* Debate mode */}
      {isDebateMode && canDebate && (
        <DebatePanel
          personas={personas}
          mode={appMode}
        />
      )}

      {openBuilder && (
        <PersonaBuilder
          onClose={() => setOpenBuilder(false)}
          onSave={addPersona}
        />
      )}

      {configOpen && activePersona && (
        <PersonaConfig
          persona={activePersona}
          onUpdate={updatePersona}
          onClose={() => setConfigOpen(false)}
        />
      )}

      {knowledgeOpen && (
        <KnowledgeUpload onClose={() => setKnowledgeOpen(false)} />
      )}

      {historyOpen && (
        <HistoryPanel onClose={() => setHistoryOpen(false)} />
      )}

      {personasOpen && (
        <PersonasManager
          onClose={() => setPersonasOpen(false)}
          onImportPersona={importPersona}
        />
      )}
    </div>
  );
}