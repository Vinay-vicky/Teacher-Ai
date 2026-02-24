import mongoose from "mongoose";

const personaSchema = new mongoose.Schema({
  name: { type: String, required: true },
  subject: { type: String, required: true },
  style: { type: String, required: true },
  level: { type: String, required: true },
  model: { type: String, default: "auto" },
  verbosity: { type: String, default: "medium" },
  teachingMode: { type: String, default: "step-by-step" },
  difficulty: { type: String, default: "intermediate" },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Persona", personaSchema);
