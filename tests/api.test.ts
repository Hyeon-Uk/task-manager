import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/tauri";

import * as api from "../src/api";
import type { CreateTaskInput, Step, Task, UpdateTaskInput } from "../src/types";

vi.mock("@tauri-apps/api/tauri", () => ({
  invoke: vi.fn(),
}));

const mockInvoke = vi.mocked(invoke);

const fakeTask: Task = {
  id: 1,
  title: "x",
  description: null,
  priority: 5,
  due_date: null,
  created_at: "2026-04-28T00:00:00.000Z",
  updated_at: "2026-04-28T00:00:00.000Z",
  completed: false,
  steps: [],
};

const fakeStep: Step = {
  id: 11,
  task_id: 1,
  content: "do",
  order_idx: 0,
  completed: false,
};

describe("api", () => {
  beforeEach(() => {
    mockInvoke.mockReset();
  });

  it("listTasks invokes list_tasks with camelCase args", async () => {
    mockInvoke.mockResolvedValueOnce([fakeTask]);
    const result = await api.listTasks("priority", false);
    expect(mockInvoke).toHaveBeenCalledWith("list_tasks", {
      sortBy: "priority",
      includeCompleted: false,
    });
    expect(result).toEqual([fakeTask]);
  });

  it("createTask passes input under 'input' key", async () => {
    mockInvoke.mockResolvedValueOnce(fakeTask);
    const input: CreateTaskInput = { title: "x", priority: 5, steps: [] };
    const result = await api.createTask(input);
    expect(mockInvoke).toHaveBeenCalledWith("create_task", { input });
    expect(result).toEqual(fakeTask);
  });

  it("getTask passes id", async () => {
    mockInvoke.mockResolvedValueOnce(fakeTask);
    await api.getTask(42);
    expect(mockInvoke).toHaveBeenCalledWith("get_task", { id: 42 });
  });

  it("updateTask passes id and input", async () => {
    mockInvoke.mockResolvedValueOnce(fakeTask);
    const input: UpdateTaskInput = { title: "renamed" };
    await api.updateTask(42, input);
    expect(mockInvoke).toHaveBeenCalledWith("update_task", { id: 42, input });
  });

  it("deleteTask passes id", async () => {
    mockInvoke.mockResolvedValueOnce(undefined);
    await api.deleteTask(7);
    expect(mockInvoke).toHaveBeenCalledWith("delete_task", { id: 7 });
  });

  it("toggleTaskCompleted passes id", async () => {
    mockInvoke.mockResolvedValueOnce(fakeTask);
    await api.toggleTaskCompleted(3);
    expect(mockInvoke).toHaveBeenCalledWith("toggle_task_completed", { id: 3 });
  });

  it("addStep passes taskId and content", async () => {
    mockInvoke.mockResolvedValueOnce(fakeStep);
    await api.addStep(1, "step a");
    expect(mockInvoke).toHaveBeenCalledWith("add_step", {
      taskId: 1,
      content: "step a",
    });
  });

  it("updateStep passes id and input", async () => {
    mockInvoke.mockResolvedValueOnce(fakeStep);
    await api.updateStep(99, { completed: true });
    expect(mockInvoke).toHaveBeenCalledWith("update_step", {
      id: 99,
      input: { completed: true },
    });
  });

  it("deleteStep passes id", async () => {
    mockInvoke.mockResolvedValueOnce(undefined);
    await api.deleteStep(5);
    expect(mockInvoke).toHaveBeenCalledWith("delete_step", { id: 5 });
  });

  it("reorderSteps passes taskId and orderedStepIds", async () => {
    mockInvoke.mockResolvedValueOnce(undefined);
    await api.reorderSteps(1, [3, 1, 2]);
    expect(mockInvoke).toHaveBeenCalledWith("reorder_steps", {
      taskId: 1,
      orderedStepIds: [3, 1, 2],
    });
  });
});
