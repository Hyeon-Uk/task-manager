import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/tauri";

import { useTaskStore } from "../src/store";
import type { Task } from "../src/types";

vi.mock("@tauri-apps/api/tauri", () => ({
  invoke: vi.fn(),
}));

const mockInvoke = vi.mocked(invoke);

function mkTask(id: number, overrides: Partial<Task> = {}): Task {
  return {
    id,
    title: `t${id}`,
    description: null,
    priority: 50,
    due_date: null,
    created_at: "2026-04-28T00:00:00.000Z",
    updated_at: "2026-04-28T00:00:00.000Z",
    completed: false,
    steps: [],
    ...overrides,
  };
}

const initialState = {
  tasks: [] as Task[],
  sortBy: "priority" as const,
  includeCompleted: true,
  loading: false,
  error: null as string | null,
};

describe("useTaskStore", () => {
  beforeEach(() => {
    mockInvoke.mockReset();
    useTaskStore.setState(initialState);
  });

  it("refresh() loads tasks via list_tasks with current sort/filter", async () => {
    const tasks = [mkTask(1), mkTask(2)];
    mockInvoke.mockResolvedValueOnce(tasks);
    await useTaskStore.getState().refresh();
    expect(mockInvoke).toHaveBeenCalledWith("list_tasks", {
      sortBy: "priority",
      includeCompleted: true,
    });
    expect(useTaskStore.getState().tasks).toEqual(tasks);
    expect(useTaskStore.getState().error).toBeNull();
  });

  it("setSortBy() updates state and triggers refresh", async () => {
    mockInvoke.mockResolvedValueOnce([mkTask(1)]);
    await useTaskStore.getState().setSortBy("name");
    expect(useTaskStore.getState().sortBy).toBe("name");
    expect(mockInvoke).toHaveBeenLastCalledWith("list_tasks", {
      sortBy: "name",
      includeCompleted: true,
    });
  });

  it("setIncludeCompleted() updates state and triggers refresh", async () => {
    mockInvoke.mockResolvedValueOnce([]);
    await useTaskStore.getState().setIncludeCompleted(false);
    expect(useTaskStore.getState().includeCompleted).toBe(false);
    expect(mockInvoke).toHaveBeenLastCalledWith("list_tasks", {
      sortBy: "priority",
      includeCompleted: false,
    });
  });

  it("addTask() invokes create_task then refreshes list", async () => {
    const created = mkTask(10, { title: "new" });
    mockInvoke
      .mockResolvedValueOnce(created) // create_task
      .mockResolvedValueOnce([created]); // list_tasks

    const result = await useTaskStore
      .getState()
      .addTask({ title: "new", priority: 5, steps: [] });

    expect(result).toEqual(created);
    expect(mockInvoke).toHaveBeenNthCalledWith(1, "create_task", {
      input: { title: "new", priority: 5, steps: [] },
    });
    expect(mockInvoke).toHaveBeenNthCalledWith(2, "list_tasks", expect.any(Object));
    expect(useTaskStore.getState().tasks).toEqual([created]);
  });

  it("editTask() invokes update_task and replaces in local state", async () => {
    useTaskStore.setState({ tasks: [mkTask(1, { title: "old" }), mkTask(2)] });
    const updated = mkTask(1, { title: "new" });
    mockInvoke.mockResolvedValueOnce(updated);

    const result = await useTaskStore.getState().editTask(1, { title: "new" });
    expect(result).toEqual(updated);
    expect(mockInvoke).toHaveBeenCalledWith("update_task", {
      id: 1,
      input: { title: "new" },
    });
    expect(useTaskStore.getState().tasks[0]).toEqual(updated);
    expect(useTaskStore.getState().tasks[1].id).toBe(2);
  });

  it("removeTask() invokes delete_task and drops it from local state", async () => {
    useTaskStore.setState({ tasks: [mkTask(1), mkTask(2)] });
    mockInvoke.mockResolvedValueOnce(undefined);
    await useTaskStore.getState().removeTask(1);
    expect(mockInvoke).toHaveBeenCalledWith("delete_task", { id: 1 });
    expect(useTaskStore.getState().tasks.map((t) => t.id)).toEqual([2]);
  });

  it("toggleCompleted() updates only the targeted task in state", async () => {
    useTaskStore.setState({
      tasks: [mkTask(1, { completed: false }), mkTask(2, { completed: false })],
    });
    mockInvoke.mockResolvedValueOnce(mkTask(1, { completed: true }));
    await useTaskStore.getState().toggleCompleted(1);
    expect(useTaskStore.getState().tasks[0].completed).toBe(true);
    expect(useTaskStore.getState().tasks[1].completed).toBe(false);
  });

  it("captures invoke errors into state.error without throwing", async () => {
    mockInvoke.mockRejectedValueOnce(new Error("boom"));
    await useTaskStore.getState().refresh();
    expect(useTaskStore.getState().error).toContain("boom");
    expect(useTaskStore.getState().loading).toBe(false);
  });
});
