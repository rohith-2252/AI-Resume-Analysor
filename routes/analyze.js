/**
 * routes/analyze.js
 * --------------------------------------------------------
 * This is the BACKEND half of the flow:
 *
 *    Frontend (browser) --> Backend (this file) --> OpenAI API --> Response
 *
 * Two endpoints:
 *   GET  /api/status   -> tells the frontend whether we're in demo or live mode
 *   POST /api/analyze  -> accepts a resume (file OR pasted text) and returns analysis
 */

const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const { extractText } = require("../services/resumeParser");
const { analyzeResume, isDemoMode } = require("../services/aiAnalyzer");
const { matchJobRoles } = require("../services/jobMatcher");

const router = express.Router();

// multer handles multipart/form-data file uploads.
// Files are temporarily stored in /uploads, then deleted after we read them.
const upload = multer({
  dest: path.join(__dirname, "..", "uploads"),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB, matching the UI hint
  fileFilter: (req, file, cb) => {
    const allowed = [".pdf", ".docx", ".txt"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error("Only PDF, DOCX and TXT files are supported."));
  }
});

/**
 * GET /api/status
 * Lets the frontend show a "Demo mode" badge if no API key is configured.
 */
router.get("/status", (req, res) => {
  res.json({
    mode: isDemoMode() ? "demo" : "live",
    model: process.env.OPENAI_MODEL || "gpt-4o-mini"
  });
});

/**
 * POST /api/analyze
 * Accepts EITHER:
 *   - multipart/form-data with a "resume" file field, OR
 *   - application/json with a "resumeText" string field
 *
 * Returns a JSON object with the ATS score, checks, skills,
 * strengths, improvements and suggested job roles.
 */
router.post("/analyze", upload.single("resume"), async (req, res) => {
  let tempFilePath = null;

  try {
    let text;

    if (req.file) {
      tempFilePath = req.file.path;
      text = await extractText(req.file.path, req.file.originalname);
    } else if (req.body && req.body.resumeText) {
      text = req.body.resumeText;
    } else {
      return res.status(400).json({
        error: "No resume provided. Upload a file or paste resume text."
      });
    }

    if (!text || text.trim().length < 30) {
      return res.status(400).json({
        error: "Couldn't find enough text in that resume. Try a different file or paste the text directly."
      });
    }

    // Run the two AI-powered steps in parallel for speed:
    //  1. analyzeResume -> chat completion (scoring, skills, suggestions)
    //  2. matchJobRoles -> embeddings + cosine similarity (RAG-lite)
    const [analysis, jobMatches] = await Promise.all([
      analyzeResume(text),
      matchJobRoles(text)
    ]);

    res.json({
      ...analysis,
      jobMatches
    });
  } catch (err) {
    console.error("Error in /api/analyze:", err);
    res.status(500).json({ error: err.message || "Something went wrong analyzing the resume." });
  } finally {
    // Clean up the temporary uploaded file
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      fs.unlink(tempFilePath, () => {});
    }
  }
});

module.exports = router;
