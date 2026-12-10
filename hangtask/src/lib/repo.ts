import { execute, notifyChanged, select } from "./db";
import { todayISO } from "./progress";
import type {
  Assignment, Category, LinkedPath, Member, Settings, Status, Subtask, Task,
} from "./types";
import { DEFAULT_SETTINGS } from "./types";

// ---------- reads ----------

export interface Snapshot {
  tasks: Task[];
  subtasks: Subtask[];
  members: Member[];
  assignments: Assignment[];
  categories: Category[];
  links: LinkedPath[];
  settings: Settings;
}

export async function loadSnapshot(): Promise<Snapshot> {
  const [tasks, subtasks, members, assignments, categories, folders, documents, settings] =
    await Promise.all([
      select<Task>("SELECT * FROM tasks ORDER BY sort_order, id"),
      select<Subtask>("SELECT * FROM subtasks ORDER BY sort_order, id"),
      select<Member>("SELECT * FROM team_members ORDER BY name COLLATE NOCASE"),
      select<Assignment>("SELECT * FROM task_assignments"),
      select<Category>("SELECT * FROM categories ORDER BY name COLLATE NOCASE"),
      select<Omit<LinkedPath, "kind">>("SELECT * FROM linked_folders ORDER BY id"),
      select<Omit<LinkedPath, "kind">>("SELECT * FROM linked_documents ORDER BY id"),
      loadSettings(),
    ]);
  return {
    tasks,
    subtasks,
    members,
    assignments,
    categories,
    links: [
      ...folders.map((f) => ({ ...f, kind: "folder" as const })),
      ...documents.map((d) => ({ ...d, kind: "document" as const })),
    ],
    settings,
  };
}

export async function loadSettings(): Promise<Settings> {
  const rows = await select<{ key: string; value: string }>(
    "SELECT key, value FROM application_settings",
  );
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (!(r.key in DEFAULT_SETTINGS)) continue;
    try {
      out[r.key] = JSON.parse(r.value);
    } catch {
      /* keep default for a corrupt value */
    }
  }
  return out as unknown as Settings;
}

// ---------- settings ----------

export async function saveSettings(patch: Partial<Settings>, notify = true) {
  for (const [key, value] of Object.entries(patch)) {
    await execute(
      "INSERT INTO application_settings (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      [key, JSON.stringify(value)],
    );
  }
  if (notify) await notifyChanged();
}

// ---------- tasks ----------

export type TaskInput = Pick<
  Task,
  | "title" | "description" | "category_id" | "status" | "priority" | "start_date"
  | "deadline" | "progress" | "icon_type" | "icon_value" | "color" | "show_on_desktop"
>;

export async function createTask(t: TaskInput): Promise<number> {
  const [{ next }] = await select<{ next: number }>(
    "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM tasks",
  );
  const res = await execute(
    `INSERT INTO tasks (title, description, category_id, status, priority, start_date, deadline,
       progress, icon_type, icon_value, color, show_on_desktop, sort_order, completed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [
      t.title, t.description, t.category_id, t.status, t.priority, t.start_date, t.deadline,
      t.progress, t.icon_type, t.icon_value, t.color, t.show_on_desktop, next,
      t.status === "completed" ? todayISO() : null,
    ],
  );
  await notifyChanged();
  return res.lastInsertId ?? 0;
}

export async function updateTask(id: number, t: Partial<TaskInput>) {
  const entries = Object.entries(t);
  if (!entries.length) return;
  const sets = entries.map(([k], i) => `${k} = $${i + 1}`);
  const params: unknown[] = entries.map(([, v]) => v);
  if (t.status) {
    sets.push(
      `completed_at = CASE WHEN $${params.length + 1} = 'completed' THEN COALESCE(completed_at, $${params.length + 2}) ELSE NULL END`,
    );
    params.push(t.status, todayISO());
  }
  sets.push("updated_at = datetime('now')");
  params.push(id);
  await execute(`UPDATE tasks SET ${sets.join(", ")} WHERE id = $${params.length}`, params);
  await notifyChanged();
}

export async function deleteTask(id: number) {
  await execute("DELETE FROM tasks WHERE id = $1", [id]);
  await notifyChanged();
}

/** Keeps the parent status consistent with its subtasks. */
async function syncTaskStatus(taskId: number) {
  const subs = await select<{ status: Status }>(
    "SELECT status FROM subtasks WHERE task_id = $1",
    [taskId],
  );
  const [task] = await select<{ status: Status }>("SELECT status FROM tasks WHERE id = $1", [taskId]);
  if (!task || subs.length === 0) return;
  const allDone = subs.every((s) => s.status === "completed");
  const anyStarted = subs.some((s) => s.status !== "not_started");
  let next: Status | null = null;
  if (allDone && task.status !== "completed") next = "completed";
  else if (!allDone && task.status === "completed") next = "in_progress";
  else if (anyStarted && task.status === "not_started") next = "in_progress";
  if (!next) return;
  await execute(
    `UPDATE tasks SET status = $1,
       completed_at = CASE WHEN $1 = 'completed' THEN $2 ELSE NULL END,
       updated_at = datetime('now') WHERE id = $3`,
    [next, todayISO(), taskId],
  );
}

// ---------- subtasks ----------

export type SubtaskInput = Pick<Subtask, "title" | "status" | "progress" | "deadline" | "assignee_id">;

export async function createSubtask(taskId: number, s: Partial<SubtaskInput> & { title: string }) {
  const [{ next }] = await select<{ next: number }>(
    "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM subtasks WHERE task_id = $1",
    [taskId],
  );
  const status = s.status ?? "not_started";
  await execute(
    `INSERT INTO subtasks (task_id, title, status, progress, deadline, assignee_id, sort_order, completed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      taskId, s.title, status, status === "completed" ? 100 : s.progress ?? 0,
      s.deadline ?? null, s.assignee_id ?? null, next,
      status === "completed" ? todayISO() : null,
    ],
  );
  await syncTaskStatus(taskId);
  await notifyChanged();
}

