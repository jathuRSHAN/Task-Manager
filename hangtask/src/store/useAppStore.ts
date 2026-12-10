import { create } from "zustand";
import { listen } from "@tauri-apps/api/event";
import { DATA_CHANGED } from "../lib/db";
import { buildTaskView } from "../lib/progress";
import { loadSnapshot, type Snapshot } from "../lib/repo";
import type { Category, Subtask, TaskView } from "../lib/types";
import { DEFAULT_SETTINGS } from "../lib/types";

interface AppState extends Snapshot {
  loaded: boolean;
  error: string | null;
  views: TaskView[];
  load: () => Promise<void>;
}

function deriveViews(s: Snapshot): TaskView[] {
  const cats = new Map<number, Category>(s.categories.map((c) => [c.id, c]));
  const byTask = new Map<number, Subtask[]>();
  for (const st of s.subtasks) {
    const list = byTask.get(st.task_id) ?? [];
    list.push(st);
    byTask.set(st.task_id, list);
  }
  return s.tasks.map((t) => buildTaskView(t, byTask.get(t.id) ?? [], cats));
}

let inflight: Promise<void> | null = null;
let queued = false;

export const useAppStore = create<AppState>((set) => ({
  loaded: false,
  error: null,
  tasks: [],
  subtasks: [],
  members: [],
  assignments: [],
  categories: [],
  links: [],
  settings: DEFAULT_SETTINGS,
  views: [],
  // Coalesces bursts of change events into at most one extra reload.
  load: async () => {
    if (inflight) {
      queued = true;
      return inflight;
    }
    inflight = (async () => {
      do {
        queued = false;
        try {
          const snap = await loadSnapshot();
          set({ ...snap, views: deriveViews(snap), loaded: true, error: null });
        } catch (e) {
          set({ error: String(e), loaded: true });
        }
      } while (queued);
    })().finally(() => {
      inflight = null;
    });
    return inflight;
  },
}));

/** Loads data now and reloads whenever any window changes it. */
export function startSync() {
  const { load } = useAppStore.getState();
  load();
  // Deadlines roll over at midnight, so refresh derived state periodically.
  setInterval(load, 10 * 60 * 1000);
  return listen(DATA_CHANGED, () => load());
}

export const useTaskView = (id: number | null) =>
  useAppStore((s) => (id == null ? undefined : s.views.find((v) => v.id === id)));
