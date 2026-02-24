import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, ".env"), override: true });

import express from "express";
import cors from "cors";
import chatRouter from "./routes/chat.js";
import debateRouter from "./routes/debate.js";
import ragRouter from "./routes/rag.js";
import personaRouter from "./routes/persona.js";
import { connectDB } from "./config/db.js";

// Connect to MongoDB
connectDB();


const app = express();
const PORT = 5055;

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.use("/api/chat", chatRouter);
app.use("/api/debate", debateRouter);
app.use("/api/rag", ragRouter);
app.use("/api/persona", personaRouter);

app.get("/", (_req, res) => {
  res.json({ status: "Teacher AI server running" });
});

import { execSync } from "child_process";

const server = app.listen(PORT, () => {
  console.log(`Teacher AI server listening on http://localhost:${PORT}`);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.warn(`Port ${PORT} in use — killing old process...`);
    try {
      execSync(
        `for /f "tokens=5" %a in ('netstat -aon ^| findstr :${PORT} ^| findstr LISTENING') do taskkill /PID %a /F`,
        { shell: "cmd.exe", stdio: "ignore" }
      );
    } catch (_) { /* may already be gone */ }
    setTimeout(() => {
      server.close();
      app.listen(PORT, () => {
        console.log(`Teacher AI server listening on http://localhost:${PORT} (recovered)`);
      });
    }, 1500);
  } else {
    throw err;
  }
});
