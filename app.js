/* Reading/Watching Planner - vanilla JS + LocalStorage */

const STORAGE_KEY = "rw-planner.v1";

function nowISO() {
  return new Date().toISOString();
}

function toDatetimeLocalValue(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const mi = pad(d.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
}

function fromDatetimeLocalValue(v) {
  // v like "2026-01-20T15:30"
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function formatHuman(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    // Fallback
    return d.toLocaleString();
  }
}

function uid() {
  // Good enough for local usage
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function defaultState() {
  return {
    activeList: "books", // "books" | "movies"
    lists: {
      books: [],
      movies: [],
    },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return defaultState();
    const activeList = parsed.activeList === "movies" ? "movies" : "books";
    const lists = parsed.lists && typeof parsed.lists === "object" ? parsed.lists : {};
    const normalize = (arr) =>
      Array.isArray(arr)
        ? arr
            .filter((x) => x && typeof x === "object")
            .map((x) => ({
              id: typeof x.id === "string" ? x.id : uid(),
              text: typeof x.text === "string" ? x.text : "",
              plannedAt: typeof x.plannedAt === "string" ? x.plannedAt : null,
              completedAt: typeof x.completedAt === "string" ? x.completedAt : null,
              done: Boolean(x.done),
              createdAt: typeof x.createdAt === "string" ? x.createdAt : nowISO(),
            }))
        : [];
    return {
      activeList,
      lists: {
        books: normalize(lists.books),
        movies: normalize(lists.movies),
      },
    };
  } catch {
    return defaultState();
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

const els = {
  tabBooks: document.getElementById("tab-books"),
  tabMovies: document.getElementById("tab-movies"),
  panel: document.getElementById("panel"),
  countTodo: document.getElementById("count-todo"),
  countDone: document.getElementById("count-done"),
  btnClearDone: document.getElementById("btn-clear-done"),
  formAdd: document.getElementById("form-add"),
  inputText: document.getElementById("input-text"),
  inputPlanned: document.getElementById("input-planned"),
  items: document.getElementById("items"),
  empty: document.getElementById("empty"),
  tplItem: document.getElementById("tpl-item"),
};

let state = loadState();

function getCurrentList() {
  return state.activeList === "movies" ? "movies" : "books";
}

function setActiveList(listName) {
  state.activeList = listName === "movies" ? "movies" : "books";
  saveState(state);
  render();
}

function updateTabUI() {
  const list = getCurrentList();
  const isBooks = list === "books";
  els.tabBooks.setAttribute("aria-selected", String(isBooks));
  els.tabMovies.setAttribute("aria-selected", String(!isBooks));
  els.panel.setAttribute("aria-labelledby", isBooks ? "tab-books" : "tab-movies");
}

function sortTasks(tasks) {
  // Incomplete first, then by planned time, then creation time
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const ap = a.plannedAt ? new Date(a.plannedAt).getTime() : Infinity;
    const bp = b.plannedAt ? new Date(b.plannedAt).getTime() : Infinity;
    if (ap !== bp) return ap - bp;
    const ac = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bc = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return ac - bc;
  });
}

function renderCounts(tasks) {
  const done = tasks.filter((t) => t.done).length;
  const todo = tasks.length - done;
  els.countDone.textContent = String(done);
  els.countTodo.textContent = String(todo);
}

function renderList() {
  const listName = getCurrentList();
  const tasks = sortTasks(state.lists[listName]);
  renderCounts(tasks);

  els.items.innerHTML = "";
  if (tasks.length === 0) {
    els.empty.style.display = "block";
    return;
  }
  els.empty.style.display = "none";

  for (const t of tasks) {
    const node = els.tplItem.content.firstElementChild.cloneNode(true);
    node.dataset.id = t.id;
    if (t.done) node.classList.add("done");

    const checkbox = node.querySelector(".checkbox");
    const text = node.querySelector(".text");
    const plannedInput = node.querySelector(".meta-input");
    const actualValue = node.querySelector(".meta-value");
    const delBtn = node.querySelector(".btn-danger");

    checkbox.checked = Boolean(t.done);
    text.textContent = t.text || "(未命名任务)";
    plannedInput.value = toDatetimeLocalValue(t.plannedAt);

    const actualText = formatHuman(t.completedAt);
    actualValue.textContent = actualText;
    if (!t.completedAt) actualValue.classList.add("muted");
    else actualValue.classList.remove("muted");

    checkbox.addEventListener("change", () => {
      toggleTask(t.id, checkbox.checked);
    });

    plannedInput.addEventListener("change", () => {
      setPlannedAt(t.id, plannedInput.value);
    });

    delBtn.addEventListener("click", () => {
      deleteTask(t.id);
    });

    els.items.appendChild(node);
  }
}

function render() {
  updateTabUI();
  renderList();
}

function addTask(text, plannedLocalValue) {
  const listName = getCurrentList();
  const trimmed = (text || "").trim();
  if (!trimmed) return;

  const task = {
    id: uid(),
    text: trimmed,
    plannedAt: fromDatetimeLocalValue(plannedLocalValue),
    completedAt: null,
    done: false,
    createdAt: nowISO(),
  };

  state.lists[listName].push(task);
  saveState(state);
  render();
}

function toggleTask(id, done) {
  const listName = getCurrentList();
  const tasks = state.lists[listName];
  const idx = tasks.findIndex((t) => t.id === id);
  if (idx < 0) return;

  const t = tasks[idx];
  t.done = Boolean(done);
  if (t.done) {
    t.completedAt = nowISO();
  } else {
    t.completedAt = null;
  }
  saveState(state);
  render();
}

function setPlannedAt(id, plannedLocalValue) {
  const listName = getCurrentList();
  const tasks = state.lists[listName];
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  t.plannedAt = fromDatetimeLocalValue(plannedLocalValue);
  saveState(state);
}

function deleteTask(id) {
  const listName = getCurrentList();
  state.lists[listName] = state.lists[listName].filter((t) => t.id !== id);
  saveState(state);
  render();
}

function clearDone() {
  const listName = getCurrentList();
  state.lists[listName] = state.lists[listName].filter((t) => !t.done);
  saveState(state);
  render();
}

// Events
els.tabBooks.addEventListener("click", () => setActiveList("books"));
els.tabMovies.addEventListener("click", () => setActiveList("movies"));
els.btnClearDone.addEventListener("click", clearDone);

els.formAdd.addEventListener("submit", (e) => {
  e.preventDefault();
  addTask(els.inputText.value, els.inputPlanned.value);
  els.inputText.value = "";
  els.inputPlanned.value = "";
  els.inputText.focus();
});

// Initial render
render();