export async function updateSubtask(id: number, taskId: number, s: Partial<SubtaskInput>) {
  const patch: Record<string, unknown> = { ...s };
  if (s.status === "completed") {
    patch.progress = 100;
    patch.completed_at = todayISO();
  } else if (s.status) {
    patch.completed_at = null;
    if (s.status === "not_started" && s.progress === undefined) patch.progress = 0;
  }
  const entries = Object.entries(patch);
  if (!entries.length) return;
  const sets = entries.map(([k], i) => `${k} = $${i + 1}`);
  await execute(`UPDATE subtasks SET ${sets.join(", ")} WHERE id = $${entries.length + 1}`, [
    ...entries.map(([, v]) => v),
    id,
  ]);
  await syncTaskStatus(taskId);
  await notifyChanged();
}

export async function deleteSubtask(id: number, taskId: number) {
  await execute("DELETE FROM subtasks WHERE id = $1", [id]);
  await syncTaskStatus(taskId);
  await notifyChanged();
}

// ---------- team ----------

export type MemberInput = Omit<Member, "id">;

export async function saveMember(m: MemberInput, id?: number) {
  if (id) {
    await execute(
      "UPDATE team_members SET name=$1, role=$2, avatar=$3, color=$4, status=$5 WHERE id=$6",
      [m.name, m.role, m.avatar, m.color, m.status, id],
    );
  } else {
    await execute(
      "INSERT INTO team_members (name, role, avatar, color, status) VALUES ($1,$2,$3,$4,$5)",
      [m.name, m.role, m.avatar, m.color, m.status],
    );
  }
  await notifyChanged();
}

export async function deleteMember(id: number) {
  await execute("DELETE FROM team_members WHERE id = $1", [id]);
  await notifyChanged();
}

export async function setTaskMembers(taskId: number, memberIds: number[]) {
  await execute("DELETE FROM task_assignments WHERE task_id = $1", [taskId]);
  for (const mid of memberIds) {
    await execute("INSERT INTO task_assignments (task_id, member_id) VALUES ($1, $2)", [taskId, mid]);
  }
  await notifyChanged();
}

// ---------- categories ----------

export async function saveCategory(c: Omit<Category, "id">, id?: number) {
  if (id) {
    await execute("UPDATE categories SET name=$1, color=$2, card_style=$3 WHERE id=$4", [
      c.name, c.color, c.card_style, id,
    ]);
  } else {
    await execute("INSERT INTO categories (name, color, card_style) VALUES ($1,$2,$3)", [
      c.name, c.color, c.card_style,
    ]);
  }
  await notifyChanged();
}

export async function deleteCategory(id: number) {
  await execute("DELETE FROM categories WHERE id = $1", [id]);
  await notifyChanged();
}

// ---------- linked folders & documents ----------

const LINK_TABLE = { folder: "linked_folders", document: "linked_documents" } as const;

export async function addLinks(taskId: number, kind: LinkedPath["kind"], paths: string[]) {
  const existing = await select<{ path: string }>(
    `SELECT path FROM ${LINK_TABLE[kind]} WHERE task_id = $1`,
    [taskId],
  );
  const seen = new Set(existing.map((e) => e.path.toLowerCase()));
  for (const p of paths) {
    if (seen.has(p.toLowerCase())) continue;
    await execute(`INSERT INTO ${LINK_TABLE[kind]} (task_id, path, label) VALUES ($1, $2, '')`, [taskId, p]);
  }
  await notifyChanged();
}

export async function updateLink(link: LinkedPath, patch: { path?: string; label?: string }) {
  await execute(`UPDATE ${LINK_TABLE[link.kind]} SET path = $1, label = $2 WHERE id = $3`, [
    patch.path ?? link.path,
    patch.label ?? link.label,
    link.id,
  ]);
  await notifyChanged();
}

export async function removeLink(link: LinkedPath) {
  await execute(`DELETE FROM ${LINK_TABLE[link.kind]} WHERE id = $1`, [link.id]);
  await notifyChanged();
}
