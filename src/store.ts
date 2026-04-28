import { create } from "zustand";
import * as api from "./api";
import type { CreateTaskInput, SortBy, Task, UpdateTaskInput } from "./types";

export interface TaskStoreState {
  tasks: Task[];
  sortBy: SortBy;
  includeCompleted: boolean;
  loading: boolean;
  error: string | null;

  refresh: () => Promise<void>;
  setSortBy: (s: SortBy) => Promise<void>;
  setIncludeCompleted: (v: boolean) => Promise<void>;
  addTask: (input: CreateTaskInput) => Promise<Task>;
  editTask: (id: number, input: UpdateTaskInput) => Promise<Task>;
  removeTask: (id: number) => Promise<void>;
  toggleCompleted: (id: number) => Promise<Task>;
}

function asMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  try {
    return JSON.stringify(e);
  } catch {
    return String(e);
  }
}

export const useTaskStore = create<TaskStoreState>((set, get) => ({
  tasks: [],
  sortBy: "priority",
  includeCompleted: true,
  loading: false,
  error: null,

  refresh: async () => {
    set({ loading: true, error: null });
    try {
      const { sortBy, includeCompleted } = get();
      const tasks = await api.listTasks(sortBy, includeCompleted);
      set({ tasks, loading: false });
    } catch (e) {
      set({ loading: false, error: asMessage(e) });
    }
  },

  setSortBy: async (s) => {
    set({ sortBy: s });
    await get().refresh();
  },

  setIncludeCompleted: async (v) => {
    set({ includeCompleted: v });
    await get().refresh();
  },

  addTask: async (input) => {
    set({ error: null });
    try {
      const created = await api.createTask(input);
      await get().refresh();
      return created;
    } catch (e) {
      set({ error: asMessage(e) });
      throw e;
    }
  },

  editTask: async (id, input) => {
    set({ error: null });
    try {
      const updated = await api.updateTask(id, input);
      set((s) => ({
        tasks: s.tasks.map((t) => (t.id === id ? updated : t)),
      }));
      return updated;
    } catch (e) {
      set({ error: asMessage(e) });
      throw e;
    }
  },

  removeTask: async (id) => {
    set({ error: null });
    try {
      await api.deleteTask(id);
      set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
    } catch (e) {
      set({ error: asMessage(e) });
      throw e;
    }
  },

  toggleCompleted: async (id) => {
    set({ error: null });
    try {
      const updated = await api.toggleTaskCompleted(id);
      set((s) => ({
        tasks: s.tasks.map((t) => (t.id === id ? updated : t)),
      }));
      return updated;
    } catch (e) {
      set({ error: asMessage(e) });
      throw e;
    }
  },
}));
