// Browser-only shim for `window.__TAURI_IPC__` so the same `invoke()` call
// site works in `vite dev` (no Tauri webview). All data lives in localStorage,
// so refreshes preserve state — same UX guarantee as the SQLite-backed
// production path. Imported only when not running inside Tauri.

import type {
  CreateTaskInput,
  SortBy,
  Step,
  Task,
  UpdateStepInput,
  UpdateTaskInput,
} from "./types";

const STATE_KEY = "planner:state:v1";
const NEXT_ID_KEY = "planner:next_id:v1";

interface State {
  tasks: Task[];
}

function loadState(): State {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return JSON.parse(raw) as State;
  } catch {
    /* fall through */
  }
  return { tasks: [] };
}

function saveState(s: State): void {
  localStorage.setItem(STATE_KEY, JSON.stringify(s));
}

function nextId(): number {
  const raw = localStorage.getItem(NEXT_ID_KEY);
  const next = (raw ? parseInt(raw, 10) : 0) + 1;
  localStorage.setItem(NEXT_ID_KEY, String(next));
  return next;
}

function nowIso(): string {
  return new Date().toISOString();
}

function validatePriority(p: number): void {
  if (!Number.isInteger(p) || p < 1 || p > 99) {
    throw new Error(`priority must be 1..=99, got ${p}`);
  }
}

type Handler = (args: Record<string, unknown>) => unknown;

const handlers: Record<string, Handler> = {
  list_tasks: (args) => {
    const sortBy = args.sortBy as SortBy;
    const includeCompleted = args.includeCompleted as boolean;
    const { tasks } = loadState();
    const filtered = includeCompleted ? tasks : tasks.filter((t) => !t.completed);
    const cmp = (a: Task, b: Task): number => {
      switch (sortBy) {
        case "name":
          return a.title.toLowerCase().localeCompare(b.title.toLowerCase());
        case "name_desc":
          return b.title.toLowerCase().localeCompare(a.title.toLowerCase());
        case "created_asc":
          return a.created_at.localeCompare(b.created_at);
        case "created_desc":
          return b.created_at.localeCompare(a.created_at);
        case "priority":
          return a.priority - b.priority || a.created_at.localeCompare(b.created_at);
        case "due_date": {
          if (a.due_date == null && b.due_date == null) {
            return a.created_at.localeCompare(b.created_at);
          }
          if (a.due_date == null) return 1;
          if (b.due_date == null) return -1;
          return a.due_date.localeCompare(b.due_date);
        }
        default:
          return 0;
      }
    };
    return [...filtered].sort(cmp);
  },

  create_task: (args) => {
    const input = args.input as CreateTaskInput;
    if (!input.title || !input.title.trim()) {
      throw new Error("title must not be empty");
    }
    validatePriority(input.priority);
    const now = nowIso();
    const id = nextId();
    const stepsRaw = (input.steps ?? []).filter((s) => s.trim());
    const steps: Step[] = stepsRaw.map((content, i) => ({
      id: nextId(),
      task_id: id,
      content: content.trim(),
      order_idx: i,
      completed: false,
    }));
    const task: Task = {
      id,
      title: input.title.trim(),
      description: input.description ?? null,
      priority: input.priority,
      due_date: input.due_date ?? null,
      created_at: now,
      updated_at: now,
      completed: false,
      steps,
    };
    const state = loadState();
    state.tasks.push(task);
    saveState(state);
    return task;
  },

  get_task: (args) => {
    const id = args.id as number;
    const t = loadState().tasks.find((x) => x.id === id);
    if (!t) throw new Error(`task ${id} not found`);
    return t;
  },

  update_task: (args) => {
    const id = args.id as number;
    const input = args.input as UpdateTaskInput;
    const state = loadState();
    const idx = state.tasks.findIndex((x) => x.id === id);
    if (idx < 0) throw new Error(`task ${id} not found`);
    const t = { ...state.tasks[idx] };
    if (input.title !== undefined) {
      if (!input.title.trim()) throw new Error("title must not be empty");
      t.title = input.title.trim();
    }
    if (input.description !== undefined) t.description = input.description;
    if (input.priority !== undefined) {
      validatePriority(input.priority);
      t.priority = input.priority;
    }
    if (input.clear_due_date) {
      t.due_date = null;
    } else if (input.due_date !== undefined) {
      t.due_date = input.due_date;
    }
    if (input.completed !== undefined) t.completed = input.completed;
    t.updated_at = nowIso();
    state.tasks[idx] = t;
    saveState(state);
    return t;
  },

  delete_task: (args) => {
    const id = args.id as number;
    const state = loadState();
    const before = state.tasks.length;
    state.tasks = state.tasks.filter((x) => x.id !== id);
    if (state.tasks.length === before) throw new Error(`task ${id} not found`);
    saveState(state);
    return null;
  },

  toggle_task_completed: (args) => {
    const id = args.id as number;
    const state = loadState();
    const idx = state.tasks.findIndex((x) => x.id === id);
    if (idx < 0) throw new Error(`task ${id} not found`);
    const t = { ...state.tasks[idx], completed: !state.tasks[idx].completed };
    t.updated_at = nowIso();
    state.tasks[idx] = t;
    saveState(state);
    return t;
  },

  add_step: (args) => {
    const taskId = args.taskId as number;
    const content = args.content as string;
    if (!content || !content.trim()) {
      throw new Error("step content must not be empty");
    }
    const state = loadState();
    const t = state.tasks.find((x) => x.id === taskId);
    if (!t) throw new Error(`task ${taskId} not found`);
    const order_idx =
      t.steps.length === 0 ? 0 : Math.max(...t.steps.map((s) => s.order_idx)) + 1;
    const step: Step = {
      id: nextId(),
      task_id: taskId,
      content: content.trim(),
      order_idx,
      completed: false,
    };
    t.steps.push(step);
    saveState(state);
    return step;
  },

  update_step: (args) => {
    const id = args.id as number;
    const input = args.input as UpdateStepInput;
    if (input.content !== undefined && !input.content.trim()) {
      throw new Error("step content must not be empty");
    }
    const state = loadState();
    for (const t of state.tasks) {
      const sidx = t.steps.findIndex((s) => s.id === id);
      if (sidx >= 0) {
        const s = { ...t.steps[sidx] };
        if (input.content !== undefined) s.content = input.content.trim();
        if (input.completed !== undefined) s.completed = input.completed;
        t.steps[sidx] = s;
        saveState(state);
        return s;
      }
    }
    throw new Error(`step ${id} not found`);
  },

  delete_step: (args) => {
    const id = args.id as number;
    const state = loadState();
    for (const t of state.tasks) {
      const before = t.steps.length;
      t.steps = t.steps.filter((s) => s.id !== id);
      if (t.steps.length !== before) {
        saveState(state);
        return null;
      }
    }
    throw new Error(`step ${id} not found`);
  },

  reorder_steps: (args) => {
    const taskId = args.taskId as number;
    const orderedStepIds = args.orderedStepIds as number[];
    const state = loadState();
    const t = state.tasks.find((x) => x.id === taskId);
    if (!t) throw new Error(`task ${taskId} not found`);
    for (let i = 0; i < orderedStepIds.length; i++) {
      const s = t.steps.find((x) => x.id === orderedStepIds[i]);
      if (!s) throw new Error(`step ${orderedStepIds[i]} not in task ${taskId}`);
      s.order_idx = i;
    }
    t.steps.sort((a, b) => a.order_idx - b.order_idx);
    saveState(state);
    return null;
  },
};

