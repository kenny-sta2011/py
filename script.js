const $ = (id) => document.getElementById(id);
const SAVE_KEY = "pythonTest";

let state = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
let questions = [];
let page = 0;
let endTime = 0;
let tick;
let sending = false;
let worker;
let ready;

const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify(state));
const say = (text) => ($("message").textContent = text);

/* ---------- Python runner ---------- */
function startPython() {
  const source = `
    importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js");
    const loading = loadPyodide().then((py) => { postMessage({ ready: true }); return py; });
    onmessage = async (e) => {
      const py = await loading;
      const lines = [];
      py.setStdout({ batched: (s) => lines.push(s) });
      try {
        py.runPython(e.data, { globals: py.toPy({}) });
      } catch (err) {
        lines.push(err.message.trim().split("\\n").pop());
      }
      postMessage({ output: lines.join("\\n") });
    };`;
  worker = new Worker(URL.createObjectURL(new Blob([source])));
  ready = new Promise((resolve) => {
    worker.addEventListener("message", (e) => e.data.ready && resolve());
  });
}

async function runCode() {
  const loaded = await Promise.race([
    ready.then(() => true),
    new Promise((r) => setTimeout(() => r(false), 20000)),
  ]);
  if (!loaded) return "Python could not load. Check your internet.";

  return new Promise((resolve) => {
    const limit = setTimeout(() => {
      worker.terminate();
      startPython();
      resolve("Your code took too long to run.");
    }, 8000);
    worker.onmessage = (e) => {
      if (e.data.output === undefined) return;
      clearTimeout(limit);
      resolve(e.data.output);
    };
    worker.postMessage($("code").value);
  });
}

/* ---------- Review after submitting ---------- */
function addReview(review, expected) {
  const add = (parent, tag, text, className = "") => {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    parent.append(element);
    return element;
  };
  const box = document.createElement("div");
  box.className = "review";
  box.hidden = true;

  review.forEach((item, i) => {
    const right = item.yours === item.correct;
    const card = add(box, "article", "", right ? "right" : "wrong");
    add(card, "h3", `Question ${i + 1}: ${right ? "Correct" : "Not correct"}`);
    add(card, "p", item.q);
    if (item.code) add(card, "pre", item.code);
    add(card, "p", `Your answer: ${item.yours ?? "No answer"}`);
    if (!right) add(card, "p", `Correct answer: ${item.correct}`);
  });
  add(box, "h3", "Mini project: expected output");
  add(box, "pre", expected.join("\n"));

  const button = add($("result"), "button", "Review answers");
  button.onclick = () => {
    box.hidden = !box.hidden;
    button.textContent = box.hidden ? "Review answers" : "Hide answers";
  };
  $("result").append(box);
}

function showResult(r) {
  $("start").hidden = true;
  $("test").hidden = true;
  $("timer").hidden = true;
  $("result").hidden = false;
  $("result").innerHTML = `
    <h2 class="who"></h2>
    <p class="score">${Number(r.total)}%</p>
    <h3>Grade ${r.grade}</h3>
    <p>Questions: ${Number(r.quiz)} / 60<br>Mini project: ${Number(r.project)} / 40</p>
    <p class="details"></p>
    <p><strong>Take a screenshot of this page and send it to your teacher.</strong></p>
    <pre class="mine"></pre>`;
  $("result").querySelector(".details").textContent =
    `${r.date}. Minutes used: ${r.minutes}. Times left page: ${r.leaves}.`;
  $("result").querySelector(".mine").textContent = r.code || "No project code written.";
  $("result").querySelector(".who").textContent = STUDENT;
  addReview(r.review, r.expected);
}

