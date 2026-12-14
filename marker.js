// The Python program that marks Part 2. It runs in the browser using Pyodide.
const MARKER = String.raw`
import ast, builtins, contextlib, io, json, re, sys

class Stop(BaseException):
    pass

def run(code, inputs=(), space=None):
    """Run code with pretend input(). Returns (output, inputs used, worked, variables)."""
    space = {} if space is None else space
    used, steps, out = [0], [0], io.StringIO()
    def fake_input(prompt=""):
        if used[0] >= len(inputs):
            raise Stop()
        used[0] += 1
        return inputs[used[0] - 1]
    def limit(frame, event, arg):
        steps[0] += 1
        if steps[0] > 20000:
            raise Stop()
        return limit
    space["input"] = fake_input
    worked = True
    try:
        with contextlib.redirect_stdout(out):
            sys.settrace(limit)
            exec(code, space)
    except BaseException as error:
        worked = isinstance(error, SystemExit)
    finally:
        sys.settrace(None)
    return out.getvalue(), used[0], worked, space

def has(pattern, text):
    return re.search(pattern, text, re.I) is not None

def mark(a):
    g = lambda k: a.get(k, "").strip()

    rules = sum(has(p, g("rules")) for p in [
        r"(start|begin|first).{0,40}(letter|underscore)|(not|never|can'?t|cannot).{0,20}(start|begin).{0,20}(number|digit)",
        r"space|hyphen|special|symbol|only.{0,30}(letter|number|digit)",
        r"keyword|reserved", r"case.?sensitive"])
    variables = min(rules, 2)
    variables += has(r"^\W*valid", g("v1"))
    for key, reason in [("v2", r"number|digit"), ("v3", r"keyword|reserved"),
                        ("v4", r"hyphen|dash|minus|symbol|special|-")]:
        variables += has(r"invalid|not valid", g(key)) and has(reason, re.sub("(?i)invalid|not valid", "", g(key)))
    e = g("equals")
    variables += has(r"assign|store|gives? .*value", e) + has(r"compar|check|test", e)
    variables += has(r"\w\s*(?<![=!<>])=(?!=)\s*[\w\"']", e) + has(r"\w\s*==\s*[\w\"']", e)

    lists = 2 * has(r"mutable|chang|modif|edit", g("diff"))
    start = [15, 8, 23, 4, 42, 16]
    for key, check in [("l1", lambda o, n: o.strip() == "16" and "-1" in g("l1")),
                       ("l2", lambda o, n: n == start + [99]),
                       ("l3", lambda o, n: n == [15, 8, 4, 42, 16]),
                       ("l4", lambda o, n: o.strip() == "6" and "len" in g("l4"))]:
        out, _, worked, space = run(g(key), space={"numbers": start[:]})
        lists += worked and check(out, space.get("numbers"))
    lists += 2 * has(r"exit|stop|end|terminat|leav|out of", g("brk"))
    lists += 2 * has(r"skip|next", g("cont"))

    fix = 0
    try:
        compile(g("fix"), "fix", "exec")
        compiled = bool(g("fix"))
    except SyntaxError:
        compiled = False
    if compiled:
        fix = 3
        adult, _, ok1, _ = run(g("fix"), ["Ada", "20"])
        minor, _, ok2, _ = run(g("fix"), ["Bola", "10"])
        fix += 3 * (has("adult", adult) and has("minor", minor) and not has("minor", adult) and not has("adult", minor))
        fix += 2 * (ok1 and has(r"\b21\b", adult)) + 2 * (ok2 and has(r"\b11\b", minor))

    login, code = 0, g("login")
    try:
        tree = ast.parse(code)
    except SyntaxError:
        tree = None
    if tree and any(isinstance(n, ast.While) for n in ast.walk(tree)):
        words = [n.value for n in ast.walk(tree) if isinstance(n, ast.Constant) and isinstance(n.value, str)]
        granted = lambda o: len(re.findall("access granted", o, re.I))
        wrong = lambda o: len(re.findall("wrong password", o, re.I))
        secret = next((w for w in words if granted(run(code, [w])[0])
                       and not granted(run(code, [w + "x"])[0])), None)
        if secret is not None:
            out, used, _, _ = run(code, [secret] * 5)
            login += 4 * (granted(out) >= 1) + 4 * (used == 1 and granted(out) == 1)
            out, used, _, _ = run(code, ["no", "bad", secret, secret])
            login += 6 * (granted(out) == 1 and wrong(out) == 2 and used == 3)
        out, used, _, _ = run(code, ["no1", "no2", "no3", "no4", "no5"])
        login += 6 * (used == 3 and wrong(out) == 3 and not granted(out))

    passed = 0
    cases = [("100", "A"), ("85", "A"), ("70", "A"), ("69", "B"), ("60", "B"), ("59", "C"),
             ("50", "C"), ("49", "D"), ("45", "D"), ("30", "F"), ("101", None), ("-1", None)]
    for score, want in cases:
        out, _, worked, _ = run(g("grade"), [score])
        found = re.findall(r"\b[ABCDF]\b", out)
        if want:
            passed += worked and found == [want] and not has("invalid", out)
        else:
            passed += worked and has("invalid", out) and not found
    grading = round(20 * passed / len(cases))

    return [int(variables), int(lists), int(fix), int(login), int(grading)]
`;

function markAnswers(answers) {
  const source = `
    importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js");
    onmessage = async (e) => {
      try {
        const py = await loadPyodide();
        py.runPython(e.data.marker);
        py.globals.set("payload", JSON.stringify(e.data.answers));
        postMessage({ marks: py.runPython("json.dumps(mark(json.loads(payload)))") });
      } catch (error) {
        postMessage({ error: String(error) });
      }
    };`;
  const worker = new Worker(URL.createObjectURL(new Blob([source])));
  return new Promise((resolve, reject) => {
    const done = (finish, value) => {
      clearTimeout(limit);
      worker.terminate();
      finish(value);
    };
    const limit = setTimeout(() => done(reject, new Error("Marking took too long")), 90000);
    worker.onerror = () => done(reject, new Error("Python could not load"));
    worker.onmessage = (e) =>
      e.data.marks ? done(resolve, JSON.parse(e.data.marks)) : done(reject, new Error(e.data.error));
    worker.postMessage({ marker: MARKER, answers });
  });
}
