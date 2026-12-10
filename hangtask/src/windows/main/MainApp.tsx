import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import {
  AlertTriangle, CheckCircle2, LayoutList, ListTodo, Settings as SettingsIcon, Tags, Users,
} from "lucide-react";
import { startSync, useAppStore } from "../../store/useAppStore";
import { applyTheme, OPEN_TASK } from "../../lib/platform";
import { cx } from "../../components/ui";
import { matchesFilter, TasksView, type TaskFilter } from "./views/TasksView";
import { TaskDetail } from "./views/TaskDetail";
import { MembersView } from "./views/MembersView";
import { CategoriesView } from "./views/CategoriesView";
import { SettingsView } from "./views/SettingsView";

type Nav = TaskFilter | "team" | "categories" | "settings";

const NAV: { id: Nav; label: string; icon: typeof ListTodo }[] = [
  { id: "all", label: "All Tasks", icon: LayoutList },
  { id: "active", label: "Active", icon: ListTodo },
  { id: "completed", label: "Completed", icon: CheckCircle2 },
  { id: "overdue", label: "Overdue", icon: AlertTriangle },
  { id: "team", label: "Team Members", icon: Users },
  { id: "categories", label: "Categories", icon: Tags },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

export default function MainApp() {
  const [nav, setNav] = useState<Nav>("active");
  const [taskId, setTaskId] = useState<number | null>(null);
  const views = useAppStore((s) => s.views);
  const theme = useAppStore((s) => s.settings.theme);
  const error = useAppStore((s) => s.error);

  useEffect(() => {
    const unsubs = [
      startSync(),
      listen<{ taskId: number }>(OPEN_TASK, (e) => setTaskId(e.payload.taskId)),
    ];
    return () => unsubs.forEach((p) => p.then((f) => f()));
  }, []);

  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyTheme("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme]);

  const isTaskNav = nav === "all" || nav === "active" || nav === "completed" || nav === "overdue";

  return (
    <div className="flex h-full">
      <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200/80 bg-white/60 px-3 py-4 dark:border-white/[0.06] dark:bg-black/20">
        <div className="mb-5 flex items-center gap-2 px-2">
          <div className="relative grid size-8 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 shadow-md shadow-indigo-500/30">
            <span className="absolute -top-1.5 h-2 w-px bg-slate-400" />
            <span className="size-2.5 rounded-full border-2 border-white" />
          </div>
          <div>
            <div className="font-display text-[15px] font-semibold leading-none">HangTask</div>
            <div className="mt-0.5 text-[10px] text-slate-500">Tasks on a string</div>
          </div>
        </div>
        <nav className="space-y-0.5">
          {NAV.map((n, i) => {
            const count = i < 4 ? views.filter((v) => matchesFilter(v, n.id as TaskFilter)).length : null;
            return (
              <div key={n.id}>
                {i === 4 && <div className="my-2 border-t border-slate-200/80 dark:border-white/[0.06]" />}
                <button
                  onClick={() => { setNav(n.id); setTaskId(null); }}
                  className={cx(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition",
                    nav === n.id && !taskId
                      ? "bg-indigo-500/10 font-medium text-indigo-600 dark:text-indigo-300"
                      : "text-slate-600 hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/5",
                  )}
                >
                  <n.icon size={16} className={n.id === "overdue" && count ? "text-red-500" : undefined} />
                  <span className="flex-1 text-left">{n.label}</span>
                  {count != null && count > 0 && <span className="text-xs tabular-nums text-slate-400">{count}</span>}
                </button>
              </div>
            );
          })}
        </nav>
      </aside>

      <main className="min-w-0 flex-1">
        {error && (
          <div className="m-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-500">Database error: {error}</div>
        )}
        {taskId != null ? (
          <TaskDetail id={taskId} onBack={() => setTaskId(null)} />
        ) : isTaskNav ? (
          <TasksView filter={nav as TaskFilter} onOpen={setTaskId} />
        ) : nav === "team" ? (
          <MembersView />
        ) : nav === "categories" ? (
          <CategoriesView />
        ) : (
          <SettingsView />
        )}
      </main>
    </div>
  );
}
