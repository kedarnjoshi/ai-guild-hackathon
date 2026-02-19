const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());

// --- Config ---
const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const MODEL = process.env.MODEL || "qwen2.5:32b";
const PORT = process.env.PORT || 3001;
const MOCK = process.env.MOCK === "true";
const OLLAMA_TIMEOUT_MS = 60_000;
const PDF_URL =
  "https://filelist.tudelft.nl/Library/Themaportalen/RDM/Beleid/TU%20Delph%20PRDW__v1.1_19.02.25.pdf";

// --- Load knowledge base and system prompt ---
const knowledgeBase = JSON.parse(
  fs.readFileSync(path.join(__dirname, "prdw_knowledge_base.json"), "utf-8")
);
const systemPrompt = fs.readFileSync(
  path.join(__dirname, "system_prompt.txt"),
  "utf-8"
);

// --- Request logging middleware ---
app.use((req, res, next) => {
  const start = Date.now();
  req._startTime = start;
  res.on("finish", () => {
    const ms = Date.now() - start;
    const msgPreview = req.body?.message
      ? `"${String(req.body.message).slice(0, 50)}"`
      : "-";
    const matches =
      req._matchCount !== undefined ? `kw_matches:${req._matchCount}` : "";
    const method = req._matchMethod ? `method:${req._matchMethod}` : "";
    const parts = [
      `[${new Date().toISOString()}]`,
      `${req.method} ${req.path}`,
      msgPreview !== "-" ? `msg:${msgPreview}` : null,
      matches || null,
      method || null,
      `${ms}ms`,
    ]
      .filter(Boolean)
      .join(" | ");
    console.log(parts);
  });
  next();
});

// --- Keyword matching engine ---
const KEYWORD_MAP = {
  interview: [21, 25, 37],
  survey: [21, 25, 37],
  questionnaire: [21, 25, 37],
  thesis: [20, 21, 25, 37],
  internship: [11, 20],
  graduation: [20],
  gdpr: [13, 21, 26, 46],
  consent: [21],
  "informed consent": [21],
  ethics: [25, 7, 8],
  hrec: [25],
  partner: [13, 14, 18, 23],
  collaboration: [18, 23],
  industry: [10, 18, 23],
  company: [10, 18, 20, 23],
  abroad: [22, 30, 31],
  international: [22, 30, 31],
  overseas: [22, 30, 31],
  travel: [31],
  storage: [39],
  store: [39],
  publish: [48, 3],
  publication: [48, 3],
  journal: [48],
  funding: [19, 36, 43],
  grant: [19, 36],
  proposal: [36, 43],
  nwo: [6, 36],
  "horizon europe": [1, 2, 3, 4, 5],
  horizon: [1, 2, 3, 4, 5],
  medical: [24],
  clinical: [24],
  health: [24, 26],
  device: [27],
  prototype: [27],
  "ce certified": [27],
  testing: [27],
  sensitive: [26, 32],
  vulnerable: [26, 25],
  minor: [22, 25, 26],
  minors: [22, 25, 26],
  children: [22, 25, 26],
  anonymous: [13, 14],
  anonymise: [13, 14],
  pseudonymous: [13, 14, 26],
  dmp: [37],
  "data management plan": [37],
  "data management": [37, 42, 47],
  classification: [32],
  confidential: [10, 32],
  security: [33, 34],
  "knowledge security": [33, 34, 35],
  sanctions: [34],
  "dual use": [34],
  export: [35, 49],
  "export control": [35],
  lab: [28],
  laboratory: [28],
  "lab safety": [28],
  biosafety: [29],
  biosecurity: [29],
  gmo: [29],
  tissue: [29],
  genetic: [12, 29],
  nagoya: [12],
  field: [30],
  fieldwork: [30],
  safety: [28, 30, 31],
  insurance: [44],
  liability: [44],
  budget: [41, 42, 43],
  cost: [41, 42, 43],
  ip: [9, 11],
  "intellectual property": [9, 11],
  patent: [9],
  nda: [10],
  "non-disclosure": [10],
  confidentiality: [10],
  sharing: [15, 16, 17],
  "data sharing": [15, 16, 17],
  transfer: [16, 17],
  "data transfer": [17],
  exchange: [16],
  dpa: [13],
  "data processing": [13],
  jca: [14],
  "joint controller": [14],
  dpia: [26],
  "impact assessment": [26],
  "open access": [3],
  "open science": [3],
  fair: [3],
  "code of conduct": [5, 6],
  allea: [5],
  nccri: [6],
  integrity: [5, 6],
  dei: [1],
  diversity: [1],
  inclusion: [1],
  gender: [1],
  impact: [2],
  dnsh: [4],
  environment: [4],
  compensation: [45],
  payment: [45],
  remuneration: [45],
  volunteer: [45],
  crowdsourcing: [45],
  register: [46],
  "gdpr register": [46],
  "compliant tool": [38],
  tooling: [38],
  approved: [38],
  repository: [40],
  "4tu": [40],
  archive: [40],
  "data steward": [37, 39, 40],
  "privacy team": [13, 14, 16, 26],
  "contract manager": [9, 10, 18, 19],
  fisc: [32],
  hse: [28, 29, 30, 41],
  metc: [24],
  "social media": [21, 25, 37],
  observation: [21, 25],
  recording: [21, 25],
  video: [21, 25],
  audio: [21, 25],
  "personal data": [13, 14, 15, 16, 17, 21, 26, 37],
  "how long": [],
  timeline: [],
  "how fast": [],
  start: [],
  begin: [],
  first: [],
  need: [],
  require: [],
};

