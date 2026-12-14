const $ = (id) => document.getElementById(id);
const KEY = "taiwoExam4";
let exam = JSON.parse(localStorage.getItem(KEY) || "null");
const save = () => localStorage.setItem(KEY, JSON.stringify(exam));

const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};
const range = (n) => [...Array(n).keys()];

function add(parent, tag, text = "", className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  parent.append(element);
  return element;
}

const current = () => exam.order[exam.pos];
const nextDeadline = () => Date.now() + SECONDS_EACH * 1000;

function screen(name) {
  ["start", "test", "break", "theory", "result"].forEach((id) => ($(id).hidden = id !== name));
  $("timer").hidden = name !== "test" && name !== "theory";
  $("message").textContent = "";
  window.scrollTo(0, 0);
}

function begin(part) {
  exam.part = part;
  if (part === 1) {
    exam.started = Date.now();
    exam.deadline = nextDeadline();
  } else {
    exam.theoryStarted = Date.now();
  }
  save();
  resume();
}

function resume() {
  if (exam.part === 1) showQuestion();
  else if (exam.part === "break") showBreak();
  else if (exam.part === 2) showTheory();
  else showResult();
  tick();
}

// Starts a new exam with the chosen part, or continues the saved one
function openExam(part) {
  if (exam) return resume();
  exam = {
    order: shuffle(range(OBJECTIVE.length)),
    mix: OBJECTIVE.map(() => shuffle(range(4))),
    theoryOrder: shuffle(range(WRITTEN.length)),
    pos: 0,
    answers: {},
    theory: {},
    leaves: 0,
    finished: {},
  };
  begin(part);
}

function showBreak() {
  const next = exam.finished[1] ? 2 : 1;
  $("breakTitle").textContent = `Part ${3 - next} is complete`;
  $("continueBtn").textContent = `Start Part ${next}`;
  $("continueBtn").onclick = () => begin(next);
  screen("break");
}

function endPart(part) {
  exam.finished[part] = true;
  if (exam.finished[1] && exam.finished[2]) return finish();
  exam.part = "break";
  save();
  showBreak();
}

/* ---------- Part 1 ---------- */
function showQuestion() {
  if ($("test").hidden) screen("test");
  const id = current();
  const [question, code, options] = OBJECTIVE[id];
  $("count").textContent = `Part 1: Question ${exam.pos + 1} of ${exam.order.length}`;
  $("question").textContent = question;
  $("snippet").textContent = code;
  $("snippet").hidden = !code;
  $("nextBtn").textContent = exam.pos === exam.order.length - 1 ? "Finish Part 1" : "Next";
  $("options").replaceChildren();
  exam.mix[id].forEach((choice) => {
    const picked = exam.answers[id] === choice ? " picked" : "";
    add($("options"), "button", options[choice], "option" + picked).onclick = () => {
      exam.answers[id] = choice;
      save();
      showQuestion();
    };
  });
}

function next() {
  if (exam.pos === exam.order.length - 1) return endPart(1);
  exam.pos++;
  exam.deadline = nextDeadline();
  save();
  $("message").textContent = "";
  showQuestion();
}

/* ---------- Part 2 ---------- */
function showTheory() {
  screen("theory");
  $("written").replaceChildren();
  exam.theoryOrder.forEach((i, n) => {
    const question = WRITTEN[i];
    add($("written"), "h3", `Question ${n + 1}: ${question.title} (${question.marks} marks)`);
    question.parts.forEach(([id, label, lines]) => {
      add($("written"), "p", label, "ask");
      const box = add($("written"), "textarea");
      box.rows = lines;
      box.spellcheck = false;
      box.setAttribute("aria-label", label);
      box.value = exam.theory[id] || "";
      box.oninput = () => {
        exam.theory[id] = box.value;
        save();
      };
      box.onkeydown = (e) => {
        if (e.key !== "Tab") return;
        e.preventDefault();
        box.setRangeText("    ", box.selectionStart, box.selectionEnd, "end");
        box.oninput();
      };
    });
  });
}

/* ---------- Timers ---------- */
const format = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function tick() {
  if (!exam || !$("start").hidden) return;
  if (exam.part === 1) {
    const left = exam.started + OBJECTIVE_MINUTES * 60000 - Date.now();
    if (left <= 0) return endPart(1);
    if (Date.now() >= exam.deadline) return next();
    $("timer").textContent = `Part 1: ${format(left)}`;
    $("clock").textContent = `This question: ${format(exam.deadline - Date.now())}`;
    $("clock").classList.toggle("low", exam.deadline - Date.now() < 20000);
  } else if (exam.part === 2) {
    const left = exam.theoryStarted + THEORY_MINUTES * 60000 - Date.now();
    if (left <= 0) return endPart(2);
    $("timer").textContent = `Part 2: ${format(left)}`;
  }
}

// The tutor's code for a practical mark. The list of codes is in marking_guide.txt
function codeFor(mark) {
  let hash = 2166136261;
  for (const letter of `${mark}-tutor-daniel-${mark}`) {
    hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  }
  return String((hash >>> 0) % 1000000).padStart(6, "0");
}

/* ---------- Result ---------- */
async function markPractical(box) {
  add(box, "h2", "Marking your code...");
  add(box, "p", "Keep this page open. You need internet. This can take a minute.");
  try {
    exam.marks = await markAnswers(exam.theory);
    exam.practical = exam.marks.reduce((sum, m) => sum + m, 0);
    save();
    showResult();
  } catch (error) {
    add(box, "p", `${error.message}. Your answers are saved.`);
    add(box, "button", "Try marking again").onclick = showResult;
  }
}

