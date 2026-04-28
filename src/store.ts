import { create } from "zustand";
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

// RED stub: real implementation in next commit.
function notImpl(name: string): never {
  throw new Error(`store.${name}: GREEN phase`);
}

export const useTaskStore = create<TaskStoreState>(() => ({
  tasks: [],
  sortBy: "priority",
  includeCompleted: true,
  loading: false,
  error: null,

  refresh: async () => notImpl("refresh"),
  setSortBy: async (_s) => notImpl("setSortBy"),
  setIncludeCompleted: async (_v) => notImpl("setIncludeCompleted"),
  addTask: async (_input) => notImpl("addTask"),
  editTask: async (_id, _input) => notImpl("editTask"),
  removeTask: async (_id) => notImpl("removeTask"),
  toggleCompleted: async (_id) => notImpl("toggleCompleted"),
}));