function findRelevantItems(message) {
  const msgLower = message.toLowerCase();
  const matchedIds = new Set();

  // Check keyword map
  for (const [keyword, itemIds] of Object.entries(KEYWORD_MAP)) {
    if (msgLower.includes(keyword)) {
      itemIds.forEach((id) => matchedIds.add(id));
    }
  }

  // Check item triggers
  for (const item of knowledgeBase.items) {
    const triggers = item.triggers || [];
    for (const trigger of triggers) {
      if (
        msgLower.includes(trigger.replace(/_/g, " ")) ||
        msgLower.includes(trigger)
      ) {
        matchedIds.add(item.id);
        break;
      }
    }
  }

  // Always include core items if someone mentions human subjects/research
  const humanKeywords = [
    "human",
    "participant",
    "subject",
    "volunteer",
    "respondent",
    "user study",
    "user test",
  ];
  if (humanKeywords.some((k) => msgLower.includes(k))) {
    [21, 25, 37].forEach((id) => matchedIds.add(id));
  }

  // Get full item objects
  const items = knowledgeBase.items.filter((item) => matchedIds.has(item.id));

  // Sort by ID for consistency
  items.sort((a, b) => a.id - b.id);

  return items.slice(0, 12); // Cap at 12 items to keep context manageable
}

function formatItemsAsContext(items) {
  if (items.length === 0) {
    return "No specific PRDW+ items matched. Ask the user about their research phase, data type, participants, and partners to give targeted advice.";
  }

  return items
    .map(
      (item) => `
ITEM ${item.id}: ${item.name}${item.is_prdw_plus ? " [+]" : ""}
Summary: ${item.summary}
What it involves: ${item.what_does_it_involve}
Timeline: ${item.timeline || "N/A"}
Speed up: ${item.how_to_reduce_timeline || "N/A"}
Contacts: ${(item.contacts || []).join(", ") || "N/A"}
Relevant phases: ${(item.relevant_phases || []).join(", ")}
`
    )
    .join("\n---\n");
}

/** Format a relevant item for the API response (matches API reference shape) */
function formatItemResponse(item) {
  return {
    id: item.id,
    name: item.name,
    timeline: item.timeline || null,
    contacts: item.contacts || [],
    pdf_page: item.pdf_page || null,
    urls: item.urls || [],
  };
}

/** Fetch with AbortController timeout */
async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OLLAMA_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

