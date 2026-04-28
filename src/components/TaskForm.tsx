import { useEffect, useMemo, useState } from "react";
import type { CreateTaskInput, Task, UpdateTaskInput } from "../types";

interface Props {
  mode: "create" | "edit";
  initial?: Task;
  onCancel: () => void;
  onCreate?: (input: CreateTaskInput) => Promise<void>;
  onUpdate?: (id: number, input: UpdateTaskInput) => Promise<void>;
}

function toDateInputValue(due: string | null | undefined): string {
  if (!due) return "";
  const d = new Date(due);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function fromDateInputValue(v: string): string | null {
  if (!v) return null;
  // store as start of day UTC ISO
  return new Date(`${v}T00:00:00Z`).toISOString();
}

export default function TaskForm({ mode, initial, onCancel, onCreate, onUpdate }: Props) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [priority, setPriority] = useState<number>(initial?.priority ?? 50);
  const [dueDate, setDueDate] = useState<string>(toDateInputValue(initial?.due_date));
  const [steps, setSteps] = useState<string[]>(
    initial?.steps?.map((s) => s.content) ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setTitle(initial?.title ?? "");
    setDescription(initial?.description ?? "");
    setPriority(initial?.priority ?? 50);
    setDueDate(toDateInputValue(initial?.due_date));
    setSteps(initial?.steps?.map((s) => s.content) ?? []);
    setError(null);
  }, [initial]);

  const isValid = useMemo(() => {
    return title.trim().length > 0 && priority >= 1 && priority <= 99;
  }, [title, priority]);

  const handleStepChange = (i: number, v: string) => {
    setSteps((prev) => prev.map((s, idx) => (idx === i ? v : s)));
  };
  const handleStepRemove = (i: number) => {
    setSteps((prev) => prev.filter((_, idx) => idx !== i));
  };
  const handleStepAdd = () => {
    setSteps((prev) => [...prev, ""]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) {
      setError("제목과 우선순위(1~99)를 확인해주세요.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const cleanedSteps = steps.map((s) => s.trim()).filter((s) => s.length > 0);
      if (mode === "create") {
        if (!onCreate) throw new Error("onCreate not provided");
        await onCreate({
          title: title.trim(),
          description: description.trim() ? description.trim() : null,
          priority,
          due_date: fromDateInputValue(dueDate),
          steps: cleanedSteps,
        });
      } else if (mode === "edit" && initial) {
        if (!onUpdate) throw new Error("onUpdate not provided");
        const update: UpdateTaskInput = {
          title: title.trim(),
          description: description.trim() ? description.trim() : null,
          priority,
        };
        if (dueDate) {
          update.due_date = fromDateInputValue(dueDate);
        } else {
          update.clear_due_date = true;
        }
        await onUpdate(initial.id, update);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSubmitting(false);
      return;
    }
    setSubmitting(false);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      data-testid="task-form-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <form
        className="modal"
        data-testid="task-form"
        onSubmit={(e) => void handleSubmit(e)}
      >
        <h2>{mode === "create" ? "새 할 일" : "할 일 수정"}</h2>
        {error && (
          <div className="form-error" data-testid="form-error">
            {error}
          </div>
        )}
        <div className="form-row">
          <label htmlFor="title-input">제목</label>
          <input
            id="title-input"
            data-testid="title-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />
        </div>
        <div className="form-row">
          <label htmlFor="description-input">설명 (선택)</label>
          <textarea
            id="description-input"
            data-testid="description-input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </div>
        <div className="form-row" style={{ flexDirection: "row", gap: 12 }}>
          <div style={{ flex: 1 }}>
            <label htmlFor="priority-input">우선순위 (1~99, 낮을수록 높음)</label>
            <input
              id="priority-input"
              data-testid="priority-input"
              type="number"
              min={1}
              max={99}
              value={priority}
              onChange={(e) => setPriority(parseInt(e.target.value || "1", 10))}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label htmlFor="due-input">마감일 (선택)</label>
            <input
              id="due-input"
              data-testid="due-input"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
        </div>
        <div className="form-row">
          <label>스텝 (선택)</label>
          <div className="steps-input-list" data-testid="steps-input-list">
            {steps.map((s, i) => (
              <div key={i} className="step-add-row">
                <input
                  data-testid={`step-input-${i}`}
                  value={s}
                  onChange={(e) => handleStepChange(i, e.target.value)}
                  placeholder={`스텝 ${i + 1}`}
                />
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => handleStepRemove(i)}
                  aria-label="스텝 제거"
                >
                  ✕
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn"
              data-testid="add-step-btn"
              onClick={handleStepAdd}
            >
              + 스텝 추가
            </button>
          </div>
        </div>
        <div className="form-actions">
          <button
            type="button"
            className="btn"
            onClick={onCancel}
            data-testid="cancel-btn"
            disabled={submitting}
          >
            취소
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            data-testid="submit-btn"
            disabled={!isValid || submitting}
          >
            {submitting ? "저장 중…" : mode === "create" ? "추가" : "저장"}
          </button>
        </div>
      </form>
    </div>
  );
}
