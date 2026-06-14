/**
 * services/jobMatcher.js
 * --------------------------------------------------------
 * This is the "Embeddings + RAG" part of the project.
 *
 * THE IDEA:
 *  - An "embedding" is a list of numbers (a vector) that represents
 *    the MEANING of a piece of text. Similar meanings -> similar vectors.
 *  - We turn each job role description (data/jobRoles.js) into a vector
 *    ONCE, and cache it in memory ("our tiny vector database").
 *  - We turn the candidate's resume text into a vector too.
 *  - We compare the resume vector to every job-role vector using
 *    COSINE SIMILARITY (a number from -1 to 1, where 1 = identical
 *    meaning). The closest matches are returned.
 *
 * This is exactly the "retrieval" step of RAG. In a real product you'd
 * store thousands/millions of vectors in Pinecone/Chroma/FAISS instead
 * of a JS array - but the MATH and the FLOW are identical. Once this
 * makes sense, swapping the storage layer is just an implementation detail.
 *
 * DEMO MODE:
 * Without an OPENAI_API_KEY, we can't call the embeddings API, so we
 * fall back to simple keyword-overlap scoring against each role's
 * `keywords` list. The shape of the result (title + score) is the same,
 * so the frontend doesn't need to know which mode produced it.
 */

const OpenAI = require("openai");
const jobRoles = require("../data/jobRoles");
const { isDemoMode } = require("./aiAnalyzer");

const EMBEDDING_MODEL = process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small";

let _client = null;
function getClient() {
  if (!_client) {
    _client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: Number(process.env.OPENAI_TIMEOUT_MS || 20000),
      maxRetries: 1
    });
  }
  return _client;
}

// In-memory "vector database": { title -> embedding vector }
let _roleEmbeddingsCache = null;

/**
 * Get an embedding vector for a piece of text from the OpenAI API.
 */
async function embed(text) {
  const client = getClient();
  const res = await client.embeddings.create({
    model: EMBEDDING_MODEL,
    input: text
  });
  return res.data[0].embedding;
}

/**
 * Cosine similarity between two equal-length vectors.
 * Returns a number between -1 and 1 (1 = pointing the same direction = very similar).
 */
function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Build (and cache) embeddings for every job role description.
 * This only runs once - subsequent calls reuse the cached vectors,
 * exactly like a vector DB you'd only need to populate once.
 */
async function getRoleEmbeddings() {
  if (_roleEmbeddingsCache) return _roleEmbeddingsCache;

  _roleEmbeddingsCache = await Promise.all(
    jobRoles.map(async (role) => ({
      title: role.title,
      vector: await embed(`${role.title}: ${role.description}`)
    }))
  );

  return _roleEmbeddingsCache;
}

/**
 * DEMO MODE fallback: score each role by how many of its keywords
 * appear in the resume text. No AI, no embeddings - just string matching.
 */
function keywordOverlapMatch(text) {
  const lower = text.toLowerCase();

  const scored = jobRoles.map((role) => {
    const hits = role.keywords.filter((kw) => lower.includes(kw.toLowerCase()));
    return {
      title: role.title,
      score: hits.length / role.keywords.length,
      matchedKeywords: hits
    };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, 3);
}

/**
 * Find the top matching job roles for a resume.
 * @param {string} resumeText
 * @returns {Promise<Array<{title: string, score: number}>>}
 */
async function matchJobRoles(resumeText) {
  if (isDemoMode()) {
    return keywordOverlapMatch(resumeText).map((r) => ({
      title: r.title,
      score: Math.round(r.score * 100) / 100
    }));
  }

  try {
    const [resumeVector, roleVectors] = await Promise.all([
      embed(resumeText.slice(0, 8000)),
      getRoleEmbeddings()
    ]);

    const scored = roleVectors.map((role) => ({
      title: role.title,
      score: Math.round(cosineSimilarity(resumeVector, role.vector) * 100) / 100
    }));

    return scored.sort((a, b) => b.score - a.score).slice(0, 3);
  } catch (err) {
    console.error("Embedding match failed, falling back to keyword match:", err.message);
    return keywordOverlapMatch(resumeText).map((r) => ({
      title: r.title,
      score: Math.round(r.score * 100) / 100
    }));
  }
}

module.exports = { matchJobRoles, cosineSimilarity, embed };
