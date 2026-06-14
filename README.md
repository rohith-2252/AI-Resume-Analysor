# AI Resume Analyzer (Learn-by-Building)

A small but **real** full-stack AI project: upload a resume, get an ATS
(Applicant Tracking System) score, detected skills, best-fit job roles, and
prioritized fixes — powered by Node.js, Express, the OpenAI API, and a
mini "RAG" (Retrieval-Augmented Generation) job-matching engine.

It runs **with or without** an OpenAI API key:

- **No key** → "Demo mode": heuristic checks + keyword matching. $0 cost, great for learning the flow.
- **With a key** → "Live mode": real AI scoring/skill-extraction + real embeddings-based job matching.

---

## 1. Project structure

```
ai-resume-analyzer/
├── server.js                # Express app entry point
├── package.json
├── .env.example              # copy to .env and add your OpenAI key (optional)
├── routes/
│   └── analyze.js            # /api/status and /api/analyze endpoints
├── services/
│   ├── resumeParser.js       # PDF/DOCX/TXT -> plain text
│   ├── aiAnalyzer.js         # heuristic checks + OpenAI chat completion
│   └── jobMatcher.js         # embeddings + cosine similarity (RAG-lite)
├── data/
│   └── jobRoles.js           # "knowledge base" of job roles for matching
├── public/                    # the frontend (plain HTML/CSS/JS)
│   ├── index.html
│   ├── css/style.css
│   └── js/script.js
└── uploads/                   # temp storage for uploaded files (auto-cleaned)
```

---

## 2. Setup

You need **Node.js 18+** installed.

```bash
cd ai-resume-analyzer
npm install
cp .env.example .env      # optional - see step 3
npm start
```

Then open **http://localhost:3000**.

If you skip the `.env` step entirely, the app still works fully in **demo mode**.

---

## 3. (Optional) Add your OpenAI API key for "live mode"

1. Create an account at <https://platform.openai.com>
2. Go to **API keys** → create a new secret key
3. Open `.env` and set:

   ```
   OPENAI_API_KEY=sk-...your key...
   ```

4. Restart the server (`npm start`). The badge in the top-right of the page
   will switch from **"Demo mode"** to **"Live · gpt-4o-mini"**.

> 💰 Cost note: each resume scan makes ~2 small API calls (one chat
> completion, one embeddings call for job matching, plus a few one-time
> embedding calls to index the sample job roles). With `gpt-4o-mini` and
> `text-embedding-3-small`, this costs a small fraction of a cent per scan —
> but it's still real usage, so keep an eye on your OpenAI usage dashboard.

---

## 4. How the project works (the concepts you're learning)

### 4.1 The big picture

```
Browser (public/js/script.js)
   │  fetch("/api/analyze", { file or text })
   ▼
Express server (server.js, routes/analyze.js)
   │  1. Extract text from PDF/DOCX/TXT  → services/resumeParser.js
   │  2. Run fast heuristic checks        → services/aiAnalyzer.js
   │  3. Call OpenAI chat completion      → services/aiAnalyzer.js
   │  4. Call OpenAI embeddings + cosine  → services/jobMatcher.js
   ▼
JSON response { atsScore, skills, checks, jobMatches, improvements, ... }
   │
   ▼
Browser renders the results (score gauge, tags, bars, fixes list)
```

This **is** the shape of most "AI SaaS" products: a thin frontend, a backend
that does real work and talks to an LLM, and a JSON contract between them.

### 4.2 Calling the OpenAI API (services/aiAnalyzer.js)

The core call looks like this:

```js
const response = await client.chat.completions.create({
  model: "gpt-4o-mini",
  response_format: { type: "json_object" }, // ask for JSON back
  messages: [
    { role: "system", content: SYSTEM_PROMPT }, // the instructions
    { role: "user", content: resumeText }       // the data
  ]
});
```

Key ideas:
- The **system prompt** defines the exact JSON shape you want back. This is
  how you turn a free-text model into a "function" your code can rely on.
- `response_format: { type: "json_object" }` makes the model return valid
  JSON, which you can `JSON.parse()` directly.
- You always send the **full context** (the resume text) — the API has no
  memory between calls.

### 4.3 Embeddings + RAG (services/jobMatcher.js)

This is the part that "trains" the matching on your data **without training
a model**:

1. Every job role description in `data/jobRoles.js` is turned into a vector
   (a list of ~1500 numbers) using `text-embedding-3-small`. Similar
   meanings → similar vectors.
2. The resume text is embedded the same way.
3. `cosineSimilarity(resumeVector, roleVector)` measures how "close" the two
   vectors are (1 = identical meaning, 0 = unrelated).
4. The top 3 closest roles are returned.

This is **retrieval** — step 1 of RAG. In a bigger project, step 1 would
populate a vector database (Pinecone, Chroma, FAISS) instead of an in-memory
array, and you'd retrieve relevant chunks of *your own documents* to feed
back into the prompt (the "augmented generation" part). The math and flow
are identical — only the storage changes.

### 4.4 Why heuristics AND AI? (services/aiAnalyzer.js)

Real products mix both:
- **Heuristics** (regex/string checks) are instant, free, and 100% reliable
  for things like "is there an email address?".
- **AI** is needed for anything requiring understanding, like "is this a
  strong professional summary?" or "what skills does this person have?".

Knowing *which* problems need an LLM (and which don't) is a core AI-engineer
skill — don't reach for an API call when a regex will do.

### 4.5 Demo mode fallback

Every AI call in this project has a non-AI fallback (`demoAnalysis()` and
`keywordOverlapMatch()`). This pattern — **graceful degradation** — matters
for real products: if the OpenAI API is down, slow, or you're out of quota,
your app should still respond with *something* useful instead of crashing.

---

## 5. Things to try next (in order of difficulty)

1. **Add more heuristic checks** — e.g. detect all-caps section headers,
   check for a LinkedIn URL, flag resumes over 2 pages. Add them to
   `runHeuristicChecks()` in `services/aiAnalyzer.js`. Try getting to the
   full "16 checks".
2. **Tune the prompt** — edit `SYSTEM_PROMPT` in `services/aiAnalyzer.js` to
   ask for different fields (e.g. `"yearsOfExperience"`, `"seniorityLevel"`)
   and render them in the UI.
3. **Swap the model** — set `OPENAI_MODEL=gpt-4o` in `.env` and compare the
   quality/cost of responses.
4. **Real vector database** — replace the in-memory array in
   `getRoleEmbeddings()` with calls to Pinecone or ChromaDB. The rest of the
   app doesn't need to change.
5. **Job-description matching** — let the user paste a *target job
   description* too, embed it, and compute similarity between the resume and
   that specific job (not just the generic role list).
6. **Streaming responses** — use OpenAI's streaming API so the score appears
   progressively instead of all at once.
7. **Persistence** — save each scan's results to a database (SQLite/Postgres)
   so users can see their history and track score improvements over time.

---

## 6. Troubleshooting

- **"Cannot find module 'openai'"** → run `npm install` again.
- **Port already in use** → change `PORT` in `.env`.
- **OpenAI errors / 401** → check your `OPENAI_API_KEY` in `.env` and that
  your OpenAI account has billing enabled.
- **Large PDFs fail** → the upload limit is 2MB (matches the UI hint); raise
  the `limits.fileSize` value in `routes/analyze.js` if needed.
