import { useState, useEffect } from "react";

export default function HistoryPanel({ onClose, onLoadConversation, onLoadDebate }) {
  const [activeTab, setActiveTab] = useState("chat");
  const [chatHistory, setChatHistory] = useState([]);
  const [debateHistory, setDebateHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);
  const [fullItem, setFullItem] = useState(null);

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const [chatRes, debateRes] = await Promise.all([
        fetch("/api/chat/history"),
        fetch("/api/debate/history"),
      ]);
      setChatHistory(await chatRes.json());
      setDebateHistory(await debateRes.json());
    } catch (err) {
      console.error("Failed to fetch history:", err);
    }
    setLoading(false);
  };

  const loadFullItem = async (id, type) => {
    try {
      const endpoint = type === "chat" ? `/api/chat/${id}` : `/api/debate/${id}`;
      const res = await fetch(endpoint);
      const data = await res.json();
      setFullItem({ type, data });
      setSelectedItem(id);
    } catch (err) {
      console.error("Failed to load item:", err);
    }
  };

  const deleteItem = async (id, type) => {
    if (!confirm("Delete this " + type + "?")) return;
    try {
      const endpoint = type === "chat" ? `/api/chat/${id}` : `/api/debate/${id}`;
      await fetch(endpoint, { method: "DELETE" });
      fetchHistory();
      if (selectedItem === id) {
        setSelectedItem(null);
        setFullItem(null);
      }
    } catch (err) {
      console.error("Failed to delete:", err);
    }
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const list = activeTab === "chat" ? chatHistory : debateHistory;

  return (
    <div className="modal show d-block" style={{ backgroundColor: "rgba(0,0,0,0.7)" }}>
      <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable mx-2 mx-sm-auto">
        <div className="modal-content bg-dark text-light border-secondary">
          <div className="modal-header border-secondary">
            <h5 className="modal-title">📜 History</h5>
            <button className="btn-close btn-close-white" onClick={onClose}></button>
          </div>

          <div className="modal-body" style={{ minHeight: "300px", maxHeight: "70vh" }}>
            {/* Tab Navigation */}
            <ul className="nav nav-tabs mb-3 flex-nowrap overflow-auto">
              <li className="nav-item">
                <button
                  className={`nav-link text-nowrap ${activeTab === "chat" ? "active bg-dark text-light" : "text-secondary"}`}
                  onClick={() => { setActiveTab("chat"); setSelectedItem(null); setFullItem(null); }}
                >
                  💬 Chats ({chatHistory.length})
                </button>
              </li>
              <li className="nav-item">
                <button
                  className={`nav-link text-nowrap ${activeTab === "debate" ? "active bg-dark text-light" : "text-secondary"}`}
                  onClick={() => { setActiveTab("debate"); setSelectedItem(null); setFullItem(null); }}
                >
                  🏓 Debates ({debateHistory.length})
                </button>
              </li>
            </ul>

            <div className="row g-3">
              {/* List Column */}
              <div className="col-12 col-md-5 border-md-end border-secondary pe-md-3" style={{ maxHeight: "350px", overflowY: "auto" }}>
                {loading && <p className="text-secondary">Loading...</p>}
                {!loading && list.length === 0 && (
                  <p className="text-secondary">No {activeTab} history yet.</p>
                )}
                {list.map((item) => (
                  <div
                    key={item._id}
                    className={`p-2 mb-2 rounded cursor-pointer ${selectedItem === item._id ? "bg-primary" : "bg-secondary bg-opacity-25"}`}
                    style={{ cursor: "pointer" }}
                    onClick={() => loadFullItem(item._id, activeTab)}
                  >
                    <div className="d-flex justify-content-between align-items-start">
                      <div className="grow me-2" style={{ minWidth: 0 }}>
                        <small className="text-info">{formatDate(item.createdAt)}</small>
                        <p className="mb-0 text-truncate small">
                          {activeTab === "chat"
                            ? item.preview || "(empty)"
                            : item.question?.slice(0, 60) || "(no question)"}
                        </p>
                        <small className="text-secondary">
                          {activeTab === "chat"
                            ? `${item.mode} • ${item.messageCount || 0} msgs`
                            : `${item.responses?.length || 0} teachers`}
                        </small>
                      </div>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={(e) => { e.stopPropagation(); deleteItem(item._id, activeTab); }}
                        title="Delete"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Detail Column */}
              <div className="col-12 col-md-7 ps-md-3 mt-3 mt-md-0" style={{ maxHeight: "350px", overflowY: "auto" }}>
                {!fullItem && (
                  <p className="text-secondary text-center mt-3 mt-md-5">
                    Select an item to view details
                  </p>
                )}

                {fullItem?.type === "chat" && (
                  <div>
                    <div className="d-flex justify-content-between mb-3">
                      <span className="badge bg-info">{fullItem.data.mode} mode</span>
                      <span className="badge bg-secondary">{fullItem.data.subject}</span>
                    </div>
                    {fullItem.data.messages?.map((msg, i) => (
                      <div key={i} className={`mb-2 ${msg.role === "user" ? "text-end" : ""}`}>
                        <div
                          className={`d-inline-block p-2 rounded small ${
                            msg.role === "user" ? "bg-primary" : "bg-secondary bg-opacity-50"
                          }`}
                          style={{ maxWidth: "85%" }}
                        >
                          <small className="d-block text-info mb-1">
                            {msg.role === "user" ? "You" : msg.personaName || "Teacher"}
                          </small>
                          {msg.content}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {fullItem?.type === "debate" && (
                  <div>
                    <div className="alert alert-secondary small mb-3">
                      <strong>Question:</strong> {fullItem.data.question}
                    </div>
                    {fullItem.data.responses?.map((r, i) => (
                      <div key={i} className="mb-3 p-2 rounded bg-secondary bg-opacity-25">
                        <div className="d-flex justify-content-between">
                          <strong className="text-info">{r.personaName}</strong>
                          <small className="text-secondary">{r.modelUsed}</small>
                        </div>
                        <p className="small mb-0 mt-1">{r.content}</p>
                      </div>
                    ))}
                    {fullItem.data.moderatorSummary && (
                      <div className="alert alert-info small">
                        <strong>📋 Moderator:</strong><br />
                        {fullItem.data.moderatorSummary}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="modal-footer border-secondary">
            <button className="btn btn-outline-secondary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
