function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function loadQuestions() {
  const url = new URL("questions.json", document.baseURI).href;
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText} for ${url}`);
    }
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error(
        `questions.json is not valid JSON. Remove trailing commas/comments.\n` +
          `URL: ${url}\nFirst 200 chars: ${text.slice(0, 200)}`,
      );
    }
    return data;
  } catch (err) {
    if (location.protocol === "file:") {
      throw new Error(
        `Blocked on file://. Run a local server (e.g., python -m http.server) then open http://localhost:8000\n` +
          `Original error: ${err.message}`,
      );
    }
    throw err;
  }
}

const setupEl = document.getElementById("setup");
const quizEl = document.getElementById("quiz");
const resultEl = document.getElementById("result");

const groupSelect = document.getElementById("groupSelect");
const questionCountInput = document.getElementById("questionCount");
const startBtn = document.getElementById("startBtn");
const setupError = document.getElementById("setupError");

const badge = document.getElementById("badge");
const progressBar = document.getElementById("progressBar");
const progressLabel = document.getElementById("progressLabel");
const questionMeta = document.getElementById("questionMeta");
const questionText = document.getElementById("questionText");
const optionsEl = document.getElementById("options");
const nextBtn = document.getElementById("nextBtn");
const submitBtn = document.getElementById("submitBtn");
const feedbackEl = document.getElementById("feedback");

const scoreLine = document.getElementById("scoreLine");
const reviewList = document.getElementById("reviewList");
const restartBtn = document.getElementById("restartBtn");
const homeBtn = document.getElementById("homeBtn");

let allQuestions = null;
let currentGroup = "1-3";
let quizQuestions = [];
let idx = 0;
let selectedOption = null;
let score = 0;
let history = [];

function groupLabel(g) {
  if (g === "1-3") return "Grades 1–3 • Simple";
  if (g === "4-7") return "Grades 4–7 • General Knowledge";
  return "Grades 8–10 • Logic + GK";
}

function typeLabel(t) {
  if (t === "simple") return "Simple";
  if (t === "gk") return "GK";
  if (t === "logic") return "Logic";
  return "—";
}

function setScreen(view) {
  setupEl.hidden = view !== "setup";
  quizEl.hidden = view !== "quiz";
  resultEl.hidden = view !== "result";
}

function renderProgress() {
  const total = quizQuestions.length;
  progressBar.style.width = `${(idx / total) * 100}%`;
  progressLabel.textContent = `${idx} / ${total}`;
  badge.textContent = groupLabel(currentGroup);
}

function renderQuestion() {
  const q = quizQuestions[idx];
  questionText.textContent = q.q;
  questionMeta.textContent = `${typeLabel(q.type)} • ${
    q.difficulty || ""
  }`.trim();

  optionsEl.innerHTML = "";
  feedbackEl.hidden = true;
  feedbackEl.className = "feedback";

  q.options.forEach((optText, i) => {
    const btn = document.createElement("button");
    btn.className = "option";
    btn.textContent = optText;
    btn.onclick = () => selectOption(i, btn);
    optionsEl.appendChild(btn);
  });

  selectedOption = null;
  nextBtn.disabled = true;

  const last = idx === quizQuestions.length - 1;
  nextBtn.hidden = last;
  submitBtn.hidden = !last;
}

function selectOption(i, btn) {
  const children = Array.from(optionsEl.children);
  children.forEach((el) => el.classList.remove("selected"));
  btn.classList.add("selected");
  selectedOption = i;
  nextBtn.disabled = false;

  const q = quizQuestions[idx];
  const correct = i === q.answerIndex;
  feedbackEl.hidden = false;
  feedbackEl.textContent = correct
    ? "Correct!"
    : `Not quite. Correct answer: ${q.options[q.answerIndex]}`;
  feedbackEl.className = `feedback ${correct ? "ok" : "no"}`;
}

function advance() {
  if (selectedOption === null) return;
  recordCurrentAnswer();
  idx++;
  renderProgress();
  renderQuestion();
}

function finish() {
  if (selectedOption === null) return;
  recordCurrentAnswer();
  showResults();
}

