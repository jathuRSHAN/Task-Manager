export type Status =
  | "not_started"
  | "in_progress"
  | "under_review"
  | "on_hold"
  | "completed"
  | "overdue";

export type Priority = "low" | "medium" | "high" | "urgent";
export type CardStyle = "glass" | "paper" | "solid" | "outline";
export type IconType = "letter" | "icon" | "image";
export type MemberStatus = "available" | "busy" | "away";

export interface Category {
  id: number;
  name: string;
  color: string;
  card_style: CardStyle;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  category_id: number | null;
  status: Status;
  priority: Priority;
  start_date: string | null;
  deadline: string | null;
  completed_at: string | null;
  progress: number;
  icon_type: IconType;
  icon_value: string | null;
  color: string | null;
  show_on_desktop: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Subtask {
  id: number;
  task_id: number;
  title: string;
  status: Status;
  progress: number;
  deadline: string | null;
  assignee_id: number | null;
  sort_order: number;
  completed_at: string | null;
}

export interface Member {
  id: number;
  name: string;
  role: string;
  avatar: string | null;
  color: string;
  status: MemberStatus;
}

export interface Assignment {
  task_id: number;
  member_id: number;
  role: string;
}

export interface LinkedPath {
  id: number;
  task_id: number;
  path: string;
  label: string;
  kind: "folder" | "document";
}

export type ThemeMode = "dark" | "light" | "system";
export type PanelPosition = "top-right" | "top-left" | "custom";
export type CardSize = "small" | "medium" | "large";

export interface Settings {
  floatingEnabled: boolean;
  autostart: boolean;
  panelPosition: PanelPosition;
  panelX: number | null;
  panelY: number | null;
  cardSize: CardSize;
  opacity: number;
  animations: boolean;
  theme: ThemeMode;
  showCompleted: boolean;
  maxCards: number;
  stringLength: number;
  cardSpacing: number;
  compactMode: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  floatingEnabled: true,
  autostart: false,
  panelPosition: "top-right",
  panelX: null,
  panelY: null,
  cardSize: "small",
  opacity: 0.9,
  animations: true,
  theme: "dark",
  showCompleted: false,
  maxCards: 5,
  stringLength: 18,
  cardSpacing: 4,
  compactMode: false,
};

/** Task with everything derived from its subtasks. */
export interface TaskView extends Task {
  effectiveStatus: Status;
  pct: number;
  subtasks: Subtask[];
  total: number;
  done: number;
  pending: number;
  overdue: number;
  category: Category | null;
  accent: string;
}
