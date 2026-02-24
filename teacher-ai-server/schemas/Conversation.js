import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ["user", "assistant", "moderator"], required: true },
  content: { type: String, required: true },
  personaId: { type: mongoose.Schema.Types.ObjectId, ref: "Persona" },
  personaName: { type: String },
  modelUsed: { type: String },
  scoreClarity: { type: Number, min: 0, max: 10 },
  scoreCorrectness: { type: Number, min: 0, max: 10 },
  timestamp: { type: Date, default: Date.now },
});

const conversationSchema = new mongoose.Schema({
  mode: { type: String, enum: ["quick", "learning", "exam", "debate", "quality", "speed"], default: "quick" },
  subject: { type: String },
  messages: [messageSchema],
}, {
  timestamps: true,  // Mongoose auto-manages createdAt & updatedAt
});

export default mongoose.model("Conversation", conversationSchema);
