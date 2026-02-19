# PRDW+ Research Assistant — Server Setup Plan

## What This Is

A Node.js API server for a hackathon project. It helps TU Delft researchers navigate a 70-page research guidelines PDF (PRDW+) by matching their questions to relevant sections and generating answers via a local LLM (Ollama).

## Files In This Directory

- `prdw_knowledge_base.json` — All 49 guideline items structured with triggers, timelines, contacts, page numbers, URLs. DO NOT MODIFY.
- `system_prompt.txt` — LLM behavior instructions. DO NOT MODIFY.
- `server.js` — Express server. This is what you're working on.
- `package.json` — Dependencies: express, cors.

## Architecture

```
[Client browsers on other machines] --HTTP--> [This machine: Node.js (port 3001) + Ollama (port 11434)]
```

## What The Server Does

1. Receives a question from the client
2. Keyword-matches against the knowledge base to find relevant PRDW+ items
3. If keyword matching finds < 3 items, asks Ollama to pick items from a compact index (LLM fallback)
4. Sends ONLY the matched items (max 12) + system prompt + question to Ollama
5. Returns: AI answer + matched items with page numbers, timelines, contacts, URLs
6. Also serves reference data (triage questions, contacts, phases) via GET endpoints

## What You Need To Do

### Step 1: Install dependencies

```bash
npm install
```

### Step 2: Review server.js

Read through server.js and understand the flow:
- Keyword matching engine (`findRelevantItems`)
- LLM fallback (`llmSelectItems` + `getRelevantItems`)
- Context formatting (`formatItemsAsContext`)
- Endpoints: POST /chat, POST /chat/stream, GET /health, GET /triage, GET /items/:ids, GET /contacts, GET /phases

### Step 3: Add robustness

Add these improvements to server.js:

1. **Request timeout for Ollama calls** — Use AbortController with a 60-second timeout on all fetch calls to Ollama. If Ollama is slow or down, the request should fail gracefully, not hang forever.

2. **Input validation** — The POST /chat endpoint should:
   - Reject empty or missing `message` field with 400
   - Trim the message
   - Cap message length at 2000 characters
   - Validate that `history` (if provided) is an array

3. **Error responses** — Every error should return JSON like `{"error": "description"}`, never crash the server.

4. **Request logging** — Log each request with: timestamp, endpoint, message preview (first 50 chars), number of keyword matches, match method used, response time in ms.

5. **Graceful Ollama failure** — If Ollama is unreachable on /chat, still return the keyword-matched items with a message like "AI summary unavailable, but here are the relevant guideline sections." This way the researcher still gets value even if Ollama is down.

### Step 4: Add a mock mode

Add a `MOCK=true` environment variable option. When MOCK is true:
- Don't call Ollama at all
- For /chat, return the keyword-matched items + a mock answer like "Mock mode: Ollama not connected. Matched items: [item names]. See pages: [page numbers]."
- This lets us develop and test the frontend without Ollama running

Usage: `MOCK=true node server.js`

### Step 5: Verify all endpoints work in mock mode

Test each endpoint:

```bash
# Health (should show mock mode)
curl http://localhost:3001/health

# Chat (should return keyword matches + mock answer)
curl -X POST http://localhost:3001/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "I am doing interviews for my MSc thesis"}'

# Triage questions
curl http://localhost:3001/triage

# Items by ID
curl http://localhost:3001/items/21,25,37

# Contacts
curl http://localhost:3001/contacts

# Phases
curl http://localhost:3001/phases
```

Verify all return valid JSON with correct data.

### Step 6: Network setup

The server binds to `0.0.0.0:3001`. Find this machine's local IP:

```bash
hostname -I | awk '{print $1}'
```

Open the firewall if needed:
```bash
sudo ufw allow 3001
```

Test from another machine: `curl http://<SERVER_IP>:3001/health`

Give the frontend team the base URL: `http://<SERVER_IP>:3001`

## Rules

- DO NOT modify `prdw_knowledge_base.json` or `system_prompt.txt`
- DO NOT change the endpoint signatures (paths, request/response shapes) — the frontend team depends on them
- DO NOT add new dependencies unless absolutely necessary
- Keep all changes in server.js and package.json only

## API Reference (for frontend team)

| Method | Endpoint | Body | Returns |
|--------|----------|------|---------|
| POST | /chat | `{message: string, history?: [{role, content}]}` | `{answer, relevant_items, pdf_url, match_method, model}` |
| POST | /chat/stream | `{message: string, history?: [{role, content}]}` | SSE: items → tokens → done |
| GET | /health | — | `{status, ollama, models, activeModel}` |
| GET | /triage | — | Array of triage questions |
| GET | /items/:ids | — | Array of full item objects (comma-separated IDs) |
| GET | /contacts | — | Key contacts object with emails and responsibilities |
| GET | /phases | — | Array of 9 research phases with actions and tasks |

### Response shape for POST /chat:
```json
{
  "answer": "AI-generated response with priorities and page references",
  "relevant_items": [
    {
      "id": 25,
      "name": "Human Research Ethics Committee (HREC)",
      "timeline": "1 week to 2 months",
      "contacts": ["HREC Secretary", "Faculty Data Steward"],
      "pdf_page": 47,
      "urls": ["https://www.tudelft.nl/en/about-tu-delft/strategy/integrity-policy/human-research-ethics"]
    }
  ],
  "pdf_url": "https://filelist.tudelft.nl/Library/Themaportalen/RDM/Beleid/TU%20Delph%20PRDW__v1.1_19.02.25.pdf",
  "match_method": "keyword",
  "model": "qwen2.5:32b"
}
```
