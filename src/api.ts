import type {
  CreateTaskInput,
  SortBy,
  Step,
  Task,
  UpdateStepInput,
  UpdateTaskInput,
} from "./types";

// RED stub: real implementation in next commit.
function notImpl<T>(name: string): Promise<T> {
  return Promise.reject(new Error(`api.${name}: GREEN phase`));
}

export function listTasks(_sortBy: SortBy, _includeCompleted: boolean): Promise<Task[]> {
  return notImpl("listTasks");
}

export function createTask(_input: CreateTaskInput): Promise<Task> {
  return notImpl("createTask");
}

export function getTask(_id: number): Promise<Task> {
  return notImpl("getTask");
}

export function updateTask(_id: number, _input: UpdateTaskInput): Promise<Task> {
  return notImpl("updateTask");
}

export function deleteTask(_id: number): Promise<void> {
  return notImpl("deleteTask");
}

export function toggleTaskCompleted(_id: number): Promise<Task> {
  return notImpl("toggleTaskCompleted");
}

export function addStep(_taskId: number, _content: string): Promise<Step> {
  return notImpl("addStep");
}

export function updateStep(_id: number, _input: UpdateStepInput): Promise<Step> {
  return notImpl("updateStep");
}

export function deleteStep(_id: number): Promise<void> {
  return notImpl("deleteStep");
}

export function reorderSteps(_taskId: number, _orderedStepIds: number[]): Promise<void> {
  return notImpl("reorderSteps");
}
