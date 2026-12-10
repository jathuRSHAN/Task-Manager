import type { CardStyle, Priority, Status } from "./types";

export const STATUS_META: Record<Status, { label: string; color: string }> = {
  not_started: { label: "Not Started", color: "#94a3b8" },
  in_progress: { label: "In Progress", color: "#3b82f6" },
  under_review: { label: "Under Review", color: "#a855f7" },
  on_hold: { label: "On Hold", color: "#f59e0b" },
  completed: { label: "Completed", color: "#10b981" },
  overdue: { label: "Overdue", color: "#ef4444" },
};

/** Statuses a user can pick; "overdue" is derived from the deadline. */
export const EDITABLE_STATUSES: Status[] = [
  "not_started",
  "in_progress",
  "under_review",
  "on_hold",
  "completed",
];

export const PRIORITY_META: Record<Priority, { label: string; color: string; rank: number }> = {
  low: { label: "Low", color: "#64748b", rank: 0 },
  medium: { label: "Medium", color: "#0ea5e9", rank: 1 },
  high: { label: "High", color: "#f97316", rank: 2 },
  urgent: { label: "Urgent", color: "#ef4444", rank: 3 },
};

export const CARD_STYLES: { value: CardStyle; label: string }[] = [
  { value: "glass", label: "Glass" },
  { value: "paper", label: "Paper tag" },
  { value: "solid", label: "Solid color" },
  { value: "outline", label: "Minimal outline" },
];

export const SWATCHES = [
  "#6366f1", "#8b5cf6", "#ec4899", "#ef4444", "#f97316",
  "#f59e0b", "#10b981", "#14b8a6", "#0ea5e9", "#64748b",
];
