import { useState, useEffect } from "react";

const STYLES = ["Socratic", "Direct", "Storytelling", "Analogies", "Visual", "Hands-on"];
const LEVELS = ["Beginner", "Intermediate", "Advanced", "Expert"];
const MODELS = ["auto", "qwen", "mistral", "phi", "chatgpt", "claude", "gemini"];
const VERBOSITY = ["concise", "medium", "detailed"];
const DIFFICULTY = ["easy", "intermediate", "hard", "expert"];

export default function PersonasManager({ onClose, onImportPersona }) {
  const [personas, setPersonas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  const emptyPersona = {
    name: "",
    subject: "",
    style: "Socratic",
    level: "Intermediate",
    model: "auto",
    verbosity: "medium",
    teachingMode: "step-by-step",
    difficulty: "intermediate",
  };

  const [formData, setFormData] = useState(emptyPersona);

  useEffect(() => {
    fetchPersonas();
  }, []);

  const fetchPersonas = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/persona");
      setPersonas(await res.json());
    } catch (err) {
      console.error("Failed to fetch personas:", err);
    }
    setLoading(false);
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCreate = async () => {
    if (!formData.name || !formData.subject) {
      alert("Name and Subject are required");
      return;
    }
    try {
      const res = await fetch("/api/persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        fetchPersonas();
        setShowCreate(false);
        setFormData(emptyPersona);
      } else {
        const err = await res.json();
        alert(err.error || "Failed to create");
      }
    } catch (err) {
      alert("Error creating persona");
    }
  };

  const handleUpdate = async () => {
    try {
      const res = await fetch(`/api/persona/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        fetchPersonas();
        setEditingId(null);
        setFormData(emptyPersona);
      }
    } catch (err) {
      alert("Error updating persona");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this persona?")) return;
    try {
      await fetch(`/api/persona/${id}`, { method: "DELETE" });
      fetchPersonas();
    } catch (err) {
      alert("Error deleting persona");
    }
  };

  const startEdit = (p) => {
    setEditingId(p._id);
    setFormData({
      name: p.name,
      subject: p.subject,
      style: p.style,
      level: p.level,
      model: p.model || "auto",
      verbosity: p.verbosity || "medium",
      teachingMode: p.teachingMode || "step-by-step",
      difficulty: p.difficulty || "intermediate",
    });
    setShowCreate(false);
  };

  const handleExport = () => {
    const data = JSON.stringify(personas, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `personas_export_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const imported = JSON.parse(evt.target.result);
        const arr = Array.isArray(imported) ? imported : [imported];

        for (const p of arr) {
          await fetch("/api/persona", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: p.name || p.personaName,
              subject: p.subject,
              style: p.style || p.teachingStyle,
              level: p.level,
              model: p.model || "auto",
              verbosity: p.verbosity || "medium",
              teachingMode: p.teachingMode || "step-by-step",
              difficulty: p.difficulty || "intermediate",
            }),
          });
        }
        fetchPersonas();
        alert(`Imported ${arr.length} persona(s)`);
      } catch (err) {
        alert("Invalid JSON file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const usePersona = (p) => {
    if (onImportPersona) {
      onImportPersona({
        personaName: p.name,
        subject: p.subject,
        teachingStyle: p.style,
        level: p.level,
        model: p.model,
        verbosity: p.verbosity,
        teachingMode: p.teachingMode,
        difficulty: p.difficulty,
      });
      onClose();
    }
  };

  const renderForm = () => (
    <div className="row g-2 mb-3 p-2 p-sm-3 bg-secondary bg-opacity-25 rounded">
      <div className="col-12 col-sm-6">
        <label className="form-label small">Name *</label>
        <input
          type="text"
          className="form-control form-control-sm bg-dark text-light border-secondary"
          value={formData.name}
          onChange={(e) => handleChange("name", e.target.value)}
          placeholder="Prof. Einstein"
        />
      </div>
      <div className="col-12 col-sm-6">
        <label className="form-label small">Subject *</label>
        <input
          type="text"
          className="form-control form-control-sm bg-dark text-light border-secondary"
          value={formData.subject}
          onChange={(e) => handleChange("subject", e.target.value)}
          placeholder="Physics"
        />
      </div>
      <div className="col-6 col-md-4">
        <label className="form-label small">Style</label>
        <select
          className="form-select form-select-sm bg-dark text-light border-secondary"
          value={formData.style}
          onChange={(e) => handleChange("style", e.target.value)}
        >
          {STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="col-6 col-md-4">
        <label className="form-label small">Level</label>
        <select
          className="form-select form-select-sm bg-dark text-light border-secondary"
          value={formData.level}
          onChange={(e) => handleChange("level", e.target.value)}
        >
          {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>
      <div className="col-6 col-md-4">
        <label className="form-label small">Model</label>
        <select
          className="form-select form-select-sm bg-dark text-light border-secondary"
          value={formData.model}
          onChange={(e) => handleChange("model", e.target.value)}
        >
          {MODELS.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>
      <div className="col-6 col-md-4">
        <label className="form-label small">Verbosity</label>
        <select
          className="form-select form-select-sm bg-dark text-light border-secondary"
          value={formData.verbosity}
          onChange={(e) => handleChange("verbosity", e.target.value)}
        >
          {VERBOSITY.map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
      </div>
      <div className="col-6 col-md-4">
        <label className="form-label small">Difficulty</label>
        <select
          className="form-select form-select-sm bg-dark text-light border-secondary"
          value={formData.difficulty}
          onChange={(e) => handleChange("difficulty", e.target.value)}
        >
          {DIFFICULTY.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <div className="col-6 col-md-4">
        <label className="form-label small">Teaching Mode</label>
        <input
          type="text"
          className="form-control form-control-sm bg-dark text-light border-secondary"
          value={formData.teachingMode}
          onChange={(e) => handleChange("teachingMode", e.target.value)}
          placeholder="step-by-step"
        />
      </div>
      <div className="col-12 mt-2">
        {editingId ? (
          <div className="d-flex gap-2">
            <button className="btn btn-sm btn-primary" onClick={handleUpdate}>
              💾 Save Changes
            </button>
            <button className="btn btn-sm btn-outline-secondary" onClick={() => { setEditingId(null); setFormData(emptyPersona); }}>
              Cancel
            </button>
          </div>
        ) : (
          <div className="d-flex gap-2">
            <button className="btn btn-sm btn-success" onClick={handleCreate}>
              ➕ Create Persona
            </button>
            <button className="btn btn-sm btn-outline-secondary" onClick={() => { setShowCreate(false); setFormData(emptyPersona); }}>
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="modal show d-block" style={{ backgroundColor: "rgba(0,0,0,0.7)" }}>
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable mx-2 mx-sm-auto">
        <div className="modal-content bg-dark text-light border-secondary">
          <div className="modal-header border-secondary">
            <h5 className="modal-title">👥 Manage Personas</h5>
            <button className="btn-close btn-close-white" onClick={onClose}></button>
          </div>

          <div className="modal-body" style={{ maxHeight: "70vh" }}>
            {/* Action Buttons */}
            <div className="d-flex flex-wrap gap-2 mb-3">
              <button
                className="btn btn-sm btn-outline-success"
                onClick={() => { setShowCreate(true); setEditingId(null); setFormData(emptyPersona); }}
              >
                ➕ <span className="d-none d-sm-inline">New</span> Persona
              </button>
              <button className="btn btn-sm btn-outline-info" onClick={handleExport}>
                📤 <span className="d-none d-sm-inline">Export All</span>
              </button>
              <label className="btn btn-sm btn-outline-warning mb-0">
                📥 <span className="d-none d-sm-inline">Import</span>
                <input type="file" accept=".json" onChange={handleImport} hidden />
              </label>
            </div>

            {/* Create/Edit Form */}
            {(showCreate || editingId) && renderForm()}

            {/* Personas List */}
            {loading && <p className="text-secondary">Loading...</p>}
            {!loading && personas.length === 0 && (
              <p className="text-secondary">No personas saved yet. Create one above!</p>
            )}
            <div style={{ maxHeight: "300px", overflowY: "auto" }}>
              {personas.map((p) => (
                <div key={p._id} className="d-flex justify-content-between align-items-center p-2 mb-2 rounded bg-secondary bg-opacity-25">
                  <div>
                    <strong className="text-info">{p.name}</strong>
                    <span className="ms-2 text-secondary small">— {p.subject}</span>
                    <div className="small text-secondary">
                      {p.style} • {p.level} • {p.model}
                    </div>
                  </div>
                  <div className="d-flex gap-1">
                    <button
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => usePersona(p)}
                      title="Use in roundtable"
                    >
                      ▶️
                    </button>
                    <button
                      className="btn btn-sm btn-outline-warning"
                      onClick={() => startEdit(p)}
                      title="Edit"
                    >
                      ✏️
                    </button>
                    <button
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => handleDelete(p._id)}
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="modal-footer border-secondary">
            <small className="text-secondary me-auto">{personas.length} personas saved</small>
            <button className="btn btn-outline-secondary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
