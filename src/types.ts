export interface Step {
  id: number;
  task_id: number;
  content: string;
  order_idx: number;
  completed: boolean;
}

export interface Task {
  id: number;
  title: string;
  description: string | null;
  priority: number;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  completed: boolean;
  steps: Step[];
}

export type SortBy =
  | "name"
  | "name_desc"
  | "created_asc"
  | "created_desc"
  | "priority"
  | "due_date";

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  priority: number;
  due_date?: string | null;
  steps?: string[];
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  priority?: number;
  due_date?: string | null;
  clear_due_date?: boolean;
  completed?: boolean;
}

export interface UpdateStepInput {
  content?: string;
  completed?: boolean;
}
