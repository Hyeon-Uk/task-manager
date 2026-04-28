import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import TaskItem from "../src/components/TaskItem";
import type { Step, Task } from "../src/types";

const noop = () => undefined;
const noopAsync = async () => undefined;

function mkTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 1,
    title: "T",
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

function mkStep(overrides: Partial<Step> = {}): Step {
  return {
    id: 100,
    task_id: 1,
    content: "step",
    order_idx: 0,
    completed: false,
    ...overrides,
  };
}

const baseProps = {
  onToggleCompleted: noop,
  onEdit: noop,
  onDelete: noop,
  onAddStep: noopAsync,
  onToggleStep: noop,
  onDeleteStep: noop,
};

describe("TaskItem progress visualization", () => {
  it("renders 0% fill when task is incomplete and has no steps", () => {
    render(<TaskItem task={mkTask()} {...baseProps} />);
    const fill = screen.getByTestId("task-progress-fill");
    expect(fill).toHaveStyle({ width: "0%" });
  });

  it("renders 100% fill when the task itself is completed", () => {
    render(<TaskItem task={mkTask({ completed: true })} {...baseProps} />);
    expect(screen.getByTestId("task-progress-fill")).toHaveStyle({
      width: "100%",
    });
  });

  it("renders fill proportional to completed steps for an incomplete task", () => {
    const task = mkTask({
      steps: [
        mkStep({ id: 1, completed: true }),
        mkStep({ id: 2, completed: false }),
        mkStep({ id: 3, completed: true }),
        mkStep({ id: 4, completed: false }),
      ],
    });
    render(<TaskItem task={task} {...baseProps} />);
    expect(screen.getByTestId("task-progress-fill")).toHaveStyle({
      width: "50%",
    });
  });

  it("renders 100% fill when all steps are completed (incomplete task)", () => {
    const task = mkTask({
      steps: [
        mkStep({ id: 1, completed: true }),
        mkStep({ id: 2, completed: true }),
      ],
    });
    render(<TaskItem task={task} {...baseProps} />);
    expect(screen.getByTestId("task-progress-fill")).toHaveStyle({
      width: "100%",
    });
  });
});

describe("TaskItem step click target expansion", () => {
  it("clicking the step text area toggles the step (not just the checkbox)", async () => {
    const onToggleStep = vi.fn();
    const step = mkStep({ id: 7, content: "do this thing" });
    render(
      <TaskItem
        task={mkTask({ steps: [step] })}
        {...baseProps}
        onToggleStep={onToggleStep}
      />,
    );

    const user = userEvent.setup();
    await user.click(screen.getByTestId("task-title")); // expand
    await user.click(screen.getByText("do this thing"));

    expect(onToggleStep).toHaveBeenCalledTimes(1);
    expect(onToggleStep).toHaveBeenCalledWith(step);
  });

  it("clicking the checkbox toggles exactly once (no double-fire from row click)", async () => {
    const onToggleStep = vi.fn();
    const step = mkStep({ id: 8 });
    render(
      <TaskItem
        task={mkTask({ steps: [step] })}
        {...baseProps}
        onToggleStep={onToggleStep}
      />,
    );

    const user = userEvent.setup();
    await user.click(screen.getByTestId("task-title"));
    await user.click(screen.getByTestId("step-checkbox"));

    expect(onToggleStep).toHaveBeenCalledTimes(1);
  });

  it("clicking the delete button does not toggle the step", async () => {
    const onToggleStep = vi.fn();
    const onDeleteStep = vi.fn();
    const step = mkStep({ id: 9 });
    render(
      <TaskItem
        task={mkTask({ steps: [step] })}
        {...baseProps}
        onToggleStep={onToggleStep}
        onDeleteStep={onDeleteStep}
      />,
    );

    const user = userEvent.setup();
    await user.click(screen.getByTestId("task-title"));
    await user.click(screen.getByTestId("step-delete-btn"));

    expect(onDeleteStep).toHaveBeenCalledWith(9);
    expect(onToggleStep).not.toHaveBeenCalled();
  });
});
