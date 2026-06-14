/**
 * services/resumeParser.js
 * --------------------------------------------------------
 * Turns an uploaded file (PDF, DOCX or TXT) into plain text
 * so we can send it to the AI for analysis.
 *
 * Why this step matters:
 * LLMs (and our embedding model) work on TEXT, not on files.
 * Whatever format the user uploads, our job is always the same:
 * get clean plain text out of it first.
 */

const fs = require("fs");
const path = require("path");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

/**
 * Extract plain text from a resume file.
 * @param {string} filePath - path to the uploaded file on disk
 * @param {string} originalName - original filename (used to detect type)
 * @returns {Promise<string>} extracted text
 */
async function extractText(filePath, originalName) {
  const ext = path.extname(originalName).toLowerCase();
  const buffer = fs.readFileSync(filePath);

  if (ext === ".pdf") {
    const data = await pdfParse(buffer);
    return cleanText(data.text);
  }

  if (ext === ".docx") {
    const result = await mammoth.extractRawText({ buffer });
    return cleanText(result.value);
  }

  if (ext === ".txt") {
    return cleanText(buffer.toString("utf-8"));
  }

  throw new Error(
    `Unsupported file type "${ext}". Please upload a PDF, DOCX or TXT file.`
  );
}

/**
 * Collapse extra whitespace/newlines so the text is cleaner
 * before we send it to the AI (saves tokens, improves results).
 */
function cleanText(text) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

module.exports = { extractText, cleanText };
