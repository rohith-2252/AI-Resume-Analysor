/**
 * services/aiAnalyzer.js
 * --------------------------------------------------------
 * This is the heart of the "AI" part of the project.
 *
 * It does TWO kinds of checks, on purpose - this is a real-world
 * pattern, not just a learning shortcut:
 *
 *  1. HEURISTIC checks (fast, free, deterministic):
 *     simple regex/string checks like "does it have an email?",
 *     "does it use bullet points?". No AI needed.
 *
 *  2. AI checks (semantic, needs an LLM):
 *     things like "how strong is this resume overall?" or
 *     "what skills does this person have?" - these need
 *     actual language understanding, so we send the resume
 *     text to the OpenAI API and ask for a JSON response.
 *
 * DEMO MODE:
 * If there's no OPENAI_API_KEY in your .env file, this file
 * falls back to `demoAnalysis()`, which uses only heuristics +
 * keyword matching. That means the whole app (UI, scoring,
 * job matching) works out of the box with $0 spent - perfect
 * for learning the flow before you add a real API key.
 */

const OpenAI = require("openai");

const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

// A small skills dictionary used both by demo mode and as a
// fallback if the AI response doesn't include skills.
const SKILL_KEYWORDS = [
  "javascript", "typescript", "python", "java", "c++", "c#", "go", "rust",
  "react", "vue", "angular", "next.js", "node.js", "express", "django", "flask",
  "html", "css", "tailwind", "sass",
  "sql", "mysql", "postgresql", "mongodb", "redis", "firebase",
  "aws", "azure", "gcp", "docker", "kubernetes", "terraform", "ci/cd",
  "git", "github", "agile", "scrum", "jira",
  "machine learning", "deep learning", "tensorflow", "pytorch", "pandas",
  "numpy", "scikit-learn", "openai", "llm", "rag", "embeddings",
  "figma", "excel", "tableau", "power bi", "rest api", "graphql",
  "leadership", "communication", "project management"
];

function isDemoMode() {
  return !process.env.OPENAI_API_KEY;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Checks whether a skill keyword appears in `lower` as a whole word/term,
 * not as a substring of a longer word (e.g. "java" should NOT match
 * inside "javascript").
 */
function skillAppears(lower, keyword) {
  const escaped = escapeRegex(keyword.toLowerCase());
  const re = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i");
  return re.test(lower);
}

let _client = null;
function getClient() {
  if (!_client) {
    _client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      // Without this, a network/proxy issue can make a request hang
      // indefinitely with no error. Fail fast instead.
      timeout: Number(process.env.OPENAI_TIMEOUT_MS || 20000),
      maxRetries: 1
    });
  }
  return _client;
}

/* ------------------------------------------------------------------ */
/* 1. HEURISTIC CHECKS - plain JavaScript, no AI                        */
/* ------------------------------------------------------------------ */

