import { createPortal } from "react-dom";

const STYLES = ["Friendly", "Strict", "Socratic", "Exam-Oriented"];
const VERBOSITIES = ["Short", "Medium", "Very Detailed"];
const TEACHING_MODES = ["Examples", "Analogies", "Step-by-step", "Practice Questions"];
const MODEL_OPTIONS = [
  { id: "auto", label: "Auto (Recommended)" },
  { id: "llama", label: "Llama 3.1 (8B)" },
  { id: "qwen", label: "Qwen 2.5 (7B)" },
  { id: "mistral", label: "Mistral 7B" },
  { id: "phi", label: "Phi-3 Mini" },
];

export default function PersonaConfig({ persona, onUpdate, onClose }) {
  const update = (field, value) => {
    onUpdate({ ...persona, [field]: value });
  };

  const toggleMode = (mode) => {
    const modes = persona.teachingMode || [];
    const next = modes.includes(mode)
      ? modes.filter((m) => m !== mode)
      : [...modes, mode];
    onUpdate({ ...persona, teachingMode: next });
  };

  return createPortal(
    <div className="rt-backdrop position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-2 p-sm-3">
      <div
        className="rt-modal w-100 rounded-4 shadow-lg p-3 p-sm-4 d-flex flex-column gap-3"
        style={{ maxWidth: "min(480px, 95vw)", maxHeight: "85vh", overflowY: "auto" }}
      >
        <div className="d-flex justify-content-between align-items-center">
          <h2 className="h6 fw-semibold mb-0">
            <span className="opacity-50 me-1">{"\u2699\uFE0F"}</span>
            {persona.personaName}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-sm rt-btn-secondary"
          >
            {"\u2715"}
          </button>
        </div>

        <div className="small text-secondary mb-1">
          {persona.subject} &middot; {persona.level} &middot; {persona.difficulty}
        </div>

        <Section title="Teaching Style">
          {STYLES.map((v) => (
            <Btn
              key={v}
              active={persona.teachingStyle === v}
              onClick={() => update("teachingStyle", v)}
            >
              {v}
            </Btn>
          ))}
        </Section>

        <Section title="Explanation Depth">
          {VERBOSITIES.map((v) => (
            <Btn
              key={v}
              active={persona.verbosity === v}
              onClick={() => update("verbosity", v)}
            >
              {v}
            </Btn>
          ))}
        </Section>

        <Section title="Teaching Methods">
          {TEACHING_MODES.map((v) => (
            <Btn
              key={v}
              active={(persona.teachingMode || []).includes(v)}
              onClick={() => toggleMode(v)}
            >
              {v}
            </Btn>
          ))}
        </Section>

        <Section title="Preferred Model">
          <select
            value={persona.model || "auto"}
            onChange={(e) => update("model", e.target.value)}
            className="form-select form-select-sm rt-model-select"
            style={{ width: "auto" }}
          >
            {MODEL_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </Section>

        <div className="text-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-sm rt-btn-primary px-3"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ---------- Helpers ---------- */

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