// --- Input validation helper for /chat endpoints ---
function validateChatBody(req, res) {
  const { message, history } = req.body || {};

  if (!message || typeof message !== "string" || message.trim() === "") {
    res.status(400).json({ error: "message is required and must be a non-empty string" });
    return null;
  }

  if (history !== undefined && !Array.isArray(history)) {
    res.status(400).json({ error: "history must be an array" });
    return null;
  }

  return {
    message: message.trim().slice(0, 2000),
    history: history || [],
  };
}

// --- Routes ---

// Health check
app.get("/health", async (req, res) => {
  if (MOCK) {
    return res.json({
      status: "ok",
      ollama: "mock",
      models: [],
      activeModel: MODEL,
      mock: true,
    });
  }

  try {
    const response = await fetchWithTimeout(`${OLLAMA_URL}/api/tags`);
    const data = await response.json();
    const models = data.models?.map((m) => m.name) || [];
    res.json({
      status: "ok",
      ollama: "connected",
      models,
      activeModel: MODEL,
    });
  } catch (err) {
    res.status(503).json({
      status: "error",
      ollama: "disconnected",
      error: err.message,
    });
  }
});

// Chat endpoint
app.post("/chat", async (req, res) => {
  const validated = validateChatBody(req, res);
  if (!validated) return;
  const { message, history } = validated;

  // Find relevant items from knowledge base
  const relevantItems = findRelevantItems(message);

  // Attach match metadata for logging middleware
  req._matchCount = relevantItems.length;
  req._matchMethod = relevantItems.length >= 3 ? "keyword" : "keyword+llm-fallback";

  const responseItems = relevantItems.map(formatItemResponse);

  // --- MOCK mode ---
  if (MOCK) {
    const names = relevantItems.map((i) => i.name).join(", ") || "none";
    const pages = relevantItems
      .filter((i) => i.pdf_page)
      .map((i) => `p.${i.pdf_page}`)
      .join(", ");
    return res.json({
      answer: `Mock mode: Ollama not connected. Matched items: ${names}.${pages ? ` See pages: ${pages}.` : ""}`,
      relevant_items: responseItems,
      pdf_url: PDF_URL,
      match_method: "keyword",
      model: null,
      mock: true,
    });
  }

  // --- Build Ollama request ---
  const contextStr = formatItemsAsContext(relevantItems);
  const enhancedPrompt = `RELEVANT PRDW+ ITEMS FOR THIS QUESTION:
${contextStr}

USER QUESTION: ${message}

Answer based on the PRDW+ items above. Be concise and actionable. Use the 🔴🟡🟢 format from your instructions.`;

  const messages = [];
  const recentHistory = history.slice(-6);
  for (const msg of recentHistory) {
    messages.push({ role: msg.role, content: msg.content });
  }
  messages.push({ role: "user", content: enhancedPrompt });

  try {
    const ollamaResponse = await fetchWithTimeout(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        system: systemPrompt,
        messages,
        stream: false,
        options: { temperature: 0.3, num_ctx: 8192 },
      }),
    });

    if (!ollamaResponse.ok) {
      throw new Error(`Ollama returned ${ollamaResponse.status}`);
    }

    const data = await ollamaResponse.json();

    return res.json({
      answer: data.message?.content || "Sorry, could not generate a response.",
      relevant_items: responseItems,
      pdf_url: PDF_URL,
      match_method: req._matchMethod,
      model: MODEL,
    });
  } catch (err) {
    // Graceful fallback: still return matched items even if Ollama is down
    console.error("Ollama unavailable for /chat:", err.message);
    return res.json({
      answer:
        "AI summary unavailable — Ollama is not reachable. Here are the relevant guideline sections.",
      relevant_items: responseItems,
      pdf_url: PDF_URL,
      match_method: req._matchMethod,
      model: null,
    });
  }
});

