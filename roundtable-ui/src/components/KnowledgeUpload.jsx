import { useState, useEffect } from "react";

export default function KnowledgeUpload({ onClose }) {
  const [file, setFile] = useState(null);
  const [subject, setSubject] = useState("general");
  const [textInput, setTextInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState("pdf"); // pdf | text

  // Load stats on mount
  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const res = await fetch("/api/rag/stats");
      const data = await res.json();
      setStats(data);
    } catch {
      setStats(null);
    }
  };

  const handleUploadPDF = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("subject", subject);

      const res = await fetch("/api/rag/ingest", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (res.ok) {
        setResult(data);
        setFile(null);
        fetchStats();
      } else {
        setError(data.error || "Upload failed");
      }
    } catch (err) {
      setError("Connection error. Is the server running?");
    } finally {
      setUploading(false);
    }
  };

  const handleIngestText = async (e) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/rag/ingest-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textInput,
          subject,
          sourceName: "manual-notes",
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setResult(data);
        setTextInput("");
        fetchStats();
      } else {
        setError(data.error || "Ingest failed");
      }
    } catch (err) {
      setError("Connection error. Is the server running?");
    } finally {
      setUploading(false);
    }
  };

  const handleClearSubject = async (subj) => {
    if (!confirm(`Clear all knowledge for "${subj}"?`)) return;
    try {
      await fetch(`/api/rag/${subj}`, { method: "DELETE" });
      fetchStats();
    } catch {
      setError("Failed to clear subject");
    }
  };

  return (
    <div className="rt-overlay" onClick={onClose}>
      <div
        className="rt-knowledge-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="mb-0">📚 Knowledge Base</h5>
          <button className="btn btn-sm btn-outline-secondary" onClick={onClose}>✕</button>
        </div>

        {/* Tabs */}
        <div className="btn-group btn-group-sm w-100 mb-3">
          <button
            className={`btn ${tab === "pdf" ? "btn-primary" : "btn-outline-secondary"}`}
            onClick={() => setTab("pdf")}
          >
            📄 Upload PDF
          </button>
          <button
            className={`btn ${tab === "text" ? "btn-primary" : "btn-outline-secondary"}`}
            onClick={() => setTab("text")}
          >
            ✏️ Paste Notes
          </button>
        </div>

        {/* Subject selector */}
        <div className="mb-3">
          <label className="form-label small text-secondary">Subject Tag</label>
          <input
            type="text"
            className="form-control form-control-sm rt-input"
            value={subject}
            onChange={(e) => setSubject(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
            placeholder="e.g. math, physics, history"
          />
        </div>

        {/* PDF Upload */}
        {tab === "pdf" && (
          <form onSubmit={handleUploadPDF}>
            <div className="mb-3">
              <input
                type="file"
                accept=".pdf"
                className="form-control form-control-sm rt-input"
                onChange={(e) => setFile(e.target.files[0])}
              />
              {file && (
                <small className="text-secondary mt-1 d-block">
                  {file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)
                </small>
              )}
            </div>
            <button
              type="submit"
              className="btn btn-sm btn-primary w-100"
              disabled={!file || uploading}
            >
              {uploading ? "⏳ Processing..." : "Upload & Ingest"}
            </button>
          </form>
        )}

        {/* Text Notes */}
        {tab === "text" && (
          <form onSubmit={handleIngestText}>
            <div className="mb-3">
              <textarea
                className="form-control form-control-sm rt-input"
                rows={6}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Paste your study notes, textbook extracts, or any text here..."
              />
            </div>
            <button
              type="submit"
              className="btn btn-sm btn-primary w-100"
              disabled={!textInput.trim() || uploading}
            >
              {uploading ? "⏳ Processing..." : "Ingest Notes"}
            </button>
          </form>
        )}

        {/* Result */}
        {result && (
          <div className="alert alert-success mt-3 py-2 small">
            ✅ Ingested <strong>{result.totalChunks || result.chunks}</strong> chunks
            into <strong>{result.subject}</strong>
            {result.pages && <> from {result.pages} pages</>}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="alert alert-danger mt-3 py-2 small">⚠️ {error}</div>
        )}

        {/* Knowledge Base Stats */}
        {stats && stats.subjects && stats.subjects.length > 0 && (
          <div className="mt-3">
            <h6 className="text-secondary small">Knowledge Base</h6>
            <div className="list-group list-group-flush">
              {stats.subjects.map((s) => (
                <div
                  key={s.subject}
                  className="list-group-item d-flex justify-content-between align-items-center rt-stat-item"
                >
                  <span>
                    <strong>{s.subject}</strong>
                    <small className="text-secondary ms-2">{s.entries} chunks</small>
                  </span>
                  <button
                    className="btn btn-sm btn-outline-danger py-0 px-2"
                    onClick={() => handleClearSubject(s.subject)}
                    title="Clear this subject's knowledge"
                  >
                    🗑
                  </button>
                </div>
              ))}
            </div>
            <small className="text-secondary mt-1 d-block">
              Total: {stats.totalEntries} chunks across {stats.subjects.length} subject(s)
            </small>
          </div>
        )}
      </div>
    </div>
  );
}
