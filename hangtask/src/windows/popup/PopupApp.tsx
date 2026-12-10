import { useEffect, useRef, useState } from "react";
import { emit, listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { FolderOpen, LayoutGrid, ListChecks, Maximize2, Users, X } from "lucide-react";
import { startSync, useAppStore, useTaskView } from "../../store/useAppStore";
import { applyTheme, modalState, openMainWindow } from "../../lib/platform";
import { FilesPanel, OverviewPanel, SubtasksPanel, TeamPanel } from "../../components/TaskPanels";
import { cx, IconButton, ProgressRing, TaskIcon } from "../../components/ui";

const win = getCurrentWindow();

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "subtasks", label: "Subtasks", icon: ListChecks },
  { id: "team", label: "Team", icon: Users },
  { id: "files", label: "Files", icon: FolderOpen },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function PopupApp() {
  const [taskId, setTaskId] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [openKey, setOpenKey] = useState(0);
  const view = useTaskView(taskId);
  const theme = useAppStore((s) => s.settings.theme);
  const taskRef = useRef<number | null>(null);
  taskRef.current = taskId;

  const close = () => {
    win.hide();
    if (taskRef.current != null) emit("popup-closed", { taskId: taskRef.current, at: Date.now() });
  };

  useEffect(() => {
    const unsubs = [
      startSync(),
      listen<{ taskId: number }>("show-task", (e) => {
        setTaskId(e.payload.taskId);
        setTab("overview");
        setOpenKey((k) => k + 1);
      }),
      // Clicking anywhere outside the popup closes it.
      win.onFocusChanged(({ payload: focused }) => {
        if (!focused && modalState.open === 0) close();
      }),
    ];
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      unsubs.forEach((p) => p.then((f) => f()));
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => applyTheme(theme), [theme]);

  // The task was deleted elsewhere.
  useEffect(() => {
    if (taskId != null && useAppStore.getState().loaded && !view) win.hide();
  }, [view, taskId]);

  if (!view) return null;

  return (
    <div className="h-full p-1.5">
      <div
        key={openKey}
        className="pop-in flex h-full flex-col overflow-hidden rounded-2xl border border-white/60 bg-white/95 text-slate-900 shadow-[0_10px_30px_-6px_rgb(0_0_0/0.45)] dark:border-white/10 dark:bg-[#141821]/[0.97] dark:text-slate-100"
      >
        {/* Header */}
        <div className="relative px-3.5 pt-3 pb-2.5">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-25" style={{ background: `linear-gradient(to bottom, ${view.accent}, transparent)` }} />
          <div className="relative flex items-start gap-2.5">
            <ProgressRing pct={view.pct} size={42} stroke={3} color={view.accent}>
              <TaskIcon task={view} size={32} />
            </ProgressRing>
            <div className="min-w-0 flex-1 pt-0.5">
              <h1 className="truncate font-display text-[15px] leading-tight font-semibold" title={view.title}>{view.title}</h1>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                {view.category && (
                  <span className="flex items-center gap-1">
                    <span className="size-1.5 rounded-full" style={{ background: view.category.color }} />
                    {view.category.name}
                  </span>
                )}
                {view.category && <span>·</span>}
                <span className="tabular-nums">{view.pct}% complete</span>
              </div>
            </div>
            <IconButton title="Open in dashboard" onClick={() => { close(); openMainWindow(view.id); }}>
              <Maximize2 size={14} />
            </IconButton>
            <IconButton title="Close (Esc)" onClick={close}>
              <X size={15} />
            </IconButton>
          </div>
        </div>

        {/* Tabs */}
        <div className="mx-3 flex gap-0.5 rounded-lg bg-slate-900/[0.05] p-0.5 dark:bg-white/[0.06]">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cx(
                "flex flex-1 items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition",
                tab === t.id
                  ? "bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200",
              )}
            >
              <t.icon size={12} />
              {t.label}
              {t.id === "subtasks" && view.overdue > 0 && <span className="size-1.5 rounded-full bg-red-500" />}
            </button>
          ))}
        </div>

        <div className="thin-scroll flex-1 overflow-y-auto px-3 pt-2.5 pb-3">
          {tab === "overview" && <OverviewPanel view={view} />}
          {tab === "subtasks" && <SubtasksPanel view={view} />}
          {tab === "team" && <TeamPanel view={view} />}
          {tab === "files" && <FilesPanel view={view} />}
        </div>
      </div>
    </div>
  );
}