function finish() {
  exam.part = "done";
  exam.date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  save();
  showResult();
}

function showResult() {
  screen("result");
  const box = $("result");
  box.replaceChildren();

  const score = OBJECTIVE.filter((_, i) => exam.answers[i] === 0).length;
  // Objective counts for 40 marks and the practical (theory) for 60
  const objective = Math.round((score / OBJECTIVE.length) * 40);
  if (exam.practical === undefined) return markPractical(box);
  const marked = true;
  const practical = Math.round((exam.practical / 70) * 60);
  const total = objective + practical;
  const grade = total >= 70 ? "A" : total >= 60 ? "B" : total >= 50 ? "C" : total >= 45 ? "D" : "F";

  add(box, "h2", STUDENT);
  add(box, "p", `Objective: ${score} of ${OBJECTIVE.length} correct (${objective} of 40 marks).`);
  add(box, "p", `${exam.date}. Times left page: ${exam.leaves}.`);

  add(box, "p", `${total}%`, "score");
  add(box, "h3", `Grade ${grade}. Practical: ${practical} of 60 marks.`);
  if (exam.marks) {
    add(box, "p", WRITTEN.map((q, i) => `${q.title}: ${exam.marks[i]}/${q.marks}`).join("\n"), "ask");
  }
  if (total < PASS_MARK) add(box, "p", `The pass mark for the certificate is ${PASS_MARK}%.`);

  const input = add(box, "input");
  input.placeholder = "Tutor code (only if your tutor gives one)";
  input.setAttribute("aria-label", "Tutor code");
  add(box, "button", "Use tutor mark").onclick = () => {
    const mark = range(71).find((m) => codeFor(m) === input.value.trim());
    if (mark === undefined) {
      $("message").textContent = "That code is not correct.";
      return;
    }
    exam.practical = mark;
    delete exam.marks;
    save();
    showResult();
  };

  const written = WRITTEN.map((q) =>
    `${q.title.toUpperCase()} (${q.marks} marks)\n` +
    q.parts.map(([id, label]) => `\n${label}\nANSWER:\n${exam.theory[id] || "No answer"}`).join("\n")
  ).join("\n\n----------\n\n");

  add(box, "button", "Download my answers").onclick = () => {
    const report = `${STUDENT}\nObjective: ${score}/${OBJECTIVE.length} (${objective}/40). Total: ${total}%\n` +
      `${exam.date}. Times left page: ${exam.leaves}\n\n${written}`;
    download(URL.createObjectURL(new Blob([report], { type: "text/plain" })), `${STUDENT} answers.txt`);
  };

  if (marked && total >= PASS_MARK) {
    const svg = certificateSVG(STUDENT, TOPICS, exam.date);
    const card = add(box, "div", "", "certificate");
    card.innerHTML = svg;
    add(box, "button", "Download certificate").onclick = () => savePNG(svg, `${STUDENT} certificate.png`);
    add(box, "button", "Print certificate").onclick = () => window.print();
  }

  const review = document.createElement("div");
  review.hidden = true;
  OBJECTIVE.forEach(([question, code, options], i) => {
    const mine = exam.answers[i];
    add(review, "pre", `${question}\n${code}\n\nYour answer: ${options[mine] ?? "No answer"}\nCorrect answer: ${options[0]}`,
      mine === 0 ? "right" : "wrong");
  });
  add(box, "button", "Review objective answers").onclick = () => (review.hidden = !review.hidden);
  box.append(review);
}

function download(url, name) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
}

function savePNG(svg, name) {
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1130;
    canvas.getContext("2d").drawImage(image, 0, 0, 1600, 1130);
    download(canvas.toDataURL("image/png"), name);
  };
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

/* ---------- Buttons ---------- */
document.querySelectorAll(".endBtn").forEach((button) => {
  button.onclick = () => {
    if (confirm("End the whole exam now? Only what you have answered will be marked. You cannot come back.")) finish();
  };
});
$("startBtn").onclick = () => openExam(1);
$("startTheoryBtn").onclick = () => openExam(2);
$("nextBtn").onclick = () => {
  const last = exam.pos === exam.order.length - 1;
  if (exam.answers[current()] === undefined && !confirm("You have not answered. You cannot come back. Continue?")) return;
  if (last) endPart(1);
  else next();
};
$("submitBtn").onclick = () => {
  if (confirm("Submit Part 2 now? You cannot come back to it.")) endPart(2);
};

["copy", "cut", "paste", "contextmenu", "dragstart", "drop"].forEach((type) => {
  document.addEventListener(type, (e) => {
    if ($("test").hidden && $("theory").hidden) return;
    e.preventDefault();
    $("message").textContent = "Copy and paste are turned off during the test.";
  });
});

document.addEventListener("visibilitychange", () => {
  if ($("test").hidden && $("theory").hidden) return;
  if (document.hidden) {
    exam.leaves++;
    save();
  } else {
    $("message").textContent = `Warning: you have left the exam page ${exam.leaves} time(s).`;
  }
});

document.title = `${STUDENT}: Python Examination`;
$("brand").textContent = document.title;
if (exam && exam.part === "done") showResult();
setInterval(tick, 500);
