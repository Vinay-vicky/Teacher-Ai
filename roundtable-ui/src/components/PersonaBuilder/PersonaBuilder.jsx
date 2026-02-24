import { useState } from "react";
import { createPortal } from "react-dom";

const LEVELS = ["School", "College", "Competitive", "Professional"];
const STYLES = ["Friendly", "Strict", "Socratic", "Exam-Oriented"];
const SUBJECTS = ["Math", "Science", "Programming", "Aptitude", "General"];
const DIFFICULTIES = ["Beginner", "Intermediate", "Advanced"];
const VERBOSITIES = ["Short", "Medium", "Very Detailed"];
const TEACHING_MODES = ["Examples", "Analogies", "Step-by-step", "Practice Questions"];
const MODEL_OPTIONS = [
  { id: "auto", label: "Auto (Recommended)" },
  { id: "llama", label: "Llama 3.1 (8B)" },
  { id: "qwen", label: "Qwen 2.5 (7B)" },
  { id: "mistral", label: "Mistral 7B" },
  { id: "phi", label: "Phi-3 Mini" },
];

export default function PersonaBuilder({ onClose, onSave }) {
  const [persona, setPersona] = useState({
    personaName: "",
    level: "",
    teachingStyle: "",
    subject: "",
    difficulty: "",
    verbosity: "Medium",
    teachingMode: ["Examples", "Step-by-step"],
    model: "auto",
  });

  const canSave =
    persona.personaName &&
    persona.level &&
    persona.teachingStyle &&
    persona.subject &&
    persona.difficulty;

  const selectBtn = (field, value) => {
    setPersona({ ...persona, [field]: value });
  };

  const toggleMode = (mode) => {
    setPersona((prev) => ({
      ...prev,
      teachingMode: prev.teachingMode.includes(mode)
        ? prev.teachingMode.filter((m) => m !== mode)
        : [...prev.teachingMode, mode],
    }));
  };

  return createPortal(
    <div className="rt-backdrop position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-2 p-sm-3">
      <div
        className="rt-modal w-100 rounded-4 shadow-lg p-3 p-sm-4 d-flex flex-column gap-3"
        style={{ maxWidth: "min(560px, 95vw)", maxHeight: "90vh", overflowY: "auto" }}
      >
        <h2 className="h5 fw-semibold mb-1">Configure Teacher Persona</h2>

        <input
          type="text"
          placeholder="Persona name (e.g. Friendly Math Tutor)"
          className="form-control rt-input"
          value={persona.personaName}
          onChange={(e) =>
            setPersona({ ...persona, personaName: e.target.value })
          }
        />

        <Section title="Teaching Level">
          {LEVELS.map((v) => (
            <Btn key={v} active={persona.level === v} onClick={() => selectBtn("level", v)}>{v}</Btn>
          ))}
        </Section>

        <Section title="Teaching Style">
          {STYLES.map((v) => (
            <Btn key={v} active={persona.teachingStyle === v} onClick={() => selectBtn("teachingStyle", v)}>{v}</Btn>
          ))}
        </Section>

        <Section title="Subject Expertise">
          {SUBJECTS.map((v) => (
            <Btn key={v} active={persona.subject === v} onClick={() => selectBtn("subject", v)}>{v}</Btn>
          ))}
        </Section>

        <Section title="Difficulty Level">
          {DIFFICULTIES.map((v) => (
            <Btn key={v} active={persona.difficulty === v} onClick={() => selectBtn("difficulty", v)}>{v}</Btn>
          ))}
        </Section>

        <Section title="Explanation Depth">
          {VERBOSITIES.map((v) => (
            <Btn key={v} active={persona.verbosity === v} onClick={() => selectBtn("verbosity", v)}>{v}</Btn>
          ))}
        </Section>

        <Section title="Teaching Methods (multi-select)">
          {TEACHING_MODES.map((v) => (
            <Btn key={v} active={persona.teachingMode.includes(v)} onClick={() => toggleMode(v)}>{v}</Btn>
          ))}
        </Section>

        <Section title="Preferred AI Model">
          <select
            value={persona.model}
            onChange={(e) => selectBtn("model", e.target.value)}
            className="form-select form-select-sm rt-model-select"
            style={{ width: "auto" }}
          >
            {MODEL_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </Section>

        <div className="d-flex justify-content-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn rt-btn-secondary">Cancel</button>
          <button type="button" disabled={!canSave} onClick={() => onSave(persona)} className="btn rt-btn-primary">Add Teacher</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ---------- Small UI helpers ---------- */

function Section({ title, children }) {
  return (
    <div>
      <p className="small mb-2 text-secondary">{title}</p>
      <div className="d-flex gap-2 flex-wrap">{children}</div>
    </div>
  );
}

function Btn({ active, children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={"btn btn-sm rt-chip " + (active ? "rt-chip-active" : "")}
    >
      {children}
    </button>
  );
}