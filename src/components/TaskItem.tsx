import { useState } from "react";
import type { Step, Task } from "../types";

interface Props {
  task: Task;
  onToggleCompleted: (id: number) => void;
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
  onAddStep: (taskId: number, content: string) => Promise<void>;
  onToggleStep: (step: Step) => void;
  onDeleteStep: (stepId: number) => void;
}

function priorityClass(p: number): string {
  if (p <= 20) return "high";
  if (p <= 60) return "mid";
  return "";
}

function formatDue(due: string | null): string | null {
  if (!due) return null;
  const d = new Date(due);
  if (Number.isNaN(d.getTime())) return due;
  return d.toISOString().slice(0, 10);
}

function isOverdue(due: string | null): boolean {
  if (!due) return false;
  const d = new Date(due);
  if (Number.isNaN(d.getTime())) return false;
  return d.getTime() < Date.now();
}

function calculateProgress(task: Task): number {
  if (task.completed) return 100;
  if (task.steps.length === 0) return 0;
  const done = task.steps.filter((s) => s.completed).length;
  return Math.round((done / task.steps.length) * 100);
}

export default function TaskItem({
  task,
  onToggleCompleted,
  onEdit,
  onDelete,
  onAddStep,
  onToggleStep,
  onDeleteStep,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [stepDraft, setStepDraft] = useState("");
  const due = formatDue(task.due_date);
  const progress = calculateProgress(task);

  const handleAddStep = async () => {
    if (!stepDraft.trim()) return;
    await onAddStep(task.id, stepDraft.trim());
    setStepDraft("");
  };

  return (
    <div
      className={`task-row${task.completed ? " completed" : ""}`}
      data-testid="task-row"
      data-task-id={task.id}
    >
      <div className="task-row-header">
        <div
          className="task-progress-fill"
          data-testid="task-progress-fill"
          style={{ width: `${progress}%` }}
          aria-hidden="true"
        />
        <input
          type="checkbox"
          data-testid="task-completed"
          checked={task.completed}
          onChange={() => onToggleCompleted(task.id)}
          aria-label={`${task.title} 완료 토글`}
        />
        <button
          type="button"
          className="task-title"
          data-testid="task-title"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          {task.title}
          {task.steps.length > 0 && (
            <span style={{ color: "var(--text-muted)", marginLeft: 8, fontWeight: 400 }}>
              ({task.steps.filter((s) => s.completed).length}/{task.steps.length})
            </span>
          )}
        </button>
        <div className="task-meta">
          <span
            className={`priority-badge ${priorityClass(task.priority)}`}
            data-testid="priority-badge"
          >
            P{task.priority}
          </span>
          {due && (
            <span
              className={`due-pill${isOverdue(task.due_date) && !task.completed ? " overdue" : ""}`}
              data-testid="due-pill"
            >
              {due}
            </span>
          )}
        </div>
        <div className="task-actions">
          <button
            type="button"
            className="btn btn-ghost"
            data-testid="task-edit-btn"
            onClick={() => onEdit(task.id)}
            aria-label="편집"
          >
            ✏️
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            data-testid="task-delete-btn"
            onClick={() => {
              if (confirm("정말 삭제할까요?")) onDelete(task.id);
            }}
            aria-label="삭제"
          >
            🗑️
          </button>
        </div>
      </div>

      {expanded && (
        <>
          {task.description && <div className="task-description">{task.description}</div>}
          <div className="step-section" data-testid="step-section">
            {task.steps.length === 0 && (
              <div style={{ color: "var(--text-muted)", fontSize: 13 }}>스텝이 없습니다.</div>
            )}
            {task.steps.map((s) => (
              <div
                key={s.id}
                className={`step-row${s.completed ? " completed" : ""}`}
                data-testid="step-row"
                data-step-id={s.id}
                role="button"
                tabIndex={0}
                onClick={() => onToggleStep(s)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onToggleStep(s);
                  }
                }}
                aria-label={`${s.content} 완료 토글`}
              >
                <input
                  type="checkbox"
                  data-testid="step-checkbox"
                  checked={s.completed}
                  onChange={() => onToggleStep(s)}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`${s.content} 체크박스`}
                />
                <span className="step-content">{s.content}</span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  data-testid="step-delete-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteStep(s.id);
                  }}
                  aria-label="스텝 삭제"
                >
                  ✕
                </button>
              </div>
            ))}
            <div
              className="step-add"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                data-testid="step-input"
                value={stepDraft}
                onChange={(e) => setStepDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAddStep();
                  }
                }}
                placeholder="새 스텝 추가…"
              />
              <button
                type="button"
                className="btn"
                data-testid="step-add-btn"
                onClick={() => void handleAddStep()}
                disabled={!stepDraft.trim()}
              >
                추가
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
