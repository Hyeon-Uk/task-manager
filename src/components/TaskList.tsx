import type { Step, Task } from "../types";
import TaskItem from "./TaskItem";

interface Props {
  tasks: Task[];
  loading: boolean;
  onToggleCompleted: (id: number) => void;
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
  onAddStep: (taskId: number, content: string) => Promise<void>;
  onToggleStep: (step: Step) => void;
  onDeleteStep: (stepId: number) => void;
}

export default function TaskList(props: Props) {
  const { tasks, loading } = props;

  if (loading && tasks.length === 0) {
    return (
      <div className="empty-state" data-testid="empty-state">
        불러오는 중…
      </div>
    );
  }
  if (tasks.length === 0) {
    return (
      <div className="empty-state" data-testid="empty-state">
        아직 등록된 할 일이 없습니다. 우측 상단에서 추가해 보세요.
      </div>
    );
  }
  return (
    <div className="task-list" data-testid="task-list">
      {tasks.map((t) => (
        <TaskItem
          key={t.id}
          task={t}
          onToggleCompleted={props.onToggleCompleted}
          onEdit={props.onEdit}
          onDelete={props.onDelete}
          onAddStep={props.onAddStep}
          onToggleStep={props.onToggleStep}
          onDeleteStep={props.onDeleteStep}
        />
      ))}
    </div>
  );
}
