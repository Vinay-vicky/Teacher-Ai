import mongoose from "mongoose";

const debateResponseSchema = new mongoose.Schema({
  personaId: { type: mongoose.Schema.Types.ObjectId, ref: "Persona" },
  personaName: { type: String, required: true },
  modelUsed: { type: String },
  content: { type: String, required: true },
  scoreClarity: { type: Number, min: 0, max: 10 },
  scoreCorrectness: { type: Number, min: 0, max: 10 },
  isIncorrect: { type: Boolean, default: false },
  timestamp: { type: Date, default: Date.now },
});

const debateSchema = new mongoose.Schema({
  question: { type: String, required: true },
  subject: { type: String },
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "Persona" }],
  responses: [debateResponseSchema],
  moderatorEnabled: { type: Boolean, default: true },
  moderatorSummary: { type: String },
  finalTakeaway: { type: String },
  savedAsNote: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Debate", debateSchema);