function runHeuristicChecks(text) {
  const lower = text.toLowerCase();
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text);
  const hasPhone = /(\+?\d[\d\s().-]{7,}\d)/.test(text);
  const hasBullets = /(^|\n)\s*[•\-\*\u2022]/m.test(text);
  const hasNumbers = /\d+%|\$\d|\b\d{2,}\b/.test(text);

  const personalPronouns = (lower.match(/\b(i|me|my|myself)\b/g) || []).length;

  const sectionHints = {
    experience: /experience|employment|work history/i,
    education: /education|academic/i,
    skills: /skills|technical proficienc/i,
    summary: /summary|objective|profile/i
  };
  const foundSections = Object.entries(sectionHints)
    .filter(([, re]) => re.test(text))
    .map(([key]) => key);

  const checks = [
    {
      id: "contact_email",
      label: "Has an email address",
      passed: hasEmail,
      type: "heuristic",
      detail: hasEmail
        ? "Found an email address - recruiters and ATS can find a way to contact you."
        : "No email address detected. Add one near the top of your resume."
    },
    {
      id: "contact_phone",
      label: "Has a phone number",
      passed: hasPhone,
      type: "heuristic",
      detail: hasPhone
        ? "A phone number was found in your header."
        : "No phone number detected. Most ATS expect one in the contact block."
    },
    {
      id: "uses_bullets",
      label: "Uses bullet points for experience",
      passed: hasBullets,
      type: "heuristic",
      detail: hasBullets
        ? "Bullet points were detected - great for ATS parsing and readability."
        : "No bullet points detected. Use short bullet points to describe your experience."
    },
    {
      id: "quantified_results",
      label: "Includes measurable results",
      passed: hasNumbers,
      type: "heuristic",
      detail: hasNumbers
        ? "Numbers/percentages were found - quantified achievements stand out to recruiters."
        : "No numbers or percentages found. Add metrics, e.g. 'increased sales by 20%'."
    },
    {
      id: "avoids_pronouns",
      label: "Avoids first-person pronouns",
      passed: personalPronouns <= 2,
      type: "heuristic",
      detail:
        personalPronouns <= 2
          ? "Resume mostly avoids 'I/me/my', which is the professional standard."
          : `Found "${personalPronouns}" first-person pronouns. Resumes usually omit "I/my" and start bullets with action verbs.`
    },
    {
      id: "has_education_section",
      label: "Has an education section",
      passed: foundSections.includes("education"),
      type: "heuristic",
      detail: foundSections.includes("education")
        ? "Education section detected."
        : "No clear 'Education' section detected."
    },
    {
      id: "has_skills_section",
      label: "Has a skills section",
      passed: foundSections.includes("skills"),
      type: "heuristic",
      detail: foundSections.includes("skills")
        ? "Skills section detected - great for keyword matching."
        : "No clear 'Skills' section detected. ATS systems heavily weight this section."
    },
    {
      id: "resume_length",
      label: "Healthy resume length",
      passed: wordCount >= 150 && wordCount <= 1200,
      type: "heuristic",
      detail: `Resume is about ${wordCount} words. ${
        wordCount < 150
          ? "That's quite short - consider adding more detail to your experience."
          : wordCount > 1200
          ? "That's quite long - consider trimming to 1-2 pages."
          : "That's a healthy length for most roles."
      }`
    }
  ];

  return { checks, wordCount, foundSections };
}

/* ------------------------------------------------------------------ */
/* 2. AI CHECKS - calls the OpenAI API                                  */
/* ------------------------------------------------------------------ */

const SYSTEM_PROMPT = `You are an ATS (Applicant Tracking System) resume reviewer.
You will be given the plain text of a resume.
Respond with ONLY valid JSON (no markdown, no commentary) matching exactly this shape:

{
  "atsScore": <integer 0-100, overall ATS-friendliness and quality>,
  "summary": "<one sentence overview of the candidate>",
  "suggestedRole": "<single best-fit job title for this resume>",
  "skills": ["<skill 1>", "<skill 2>", "... up to 10 concrete skills, tools or technologies found in the resume"],
  "strengths": ["<short strength 1>", "<short strength 2>", "<short strength 3>"],
  "improvements": ["<short, actionable improvement 1>", "<...>", "<...>", "<...>"],
  "aiChecks": [
    {"id": "clear_summary", "label": "Strong professional summary", "passed": true|false, "detail": "<1 sentence>"},
    {"id": "action_verbs", "label": "Uses strong action verbs", "passed": true|false, "detail": "<1 sentence>"},
    {"id": "relevant_keywords", "label": "Includes role-relevant keywords", "passed": true|false, "detail": "<1 sentence>"},
    {"id": "consistent_formatting", "label": "Consistent tense and formatting", "passed": true|false, "detail": "<1 sentence>"}
  ]
}

Keep every string concise (under 20 words). Be specific to THIS resume, not generic.`;

async function analyzeWithAI(text) {
  const client = getClient();

  const response = await client.chat.completions.create({
    model: MODEL,
    temperature: 0.3,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      // Resumes can be long - trim to keep token usage sane for a learning project.
      { role: "user", content: text.slice(0, 12000) }
    ]
  });

  const raw = response.choices[0].message.content;
  return JSON.parse(raw);
}

/* ------------------------------------------------------------------ */
/* 3. DEMO MODE - no API key needed                                     */
/* ------------------------------------------------------------------ */

