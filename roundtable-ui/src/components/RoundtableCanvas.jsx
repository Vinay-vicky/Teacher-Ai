import { useState, useEffect } from "react";

// Hook to get responsive size
function useResponsiveSize() {
  const getSize = () => {
    const width = window.innerWidth;
    if (width < 400) return { size: 260, radius: 100, avatarSize: 36 };
    if (width < 576) return { size: 300, radius: 115, avatarSize: 40 };
    if (width < 768) return { size: 340, radius: 130, avatarSize: 44 };
    return { size: 384, radius: 140, avatarSize: 48 };
  };

  const [dims, setDims] = useState(getSize);

  useEffect(() => {
    const handleResize = () => setDims(getSize());
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return dims;
}

export default function RoundtableCanvas({
  personas,
  activePersonaId,
  onSelectPersona,
  onAdd,
}) {
  const { size, radius, avatarSize } = useResponsiveSize();
  const center = size / 2;

  return (
    <div className="d-flex flex-column align-items-center gap-4">
      <h1 className="rt-title h4 fw-semibold mb-0">
        Teacher AI – Roundtable
      </h1>

      <div
        className="rt-table position-relative rounded-circle d-flex align-items-center justify-content-center"
        style={{ width: size, height: size }}
      >
        {personas.length === 0 && (
          <p className="text-secondary small text-center px-3">
            No teacher personas yet.
            <br />
            Add a teacher to start the roundtable.
          </p>
        )}

        {personas.map((p, index) => {
          const angle = (2 * Math.PI / personas.length) * index;
          const halfAvatar = avatarSize / 2;
          const x = center + radius * Math.cos(angle) - halfAvatar;
          const y = center + radius * Math.sin(angle) - halfAvatar;

          const isActive = p.id === activePersonaId;

          return (
            <div
              key={p.id}
              onClick={() => onSelectPersona(p.id)}
              className="position-absolute d-flex flex-column align-items-center small rt-seat"
              style={{ left: x, top: y, cursor: "pointer" }}
            >
              <div
                className={`rt-seat-avatar rounded-circle d-flex align-items-center justify-content-center shadow ${
                  isActive ? "rt-seat-active" : "rt-seat-inactive"
                }`}
                style={{ width: avatarSize, height: avatarSize }}
              >
                👨‍🏫
              </div>

              <span
                className={`mt-1 text-center text-truncate rt-seat-name d-block ${
                  isActive ? "rt-seat-name-active" : ""
                }`}
              >
                {p.personaName}
              </span>
              <span className="rt-seat-tag text-center d-block">
                {p.subject} · {p.teachingStyle}
              </span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onAdd}
        className="btn rt-btn-primary px-4 py-2"
      >
        ➕ Add Teacher Persona
      </button>
    </div>
  );
}