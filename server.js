/**
 * server.js
 * --------------------------------------------------------
 * Entry point. This is where everything connects:
 *
 *   1. Load environment variables (.env)            -> dotenv
 *   2. Create an Express app                          -> express
 *   3. Serve the frontend (public/)                   -> static files
 *   4. Mount the API routes (routes/analyze.js)       -> /api/...
 *   5. Start listening for requests
 *
 * Run it with:  npm install   then   npm start
 */

require("dotenv").config();

const express = require("express");
const path = require("path");
const cors = require("cors");

const analyzeRouter = require("./routes/analyze");

const app = express();
const PORT = process.env.PORT || 3000;

// --- Middleware ---------------------------------------------------------
app.use(cors());
app.use(express.json({ limit: "1mb" })); // for pasted resume text (JSON body)

// --- Static frontend ------------------------------------------------------
app.use(express.static(path.join(__dirname, "public")));

// --- API routes -------------------------------------------------------------
app.use("/api", analyzeRouter);

// Fallback: any non-API route serves the frontend (simple SPA-style routing)
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api")) return next();
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// --- Error handler (e.g. multer file-size/type errors) ----------------------
app.use((err, req, res, next) => {
  console.error(err);
  res.status(400).json({ error: err.message || "Unexpected error" });
});

app.listen(PORT, () => {
  const mode = process.env.OPENAI_API_KEY ? "LIVE (using OpenAI API)" : "DEMO (no API key set)";
  console.log(`\n🚀 AI Resume Analyzer running at http://localhost:${PORT}`);
  console.log(`   Mode: ${mode}\n`);
});
