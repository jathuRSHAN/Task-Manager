import type { Category, Status, Subtask, Task, TaskView } from "./types";

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Whole days from today until the ISO date (negative when past). */
export function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86_400_000);
}

export function isPastDue(deadline: string | null, status: Status): boolean {
  if (!deadline || status === "completed") return false;
  return (daysUntil(deadline) ?? 0) < 0;
}

export function subtaskStatus(s: Subtask): Status {
  return isPastDue(s.deadline, s.status) ? "overdue" : s.status;
}

export function subtaskPct(s: Subtask): number {
  return s.status === "completed" ? 100 : Math.max(0, Math.min(100, s.progress));
}

export function buildTaskView(
  task: Task,
  subtasks: Subtask[],
  categories: Map<number, Category>,
): TaskView {
  const total = subtasks.length;
  const done = subtasks.filter((s) => s.status === "completed").length;
  const overdue = subtasks.filter((s) => subtaskStatus(s) === "overdue").length;
  const pct =
    task.status === "completed"
      ? 100
      : total > 0
        ? Math.round(subtasks.reduce((sum, s) => sum + subtaskPct(s), 0) / total)
        : task.progress;
  const category = task.category_id != null ? categories.get(task.category_id) ?? null : null;
  return {
    ...task,
    effectiveStatus: isPastDue(task.deadline, task.status) ? "overdue" : task.status,
    pct,
    subtasks,
    total,
    done,
    pending: total - done,
    overdue,
    category,
    accent: task.color || category?.color || "#6366f1",
  };
}

export function deadlineLabel(deadline: string | null, status: Status, short = false): string {
  if (status === "completed") return short ? "Done" : "Completed";
  const d = daysUntil(deadline);
  if (d == null) return short ? "—" : "No deadline";
  if (d < 0) return short ? `${-d}d late` : `${-d} day${d === -1 ? "" : "s"} overdue`;
  if (d === 0) return "Due today";
  return short ? `${d}d` : `${d} day${d === 1 ? "" : "s"} left`;
}

export function deadlineTone(deadline: string | null, status: Status): string {
  if (status === "completed") return "#10b981";
  const d = daysUntil(deadline);
  if (d == null) return "#94a3b8";
  if (d < 0) return "#ef4444";
  if (d <= 2) return "#f97316";
  if (d <= 7) return "#f59e0b";
  return "#94a3b8";
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