// `@tauri-apps/api/tauri` 1.x calls `window.__TAURI_IPC__({ cmd, callback,
// error, ...args })`. `callback` and `error` are numeric ids registered as
// `window._<id>` (success / error resolvers). We dispatch to a handler and
// invoke the matching resolver asynchronously.
//
// We assign through `window as any` to avoid colliding with the declaration
// already shipped in `@tauri-apps/api`'s global types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(window as any).__TAURI_IPC__ = (msg: unknown): void => {
  const payload = (typeof msg === "string" ? JSON.parse(msg) : msg) as {
    cmd: string;
    callback: number;
    error: number;
    [key: string]: unknown;
  };

  const { cmd, callback, error } = payload;
  const args: Record<string, unknown> = { ...payload };
  delete args.cmd;
  delete args.callback;
  delete args.error;

  Promise.resolve()
    .then(() => {
      const handler = handlers[cmd];
      if (!handler) throw new Error(`[mockShim] unknown command: ${cmd}`);
      return handler(args);
    })
    .then((result) => {
      const cb = (window as unknown as Record<string, (v: unknown) => void>)[
        `_${callback}`
      ];
      if (cb) cb(result);
    })
    .catch((e: unknown) => {
      const msg = e instanceof Error ? e.message : String(e);
      const errCb = (window as unknown as Record<string, (v: unknown) => void>)[
        `_${error}`
      ];
      if (errCb) errCb(msg);
    });
};
