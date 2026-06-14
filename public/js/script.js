/**
 * public/js/script.js
 * --------------------------------------------------------
 * Frontend logic. This file is the "Frontend" box in the pipeline
 * diagram: it collects the resume (file or pasted text), calls
 * POST /api/analyze on our Express backend, and renders the JSON
 * response into the page.
 *
 * No frameworks - just the DOM APIs, so every line maps directly
 * to a concept you can reuse in any project.
 */

(() => {
  /* ------------------------------------------------------------ */
  /* Element references                                             */
  /* ------------------------------------------------------------ */
  const modeBadge = document.getElementById("modeBadge");

  const tabs = document.querySelectorAll(".tab");
  const panels = document.querySelectorAll(".tab-panel");

  const dropzone = document.getElementById("dropzone");
  const fileInput = document.getElementById("fileInput");
  const fileNameEl = document.getElementById("fileName");
  const pasteInput = document.getElementById("pasteInput");

  const analyzeBtn = document.getElementById("analyzeBtn");
  const uploadError = document.getElementById("uploadError");

  const loadingOverlay = document.getElementById("loadingOverlay");
  const loadingText = document.getElementById("loadingText");

  const resultsSection = document.getElementById("results");
  const resetBtn = document.getElementById("resetBtn");

  const orbScoreEl = document.getElementById("orbScore");

  /* ------------------------------------------------------------ */
  /* 1. Engine status badge (demo vs live)                          */
  /* ------------------------------------------------------------ */
  async function loadStatus() {
    try {
      const res = await fetch("/api/status");
      const data = await res.json();

      modeBadge.classList.remove("is-live", "is-demo");
      if (data.mode === "live") {
        modeBadge.classList.add("is-live");
        modeBadge.innerHTML = `<span class="dot"></span> Live &middot; ${escapeHtml(data.model)}`;
      } else {
        modeBadge.classList.add("is-demo");
        modeBadge.innerHTML = `<span class="dot"></span> Demo mode (no API key)`;
      }
    } catch {
      modeBadge.innerHTML = `<span class="dot"></span> Offline`;
    }
  }
  loadStatus();

  /* ------------------------------------------------------------ */
  /* 2. Tabs: "Upload file" vs "Paste text"                         */
  /* ------------------------------------------------------------ */
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => {
        t.classList.remove("is-active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("is-active");
      tab.setAttribute("aria-selected", "true");

      const target = tab.dataset.tab;
      panels.forEach((p) => p.classList.toggle("is-active", p.dataset.panel === target));

      hideError();
    });
  });

  /* ------------------------------------------------------------ */
  /* 3. File picking: click, keyboard, and drag & drop              */
  /* ------------------------------------------------------------ */
  dropzone.addEventListener("click", () => fileInput.click());

  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener("change", () => {
    if (fileInput.files[0]) showFileName(fileInput.files[0]);
  });

  ["dragenter", "dragover"].forEach((evt) =>
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    })
  );

  ["dragleave", "drop"].forEach((evt) =>
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
    })
  );

  dropzone.addEventListener("drop", (e) => {
    const file = e.dataTransfer.files[0];
    if (!file) return;

    // Reflect the dropped file into the real <input type="file">
    const dt = new DataTransfer();
    dt.items.add(file);
    fileInput.files = dt.files;

    showFileName(file);
  });

  function showFileName(file) {
    fileNameEl.textContent = `📄 ${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
    fileNameEl.hidden = false;
    hideError();
  }

  /* ------------------------------------------------------------ */
  /* 4. Analyze button -> POST /api/analyze                         */
  /* ------------------------------------------------------------ */
  analyzeBtn.addEventListener("click", async () => {
    hideError();

    const activeTab = document.querySelector(".tab.is-active").dataset.tab;
    let body;
    let headers = {};

    if (activeTab === "file") {
      const file = fileInput.files[0];
      if (!file) return showError("Choose a PDF, DOCX or TXT file first.");
      if (file.size > 2 * 1024 * 1024) return showError("That file is over 2MB. Please use a smaller file.");

      body = new FormData();
      body.append("resume", file);
    } else {
      const text = pasteInput.value.trim();
      if (text.length < 30) return showError("Paste at least a few lines of your resume text.");

      body = JSON.stringify({ resumeText: text });
      headers["Content-Type"] = "application/json";
    }

    setLoading(true);

    // Don't let the UI spin forever if the backend (or OpenAI) hangs.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000); // 45s

    try {
      const res = await fetch("/api/analyze", { method: "POST", headers, body, signal: controller.signal });
      const data = await res.json();

      if (!res.ok) {
        showError(data.error || "Something went wrong. Please try again.");
        return;
      }

      renderResults(data);
    } catch (err) {
      if (err.name === "AbortError") {
        showError("This took too long (45s) and was cancelled. Check the server terminal for errors — likely an OpenAI API/network issue. The app still works in demo mode without a key.");
      } else {
        showError("Couldn't reach the server. Is it running?");
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  });

  /* ------------------------------------------------------------ */
  /* 5. Loading overlay with cycling status messages                */
  /* ------------------------------------------------------------ */
  const LOADING_MESSAGES = [
    "Reading your resume…",
    "Running heuristic checks…",
    "Asking the AI for a score…",
    "Matching job roles with embeddings…",
    "Putting it all together…"
  ];

  let loadingInterval = null;

  function setLoading(isLoading) {
    analyzeBtn.disabled = isLoading;
    loadingOverlay.hidden = !isLoading;

    if (isLoading) {
      let i = 0;
      loadingText.textContent = LOADING_MESSAGES[0];
      loadingInterval = setInterval(() => {
        i = (i + 1) % LOADING_MESSAGES.length;
        loadingText.textContent = LOADING_MESSAGES[i];
      }, 1300);
    } else if (loadingInterval) {
      clearInterval(loadingInterval);
      loadingInterval = null;
    }
  }

  /* ------------------------------------------------------------ */
  /* 6. Error helper                                                 */
  /* ------------------------------------------------------------ */
  function showError(msg) {
    uploadError.textContent = msg;
    uploadError.hidden = false;
  }

  function hideError() {
    uploadError.hidden = true;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  /* ------------------------------------------------------------ */
  /* 7. Render the analysis results                                 */
  /* ------------------------------------------------------------ */
  const GAUGE_CIRCUMFERENCE = 2 * Math.PI * 60; // matches r=60 in the SVG

  function renderResults(data) {
    resultsSection.hidden = false;

    // --- Score gauge ---
    const score = clamp(Math.round(data.atsScore ?? 0), 0, 100);
    const gaugeFill = document.getElementById("gaugeFill");
    const scoreValue = document.getElementById("scoreValue");

    gaugeFill.style.strokeDasharray = `${GAUGE_CIRCUMFERENCE}`;
    gaugeFill.style.strokeDashoffset = `${GAUGE_CIRCUMFERENCE}`; // reset before animating
    gaugeFill.style.stroke = scoreColor(score);

    scoreValue.textContent = "0";

    // Trigger the CSS transition + count-up on the next frame
    requestAnimationFrame(() => {
      gaugeFill.style.strokeDashoffset = `${GAUGE_CIRCUMFERENCE * (1 - score / 100)}`;
      animateCount(scoreValue, score, 1100);
    });

    // --- Mode + summary ---
    const modeLabel = document.getElementById("modeLabel");
    const modeText =
      data.mode === "live"
        ? "Scan complete · analyzed by the OpenAI API"
        : data.mode === "demo-fallback"
        ? "Scan complete · OpenAI call failed, used local fallback"
        : "Scan complete · demo mode (heuristics only)";
    modeLabel.textContent = modeText;

    document.getElementById("summaryText").textContent = data.summary || "Analysis complete.";

    const rolePill = document.getElementById("rolePill");
    const roleName = document.getElementById("roleName");
    if (data.suggestedRole) {
      roleName.textContent = data.suggestedRole;
      rolePill.hidden = false;
    } else {
      rolePill.hidden = true;
    }

    // --- Checklist ---
    const checklist = document.getElementById("checklist");
    const checksTally = document.getElementById("checksTally");
    checklist.innerHTML = "";
    checksTally.textContent = `${data.checksPassed ?? 0}/${data.checksTotal ?? (data.checks || []).length} passed`;

    (data.checks || []).forEach((check, i) => {
      const li = document.createElement("li");
      li.style.animationDelay = `${i * 0.04}s`;
      li.innerHTML = `
        <span class="check-icon ${check.passed ? "pass" : "fail"}">${check.passed ? "✓" : "!"}</span>
        <span class="check-copy">
          <strong>${escapeHtml(check.label)}</strong>
          <span>${escapeHtml(check.detail || "")}</span>
        </span>
      `;
      checklist.appendChild(li);
    });

    // --- Skills ---
    const skillTags = document.getElementById("skillTags");
    skillTags.innerHTML = "";
    (data.skills || []).forEach((skill, i) => {
      const span = document.createElement("span");
      span.className = "skill-tag";
      span.textContent = skill;
      span.style.animationDelay = `${i * 0.05}s`;
      skillTags.appendChild(span);
    });

    // --- Job role matches ---
    const roleMatches = document.getElementById("roleMatches");
    roleMatches.innerHTML = "";
    (data.jobMatches || []).forEach((match, i) => {
      const pct = Math.round(clamp(match.score, 0, 1) * 100);
      const wrap = document.createElement("div");
      wrap.className = "role-match";
      wrap.style.animationDelay = `${i * 0.08}s`;
      wrap.innerHTML = `
        <div class="role-match__top">
          <span>${escapeHtml(match.title)}</span>
          <span class="role-match__score">${pct}%</span>
        </div>
        <div class="role-match__bar"><span class="role-match__fill"></span></div>
      `;
      roleMatches.appendChild(wrap);

      // Animate the bar fill after it's in the DOM
      requestAnimationFrame(() => {
        wrap.querySelector(".role-match__fill").style.width = `${pct}%`;
      });
    });

    // --- Top fixes ---
    const fixesList = document.getElementById("fixesList");
    fixesList.innerHTML = "";
    (data.improvements || []).forEach((fix, i) => {
      const li = document.createElement("li");
      li.style.animationDelay = `${i * 0.06}s`;
      li.textContent = fix;
      fixesList.appendChild(li);
    });

    // Scroll the results into view
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function scoreColor(score) {
    if (score >= 80) return "var(--accent-2)";
    if (score >= 50) return "var(--accent)";
    return "var(--warn)";
  }

  function clamp(n, min, max) {
    return Math.min(Math.max(n, min), max);
  }

  function animateCount(el, target, duration) {
    const start = performance.now();
    function tick(now) {
      const progress = clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      el.textContent = Math.round(target * eased);
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------ */
  /* 8. Reset                                                        */
  /* ------------------------------------------------------------ */
  resetBtn.addEventListener("click", () => {
    resultsSection.hidden = true;
    fileInput.value = "";
    pasteInput.value = "";
    fileNameEl.hidden = true;
    hideError();
    document.getElementById("hero").scrollIntoView({ behavior: "smooth" });
  });

  /* ------------------------------------------------------------ */
  /* 9. Decorative hero score-orb count-up                          */
  /* ------------------------------------------------------------ */
  animateCount(orbScoreEl, 92, 1800);
})();
