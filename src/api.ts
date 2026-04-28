import { invoke } from "@tauri-apps/api/tauri";
import type {
  CreateTaskInput,
  SortBy,
  Step,
  Task,
  UpdateStepInput,
  UpdateTaskInput,
} from "./types";

export function listTasks(sortBy: SortBy, includeCompleted: boolean): Promise<Task[]> {
  return invoke<Task[]>("list_tasks", { sortBy, includeCompleted });
}

export function createTask(input: CreateTaskInput): Promise<Task> {
  return invoke<Task>("create_task", { input });
}

export function getTask(id: number): Promise<Task> {
  return invoke<Task>("get_task", { id });
}

export function updateTask(id: number, input: UpdateTaskInput): Promise<Task> {
  return invoke<Task>("update_task", { id, input });
}

export function deleteTask(id: number): Promise<void> {
  return invoke<void>("delete_task", { id });
}

export function toggleTaskCompleted(id: number): Promise<Task> {
  return invoke<Task>("toggle_task_completed", { id });
}

export function addStep(taskId: number, content: string): Promise<Step> {
  return invoke<Step>("add_step", { taskId, content });
}

export function updateStep(id: number, input: UpdateStepInput): Promise<Step> {
  return invoke<Step>("update_step", { id, input });
}

export function deleteStep(id: number): Promise<void> {
  return invoke<void>("delete_step", { id });
}

export function reorderSteps(taskId: number, orderedStepIds: number[]): Promise<void> {
  return invoke<void>("reorder_steps", { taskId, orderedStepIds });
}