// Streaming chat endpoint (for real-time typing effect)
app.post("/chat/stream", async (req, res) => {
  const validated = validateChatBody(req, res);
  if (!validated) return;
  const { message, history } = validated;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const relevantItems = findRelevantItems(message);
  req._matchCount = relevantItems.length;
  req._matchMethod = relevantItems.length >= 3 ? "keyword" : "keyword+llm-fallback";

  const responseItems = relevantItems.map(formatItemResponse);

  // Send relevant items first (always)
  res.write(`data: ${JSON.stringify({ type: "items", items: responseItems })}\n\n`);

  // --- MOCK mode ---
  if (MOCK) {
    const names = relevantItems.map((i) => i.name).join(", ") || "none";
    const pages = relevantItems
      .filter((i) => i.pdf_page)
      .map((i) => `p.${i.pdf_page}`)
      .join(", ");
    const mockAnswer = `Mock mode: Ollama not connected. Matched items: ${names}.${pages ? ` See pages: ${pages}.` : ""}`;
    res.write(`data: ${JSON.stringify({ type: "token", content: mockAnswer })}\n\n`);
    res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
    return res.end();
  }

  // --- Build Ollama request ---
  const contextStr = formatItemsAsContext(relevantItems);
  const enhancedPrompt = `RELEVANT PRDW+ ITEMS FOR THIS QUESTION:
${contextStr}

USER QUESTION: ${message}

Answer based on the PRDW+ items above. Be concise and actionable.`;

  const messages = [];
  const recentHistory = history.slice(-6);
  for (const msg of recentHistory) {
    messages.push({ role: msg.role, content: msg.content });
  }
  messages.push({ role: "user", content: enhancedPrompt });

  try {
    const ollamaResponse = await fetchWithTimeout(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        system: systemPrompt,
        messages,
        stream: true,
        options: { temperature: 0.3, num_ctx: 8192 },
      }),
    });

    const reader = ollamaResponse.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split("\n").filter(Boolean);

      for (const line of lines) {
        try {
          const parsed = JSON.parse(line);
          if (parsed.message?.content) {
            res.write(
              `data: ${JSON.stringify({ type: "token", content: parsed.message.content })}\n\n`
            );
          }
          if (parsed.done) {
            res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
          }
        } catch { }
      }
    }

    res.end();
  } catch (err) {
    console.error("Stream error:", err.message);
    res.write(
      `data: ${JSON.stringify({ type: "error", error: "AI summary unavailable — Ollama is not reachable." })}\n\n`
    );
    res.end();
  }
});

// Get triage questions (for frontend intake form)
app.get("/triage", (req, res) => {
  try {
    res.json(knowledgeBase.decision_logic.triage_questions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get items by IDs (for frontend to show details)
app.get("/items/:ids", (req, res) => {
  try {
    const ids = req.params.ids.split(",").map(Number);
    const items = knowledgeBase.items.filter((i) => ids.includes(i.id));
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all contacts
app.get("/contacts", (req, res) => {
  try {
    res.json(knowledgeBase.key_contacts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get research phases
app.get("/phases", (req, res) => {
  try {
    res.json(knowledgeBase.research_phases);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Start ---
app.listen(PORT, "0.0.0.0", () => {
  console.log(`
╔═══════════════════════════════════════╗
║     PRDW+ Research Assistant API      ║
╠═══════════════════════════════════════╣
║  Server:  http://0.0.0.0:${PORT}        ║
║  Model:   ${MODEL.padEnd(27)}║
║  Ollama:  ${OLLAMA_URL.padEnd(27)}║
║  Mock:    ${String(MOCK).padEnd(27)}║
╠═══════════════════════════════════════╣
║  Endpoints:                           ║
║  POST /chat         - Ask a question  ║
║  POST /chat/stream  - Streaming chat  ║
║  GET  /health       - Health check    ║
║  GET  /triage       - Intake form Qs  ║
║  GET  /items/:ids   - Item details    ║
║  GET  /contacts     - Key contacts    ║
║  GET  /phases       - Research phases ║
╚═══════════════════════════════════════╝
  `);
  if (MOCK) {
    console.log("⚠️  MOCK MODE ACTIVE — Ollama will not be called.");
  }
});