function recordCurrentAnswer() {
  const q = quizQuestions[idx];
  const correct = selectedOption === q.answerIndex;
  if (correct) score++;

  const children = Array.from(optionsEl.children);
  children.forEach((el, i) => {
    el.classList.remove("selected");
    if (i === q.answerIndex) el.classList.add("correct");
    if (i === selectedOption && i !== q.answerIndex) el.classList.add("wrong");
  });

  history.push({
    q: q.q,
    type: q.type,
    options: q.options,
    correctIndex: q.answerIndex,
    chosenIndex: selectedOption,
  });
}

function showResults() {
  setScreen("result");
  const total = quizQuestions.length;
  scoreLine.textContent = `You scored ${score} out of ${total} (${Math.round(
    (score / total) * 100,
  )}%).`;

  reviewList.innerHTML = "";
  history.forEach((h, i) => {
    const div = document.createElement("div");
    div.className = "review-item";
    const head = document.createElement("h4");
    head.textContent = `${i + 1}. ${h.q}`;
    const pills = document.createElement("div");
    const pill1 = document.createElement("span");
    pill1.className = "pill";
    pill1.textContent = typeLabel(h.type);
    const pill2 = document.createElement("span");
    pill2.className = "pill";
    pill2.textContent = h.chosenIndex === h.correctIndex ? "Correct" : "Wrong";
    pills.appendChild(pill1);
    pills.appendChild(pill2);

    const opts = document.createElement("ol");
    opts.style.marginTop = "6px";
    h.options.forEach((t, j) => {
      const li = document.createElement("li");
      li.textContent = t;
      if (j === h.correctIndex) li.style.border = "1px solid #16a34a";
      if (j === h.chosenIndex && j !== h.correctIndex)
        li.style.border = "1px solid #ef4444";
      li.style.borderRadius = "8px";
      li.style.padding = "4px 6px";
      li.style.margin = "4px 0";
      opts.appendChild(li);
    });

    div.appendChild(head);
    div.appendChild(pills);
    div.appendChild(opts);
    reviewList.appendChild(div);
  });
}
function validateQuestionsSchema(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(
      "Invalid questions.json: root must be an object with keys '1-3', '4-7', '8-10'.",
    );
  }
  const groups = ["1-3", "4-7", "8-10"];
  for (const g of groups) {
    if (!(g in data)) {
      console.warn(`questions.json missing group '${g}'. Initializing as [].`);
      data[g] = [];
    }
    if (!Array.isArray(data[g])) {
      throw new Error(`Invalid questions.json: '${g}' must be an array.`);
    }
  }
  return data;
}

async function startQuiz() {
  if (!allQuestions) {
    try {
      const raw = await loadQuestions();
      allQuestions = validateQuestionsSchema(raw);
    } catch (fetchError) {
      console.error("Failed to load questions:", fetchError);
      throw new Error(
        "Unable to load quiz questions. Please ensure questions.json exists, is valid JSON, and is served from the same origin.",
      );
    }
  }
  setupError.hidden = true;
  currentGroup = groupSelect.value;
  const count = Math.max(
    3,
    Math.min(20, Number(questionCountInput.value) || 10),
  );

  try {
    const pool = allQuestions?.[currentGroup] ?? [];
    if (pool.length === 0) {
      throw new Error(`No questions found for group ${currentGroup}.`);
    }

    quizQuestions = shuffle(pool).slice(0, Math.min(count, pool.length));
    idx = 0;
    score = 0;
    history = [];

    setScreen("quiz");
    renderProgress();
    renderQuestion();
  } catch (err) {
    setupError.textContent = err.message || "Unable to start quiz.";
    setupError.hidden = false;
  }
}

startBtn.addEventListener("click", startQuiz);
nextBtn.addEventListener("click", advance);
submitBtn.addEventListener("click", finish);

restartBtn.addEventListener("click", () => {
  setScreen("setup");
  startQuiz();
});
homeBtn.addEventListener("click", () => {
  setScreen("setup");
});

setScreen("setup");
