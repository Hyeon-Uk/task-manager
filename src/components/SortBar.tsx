import type { SortBy } from "../types";

interface Props {
  sortBy: SortBy;
  includeCompleted: boolean;
  onSortChange: (s: SortBy) => void;
  onIncludeCompletedChange: (v: boolean) => void;
}

const OPTIONS: { value: SortBy; label: string }[] = [
  { value: "priority", label: "우선순위" },
  { value: "due_date", label: "마감일" },
  { value: "name", label: "이름 (A→Z)" },
  { value: "name_desc", label: "이름 (Z→A)" },
  { value: "created_desc", label: "최신 등록순" },
  { value: "created_asc", label: "오래된 등록순" },
];

export default function SortBar({
  sortBy,
  includeCompleted,
  onSortChange,
  onIncludeCompletedChange,
}: Props) {
  return (
    <div className="sort-bar">
      <label htmlFor="sort-select">정렬</label>
      <select
        id="sort-select"
        data-testid="sort-select"
        value={sortBy}
        onChange={(e) => onSortChange(e.target.value as SortBy)}
      >
        {OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <label className="checkbox-row">
        <input
          type="checkbox"
          data-testid="include-completed"
          checked={includeCompleted}
          onChange={(e) => onIncludeCompletedChange(e.target.checked)}
        />
        완료 항목 포함
      </label>
    </div>
  );
}
