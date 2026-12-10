import { useState } from "react";
import { ArrowLeft, FolderOpen, ListChecks, Pencil, Pin, PinOff, Trash2, Users } from "lucide-react";
import { useTaskView } from "../../../store/useAppStore";
import { deleteTask, updateTask } from "../../../lib/repo";
import { confirmAction } from "../../../lib/platform";
import { FilesPanel, OverviewPanel, SubtasksPanel, TeamPanel } from "../../../components/TaskPanels";
import { Button, cx, PriorityTag, ProgressRing, StatusBadge, TaskIcon } from "../../../components/ui";
import { TaskForm } from "../TaskForm";

const TABS = [
  { id: "subtasks", label: "Subtasks", icon: ListChecks },
  { id: "team", label: "Team", icon: Users },
  { id: "files", label: "Files & Folders", icon: FolderOpen },
] as const;

export function TaskDetail({ id, onBack }: { id: number; onBack: () => void }) {
  const view = useTaskView(id);
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("subtasks");

  if (!view)
    return (
      <div className="p-8 text-sm text-slate-500">
        This task no longer exists. <button className="text-indigo-500 underline" onClick={onBack}>Back to tasks</button>
      </div>
    );

  return (
    <div className="flex h-full flex-col">
      <header className="relative px-7 pt-5 pb-4">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-[0.12]" style={{ background: `linear-gradient(to bottom, ${view.accent}, transparent)` }} />
        <button onClick={onBack} className="relative mb-3 flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white">
          <ArrowLeft size={13} /> All tasks
        </button>
        <div className="relative flex items-center gap-4">
          <ProgressRing pct={view.pct} size={58} stroke={3.5} color={view.accent}><TaskIcon task={view} size={44} /></ProgressRing>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-2xl font-semibold">{view.title}</h1>
            <div className="mt-1 flex items-center gap-3 text-sm">
              <StatusBadge status={view.effectiveStatus} />
              <PriorityTag priority={view.priority} />
              {view.category && (
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="size-2 rounded-full" style={{ background: view.category.color }} /> {view.category.name}
                </span>
              )}
            </div>
          </div>
          <Button
            variant="soft"
            title={view.show_on_desktop ? "Stop hanging this task on the desktop" : "Hang this task on the desktop"}
            onClick={() => updateTask(view.id, { show_on_desktop: view.show_on_desktop ? 0 : 1 })}
          >
            {view.show_on_desktop ? <PinOff size={15} /> : <Pin size={15} />}
            {view.show_on_desktop ? "Unhang" : "Hang"}
          </Button>
          <Button variant="soft" onClick={() => setEditing(true)}><Pencil size={15} /> Edit</Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (await confirmAction(`Delete "${view.title}" with all its subtasks and links?\nLinked files on disk are not touched.`)) {
                await deleteTask(view.id);
                onBack();
              }
            }}
          >
            <Trash2 size={15} />
          </Button>
        </div>
      </header>

      <div className="thin-scroll grid flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-5 overflow-y-auto px-7 pb-6">
        <div><OverviewPanel view={view} /></div>
        <div className="min-w-0">
          <div className="mb-3 flex gap-1 rounded-xl bg-slate-900/[0.05] p-1 dark:bg-white/[0.05]">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cx(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition",
                  tab === t.id ? "bg-white shadow-sm dark:bg-white/15" : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200",
                )}
              >
                <t.icon size={13} /> {t.label}
              </button>
            ))}
          </div>
          {tab === "subtasks" && <SubtasksPanel view={view} />}
          {tab === "team" && <TeamPanel view={view} />}
          {tab === "files" && <FilesPanel view={view} />}
        </div>
      </div>

      {editing && <TaskForm task={view} onClose={() => setEditing(false)} />}
    </div>
  );
}
