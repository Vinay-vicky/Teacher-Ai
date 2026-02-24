import * as llama from "./llama.js";
import * as qwen from "./qwen.js";
import * as mistral from "./mistral.js";
import * as phi from "./phi.js";

// ── Low memory mode (< 6GB RAM) — disables heavy models ─────
const LOW_MEMORY = true;

// ── Model registry ──────────────────────────────────────────
const ADAPTERS = { llama, qwen, mistral, phi };

// ── Fallback chains by mode ─────────────────────────────────
// In LOW_MEMORY mode, llama is moved to the end as last resort
const ROUTES = LOW_MEMORY
  ? {
      quick:    ["phi", "mistral", "qwen"],
      learning: ["qwen", "mistral", "phi"],
      exam:     ["qwen", "mistral", "phi"],
      debate:   ["qwen", "mistral", "phi"],
    }
  : {
      quick:    ["mistral", "phi", "llama", "qwen"],
      learning: ["llama", "qwen", "mistral", "phi"],
      exam:     ["qwen", "llama", "mistral", "phi"],
      debate:   ["llama", "qwen", "mistral", "phi"],
    };

// ── Central routing decision (single source of truth) ───────
export function routeAI({ mode, persona }) {
  // 1️⃣ QUICK — speed first, zero overhead
  if (mode === "quick") {
    return {
      model: "mistral",
      useRag: false,
      useModerator: false,
    };
  }

  // 2️⃣ EXAM — accuracy + strictness
  if (mode === "exam") {
    return {
      model: "qwen",
      useRag: true,
      useModerator: true,
    };
  }

  // 3️⃣ LEARNING — deep explanation + syllabus support
  if (mode === "learning") {
    return {
      model: LOW_MEMORY ? "qwen" : "llama",
      useRag: true,
      useModerator: false,
    };
  }

  // 4️⃣ DEBATE — multi-model, handled by debate engine
  if (mode === "debate") {
    return {
      model: "auto",
      useRag: true,
      useModerator: true,
    };
  }

  // 5️⃣ PERSONA-BASED OVERRIDES (fallback)
  let model = "llama";

  if (persona?.difficulty === "Beginner" || persona?.level === "School") {
    model = "phi";
  }
  if (persona?.level === "Competitive" || persona?.level === "Professional") {
    model = "qwen";
  }
  if (persona?.subject === "Aptitude" || persona?.subject === "Reasoning") {
    model = "qwen";
  }

  return { model, useRag: false, useModerator: false };
}

// ── Resolve final model (explicit persona pref > routeAI) ───
export function chooseModel(persona, mode = "quick") {
  if (persona.model && persona.model !== "auto") {
    return persona.model;
  }
  return routeAI({ mode, persona }).model;
}

// ── Fallback order starting from chosen model ───────────────
function getFallbackOrder(chosenModel, mode) {
  const chain = ROUTES[mode] || ROUTES.quick;
  // Put chosen model first, then the rest of the chain (deduplicated)
  return [chosenModel, ...chain.filter((m) => m !== chosenModel)];
}

// ── Main entry point ────────────────────────────────────────
export async function route({ persona, systemPrompt, messages, userInput, mode = "quick" }) {
  const chosen = chooseModel(persona, mode);
  const fallbackOrder = getFallbackOrder(chosen, mode);

  const payload = { systemPrompt, messages, userInput };

  for (const modelId of fallbackOrder) {
    const adapter = ADAPTERS[modelId];
    if (!adapter) continue;

    try {
      console.log(`→ Trying ${modelId}...`);
      const reply = await adapter.generate(payload);
      console.log(`✓ ${modelId} responded`);
      return { reply, model: modelId };
    } catch (err) {
      console.warn(`✗ ${modelId} failed: ${err.message}`);
    }
  }

  throw new Error("All models failed");
}
