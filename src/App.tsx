import { useEffect, useState } from "react";
import * as api from "./api";
import SortBar from "./components/SortBar";
import TaskForm from "./components/TaskForm";
import TaskList from "./components/TaskList";
import { useTaskStore } from "./store";
import type { CreateTaskInput, Step, Task, UpdateTaskInput } from "./types";

type ModalState = { kind: "none" } | { kind: "create" } | { kind: "edit"; task: Task };

export default function App() {
  const tasks = useTaskStore((s) => s.tasks);
  const sortBy = useTaskStore((s) => s.sortBy);
  const includeCompleted = useTaskStore((s) => s.includeCompleted);
  const loading = useTaskStore((s) => s.loading);
  const error = useTaskStore((s) => s.error);

  const refresh = useTaskStore((s) => s.refresh);
  const setSortBy = useTaskStore((s) => s.setSortBy);
  const setIncludeCompleted = useTaskStore((s) => s.setIncludeCompleted);
  const addTask = useTaskStore((s) => s.addTask);
  const editTask = useTaskStore((s) => s.editTask);
  const removeTask = useTaskStore((s) => s.removeTask);
  const toggleCompleted = useTaskStore((s) => s.toggleCompleted);

  const [modal, setModal] = useState<ModalState>({ kind: "none" });

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleCreate = async (input: CreateTaskInput) => {
    await addTask(input);
    setModal({ kind: "none" });
  };

  const handleUpdate = async (id: number, input: UpdateTaskInput) => {
    await editTask(id, input);
    setModal({ kind: "none" });
  };

  const handleEditOpen = (id: number) => {
    const t = tasks.find((x) => x.id === id);
    if (t) setModal({ kind: "edit", task: t });
  };

  const handleAddStep = async (taskId: number, content: string) => {
    await api.addStep(taskId, content);
    await refresh();
  };

  const handleToggleStep = async (step: Step) => {
    await api.updateStep(step.id, { completed: !step.completed });
    await refresh();
  };

  const handleDeleteStep = async (stepId: number) => {
    await api.deleteStep(stepId);
    await refresh();
  };

  return (
    <main className="app">
      <header className="app-header">
        <h1 className="app-title">📋 Planner</h1>
        <div className="app-spacer" />
        <SortBar
          sortBy={sortBy}
          includeCompleted={includeCompleted}
          onSortChange={(s) => void setSortBy(s)}
          onIncludeCompletedChange={(v) => void setIncludeCompleted(v)}
        />
        <button
          type="button"
          className="btn btn-primary"
          data-testid="add-task-btn"
          onClick={() => setModal({ kind: "create" })}
        >
          + 새 할 일
        </button>
      </header>

      {error && (
        <div className="banner-error" data-testid="error-banner">
          <span>오류: {error}</span>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => useTaskStore.setState({ error: null })}
            aria-label="에러 닫기"
          >
            ✕
          </button>
        </div>
      )}

      <TaskList
        tasks={tasks}
        loading={loading}
        onToggleCompleted={(id) => void toggleCompleted(id)}
        onEdit={handleEditOpen}
        onDelete={(id) => void removeTask(id)}
        onAddStep={handleAddStep}
        onToggleStep={(s) => void handleToggleStep(s)}
        onDeleteStep={(id) => void handleDeleteStep(id)}
      />

      {modal.kind === "create" && (
        <TaskForm
          mode="create"
          onCancel={() => setModal({ kind: "none" })}
          onCreate={handleCreate}
        />
      )}
      {modal.kind === "edit" && (
        <TaskForm
          mode="edit"
          initial={modal.task}
          onCancel={() => setModal({ kind: "none" })}
          onUpdate={handleUpdate}
        />
      )}
    </main>
  );
}