/* ---------- Test screens ---------- */
function show() {
  const onProject = page === questions.length;
  $("quiz").hidden = onProject;
  $("project").hidden = !onProject;
  $("prevBtn").disabled = page === 0;
  $("nextBtn").hidden = onProject;
  $("submitBtn").hidden = !onProject;

  if (!onProject) {
    const item = questions[page];
    $("question").textContent = `${page < 20 ? "Basics" : page < 34 ? "Lists" : page < 40 ? "Tuples" : "Decision making"}. Question ${page + 1} of ${questions.length}: ${item.q}`;
    $("snippet").textContent = item.code;
    $("snippet").hidden = !item.code;
    $("options").replaceChildren(
      ...item.options.map((text, i) => {
        const button = document.createElement("button");
        button.className = "option" + (state.answers[page] === i ? " picked" : "");
        button.textContent = text;
        button.onclick = () => {
          state.answers[page] = i;
          save();
          show();
        };
        return button;
      })
    );
  }

  // Question numbers start at [0], just like a Python list
  $("index").replaceChildren(
    ...[...questions, "project"].map((_, i) => {
      const button = document.createElement("button");
      const isProject = i === questions.length;
      button.textContent = isProject ? "project" : `[${i}]`;
      if (!isProject && state.answers[i] != null) button.className = "done";
      if (i === page) button.className = "current";
      button.onclick = () => {
        page = i;
        show();
      };
      return button;
    })
  );
}

function updateTimer() {
  const left = Math.max(0, Math.round((endTime - Date.now()) / 1000));
  const h = Math.floor(left / 3600);
  const m = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
  const s = String(left % 60).padStart(2, "0");
  $("timer").textContent = `${h}:${m}:${s}`;
  $("timer").classList.toggle("low", left < 600);
  if (left === 0) submit();
}

async function begin() {
  $("startBtn").disabled = true;
  say("Loading your test...");

  try {
    const data = await api({ action: "start", token: state.token });
    if (data.token !== state.token) state = {};
    state = {
      token: data.token,
      name: data.name,
      answers: state.answers || [],
      code: state.code || "",
      leaves: state.leaves || 0,
    };
    save();
    questions = data.questions;
    endTime = Date.now() + data.secondsLeft * 1000;

    $("code").value = state.code;
    $("brand").textContent = `${data.name}'s Python Challenge`;
    $("hello").textContent = `Good luck, ${data.name.split(" ")[0]}.`;
    $("start").hidden = true;
    $("test").hidden = false;
    $("timer").hidden = false;
    say("");
    startPython();
    show();
    updateTimer();
    tick = setInterval(updateTimer, 1000);
  } catch (error) {
    say(error.message);
    $("startBtn").disabled = false;
  }
}

async function submit() {
  if (sending) return;
  sending = true;
  clearInterval(tick);
  $("submitBtn").disabled = true;
  say("Marking your test. Do not close this page.");

  try {
    const output = $("code").value.trim() ? await runCode() : "";
    const r = await api({
      action: "submit",
      token: state.token,
      answers: state.answers,
      code: $("code").value,
      output,
      leaves: state.leaves,
    });
    showResult(r);
    say("");
  } catch (error) {
    sending = false;
    $("submitBtn").disabled = false;
    say(`Not marked: ${error.message} Press Submit test again.`);
    page = questions.length;
    show();
  }
}

$("startBtn").onclick = begin;
$("prevBtn").onclick = () => { page--; show(); };
$("nextBtn").onclick = () => { page++; show(); };
$("submitBtn").onclick = () => {
  const missed = questions.filter((_, i) => state.answers[i] == null).length;
  if (confirm(`You have ${missed} unanswered questions. Submit now? You cannot retake this test.`)) submit();
};
$("runBtn").onclick = async () => {
  $("output").textContent = "Running...";
  $("output").textContent = await runCode();
};
$("code").oninput = () => {
  state.code = $("code").value;
  save();
};
$("code").onkeydown = (e) => {
  if (e.key !== "Tab") return;
  e.preventDefault();
  $("code").setRangeText("    ", $("code").selectionStart, $("code").selectionEnd, "end");
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden && questions.length && !sending) {
    state.leaves++;
    save();
  }
});

// The name comes from STUDENT in exam.js
document.title = `${STUDENT}'s Python Challenge`;
$("brand").textContent = document.title;
document.querySelector("#start h1").textContent = `${STUDENT.split(" ")[0]}, show what you know.`;

const finished = JSON.parse(localStorage.getItem(ATTEMPT_KEY) || "{}").result;
if (finished) showResult(finished);

/* ---------- Stop copy and paste, and warn when he returns ---------- */
["copy", "cut", "paste", "contextmenu", "dragstart", "drop"].forEach((type) => {
  document.addEventListener(type, (e) => {
    if ($("test").hidden) return;
    e.preventDefault();
    say("Copy and paste are turned off during the test.");
  });
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden || $("test").hidden) return;
  say(`Warning: you have left the test page ${state.leaves} time(s). Your teacher will see this.`);
});
