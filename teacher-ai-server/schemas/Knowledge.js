import mongoose from "mongoose";

const knowledgeChunkSchema = new mongoose.Schema({
  documentId: { type: mongoose.Schema.Types.ObjectId, ref: "Document" },
  subject: { type: String, required: true, index: true },
  content: { type: String, required: true },
  embedding: { type: [Number] },
  chunkIndex: { type: Number },
  createdAt: { type: Date, default: Date.now },
});

const documentSchema = new mongoose.Schema({
  filename: { type: String, required: true },
  subject: { type: String, required: true, index: true },
  totalChunks: { type: Number },
  uploadedBy: { type: String },
  createdAt: { type: Date, default: Date.now },
});

export const KnowledgeChunk = mongoose.model("KnowledgeChunk", knowledgeChunkSchema);
export const Document = mongoose.model("Document", documentSchema);