function demoAnalysis(text, heuristics) {
  const lower = text.toLowerCase();

  const skills = SKILL_KEYWORDS.filter((kw) => skillAppears(lower, kw))
    .map((kw) => kw.replace(/\b\w/g, (c) => c.toUpperCase()))
    .slice(0, 10);

  const passedCount = heuristics.checks.filter((c) => c.passed).length;
  const baseScore = Math.round((passedCount / heuristics.checks.length) * 60) + 30; // 30-90 range

  const aiChecks = [
    {
      id: "clear_summary",
      label: "Strong professional summary",
      passed: heuristics.foundSections.includes("summary"),
      detail: heuristics.foundSections.includes("summary")
        ? "A summary/objective section was found near the top."
        : "Consider adding a 2-3 line summary at the top highlighting your value."
    },
    {
      id: "action_verbs",
      label: "Uses strong action verbs",
      passed: /\b(led|built|created|managed|improved|designed|launched|developed)\b/i.test(text),
      detail: "Start bullet points with verbs like 'Led', 'Built', 'Improved' or 'Designed'."
    },
    {
      id: "relevant_keywords",
      label: "Includes role-relevant keywords",
      passed: skills.length >= 3,
      detail:
        skills.length >= 3
          ? `Found relevant keywords such as ${skills.slice(0, 3).join(", ")}.`
          : "Add more tools, technologies and skills that match your target role."
    },
    {
      id: "consistent_formatting",
      label: "Consistent formatting",
      passed: heuristics.checks.find((c) => c.id === "uses_bullets").passed,
      detail: "Keep bullet style, tense and spacing consistent throughout."
    }
  ];

  const improvements = [];
  heuristics.checks.forEach((c) => {
    if (!c.passed) improvements.push(c.detail);
  });
  aiChecks.forEach((c) => {
    if (!c.passed) improvements.push(c.detail);
  });
  while (improvements.length < 3) {
    improvements.push("Tailor your resume keywords to match the specific job description you're applying to.");
  }

  return {
    atsScore: Math.min(baseScore, 95),
    summary:
      skills.length > 0
        ? `Candidate with experience in ${skills.slice(0, 3).join(", ")}.`
        : "Candidate resume processed in demo mode - add an OpenAI API key for a deeper, AI-written summary.",
    suggestedRole: skills.length > 0 ? null : "General",
    skills,
    strengths: heuristics.checks
      .filter((c) => c.passed)
      .slice(0, 3)
      .map((c) => c.detail),
    improvements: improvements.slice(0, 5),
    aiChecks
  };
}

/* ------------------------------------------------------------------ */
/* Public API                                                           */
/* ------------------------------------------------------------------ */

async function analyzeResume(text) {
  const heuristics = runHeuristicChecks(text);

  let ai;
  let mode;
  if (isDemoMode()) {
    ai = demoAnalysis(text, heuristics);
    mode = "demo";
  } else {
    try {
      ai = await analyzeWithAI(text);
      mode = "live";
    } catch (err) {
      console.error("OpenAI call failed, falling back to demo mode:", err.message);
      ai = demoAnalysis(text, heuristics);
      mode = "demo-fallback";
    }
  }

  const allChecks = [...heuristics.checks, ...(ai.aiChecks || [])];
  const passed = allChecks.filter((c) => c.passed).length;

  return {
    mode,
    wordCount: heuristics.wordCount,
    atsScore: typeof ai.atsScore === "number" ? ai.atsScore : Math.round((passed / allChecks.length) * 100),
    summary: ai.summary || "Resume analyzed successfully.",
    suggestedRole: ai.suggestedRole || null,
    skills: ai.skills && ai.skills.length ? ai.skills : SKILL_KEYWORDS.filter((k) => skillAppears(text.toLowerCase(), k)).slice(0, 8),
    strengths: ai.strengths || [],
    improvements: ai.improvements || [],
    checks: allChecks,
    checksPassed: passed,
    checksTotal: allChecks.length
  };
}

module.exports = { analyzeResume, isDemoMode, SKILL_KEYWORDS };
