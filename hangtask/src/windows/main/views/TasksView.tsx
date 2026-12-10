import { useMemo, useState } from "react";
import { ArrowDownUp, ClipboardList, Plus, Search } from "lucide-react";
import { useAppStore } from "../../../store/useAppStore";
import { PRIORITY_META, STATUS_META } from "../../../lib/meta";
import { deadlineLabel, deadlineTone } from "../../../lib/progress";
import type { Status, TaskView } from "../../../lib/types";
import {
  Button, EmptyState, Input, MemberAvatar, PriorityTag, ProgressBar, ProgressRing, Select,
  StatTile, StatusBadge, TaskIcon,
} from "../../../components/ui";
import { TaskForm } from "../TaskForm";

/** Share of tasks in each status, as one segmented bar with a labelled legend. */
function StatusMix({ views }: { views: TaskView[] }) {
  const parts = (Object.keys(STATUS_META) as Status[])
    .map((s) => ({ s, n: views.filter((v) => v.effectiveStatus === s).length }))
    .filter((p) => p.n > 0);
  return (
    <div className="rounded-xl bg-slate-900/[0.04] px-3 py-2 dark:bg-white/[0.05]">
      <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Tasks by status</div>
      <div className="mt-2 flex h-2 gap-[2px] overflow-hidden rounded-full">
        {parts.map((p) => (
          <div key={p.s} title={`${STATUS_META[p.s].label}: ${p.n}`} style={{ flex: p.n, background: STATUS_META[p.s].color }} />
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
        {parts.map((p) => (
          <span key={p.s} className="flex items-center gap-1">
            <span className="size-1.5 rounded-full" style={{ background: STATUS_META[p.s].color }} />
            {STATUS_META[p.s].label} <b className="font-semibold tabular-nums">{p.n}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

export type TaskFilter = "all" | "active" | "completed" | "overdue";
type Sort = "deadline" | "priority" | "progress" | "title" | "created";

const FILTER_TITLES: Record<TaskFilter, string> = {
  all: "All Tasks",
  active: "Active Tasks",
  completed: "Completed Tasks",
  overdue: "Overdue Tasks",
};

export function matchesFilter(v: TaskView, f: TaskFilter) {
  if (f === "completed") return v.effectiveStatus === "completed";
  if (f === "overdue") return v.effectiveStatus === "overdue";
  if (f === "active") return v.effectiveStatus !== "completed";
  return true;
}

function sortViews(list: TaskView[], sort: Sort) {
  const by: Record<Sort, (a: TaskView, b: TaskView) => number> = {
    deadline: (a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"),
    priority: (a, b) => PRIORITY_META[b.priority].rank - PRIORITY_META[a.priority].rank,
    progress: (a, b) => b.pct - a.pct,
    title: (a, b) => a.title.localeCompare(b.title),
    created: (a, b) => b.created_at.localeCompare(a.created_at),
  };
  return [...list].sort(by[sort]);
}

export function TasksView({ filter, onOpen }: { filter: TaskFilter; onOpen: (id: number) => void }) {
  const views = useAppStore((s) => s.views);
  const members = useAppStore((s) => s.members);
  const assignments = useAppStore((s) => s.assignments);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status | "">("");
  const [sort, setSort] = useState<Sort>("deadline");
  const [creating, setCreating] = useState(false);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortViews(
      views.filter(
        (v) =>
          matchesFilter(v, filter) &&
          (!status || v.effectiveStatus === status) &&
          (!q || v.title.toLowerCase().includes(q) || v.description.toLowerCase().includes(q) || v.category?.name.toLowerCase().includes(q)),
      ),
      sort,
    );
  }, [views, filter, query, status, sort]);

  const scoped = views.filter((v) => matchesFilter(v, filter));

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between gap-4 px-7 pt-6 pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">{FILTER_TITLES[filter]}</h1>
          <p className="text-sm text-slate-500">{scoped.length} task{scoped.length === 1 ? "" : "s"}</p>
        </div>
        <Button variant="primary" onClick={() => setCreating(true)}><Plus size={16} /> New task</Button>
      </header>

      {filter === "all" && views.length > 0 && (
        <div className="grid grid-cols-[repeat(4,minmax(0,1fr))_1.6fr] gap-3 px-7 pb-4">
          <StatTile label="Total" value={views.length} />
          <StatTile label="Active" value={views.filter((v) => v.effectiveStatus !== "completed").length} tone={STATUS_META.in_progress.color} />
          <StatTile label="Completed" value={views.filter((v) => v.effectiveStatus === "completed").length} tone={STATUS_META.completed.color} />
          <StatTile label="Overdue" value={views.filter((v) => v.effectiveStatus === "overdue").length} tone={STATUS_META.overdue.color} />
          <StatusMix views={views} />
        </div>
      )}

      <div className="flex items-center gap-2 px-7 pb-3">
        <div className="relative w-72">
          <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 z-10 -translate-y-1/2 text-slate-400" />
          <Input className="pl-8" placeholder="Search tasks…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="w-40">
          <Select value={status} onChange={(e) => setStatus(e.target.value as Status | "")}>
            <option value="">All statuses</option>
            {(Object.keys(STATUS_META) as Status[]).map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
          </Select>
        </div>
        <div className="flex w-40 items-center gap-1.5">
          <ArrowDownUp size={14} className="shrink-0 text-slate-400" />
          <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="deadline">Deadline</option>
            <option value="priority">Priority</option>
            <option value="progress">Progress</option>
            <option value="title">Name</option>
            <option value="created">Newest</option>
          </Select>
        </div>
      </div>

      <div className="thin-scroll flex-1 overflow-y-auto px-7 pb-6">
        {list.length === 0 ? (
          <EmptyState
            icon={<ClipboardList size={20} />}
            title={views.length ? "No tasks match" : "No tasks yet"}
            hint={views.length ? "Try another search or filter." : "Create your first task and it will hang on your desktop."}
            action={!views.length && <Button variant="primary" className="mt-2" onClick={() => setCreating(true)}><Plus size={15} /> New task</Button>}
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-white/[0.07] dark:bg-white/[0.02]">
            <div className="grid grid-cols-[minmax(0,2.4fr)_1.1fr_0.9fr_1fr_1.3fr_0.9fr] gap-3 border-b border-slate-200/80 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.07]">
              <span>Task</span><span>Status</span><span>Priority</span><span>Deadline</span><span>Progress</span><span>Team</span>
            </div>
            {list.map((v) => {
              const team = members.filter((m) => assignments.some((a) => a.task_id === v.id && a.member_id === m.id));
              return (
                <button
                  key={v.id}
                  onClick={() => onOpen(v.id)}
                  className="grid w-full grid-cols-[minmax(0,2.4fr)_1.1fr_0.9fr_1fr_1.3fr_0.9fr] items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-left text-sm transition last:border-0 hover:bg-slate-50 dark:border-white/[0.04] dark:hover:bg-white/[0.03]"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <ProgressRing pct={v.pct} size={34} stroke={2.5} color={v.accent}><TaskIcon task={v} size={26} /></ProgressRing>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{v.title}</span>
                      <span className="block truncate text-xs text-slate-500">
                        {v.category?.name ?? "Uncategorized"}{v.total ? ` · ${v.done}/${v.total} subtasks` : ""}
                      </span>
                    </span>
                  </span>
                  <span><StatusBadge status={v.effectiveStatus} /></span>
                  <span><PriorityTag priority={v.priority} /></span>
                  <span className="text-xs font-medium" style={{ color: deadlineTone(v.deadline, v.effectiveStatus) }}>
                    {deadlineLabel(v.deadline, v.effectiveStatus)}
                  </span>
                  <span className="flex items-center gap-2">
                    <ProgressBar pct={v.pct} color={v.accent} className="flex-1" />
                    <span className="w-9 text-right text-xs tabular-nums text-slate-500">{v.pct}%</span>
                  </span>
                  <span className="flex -space-x-1.5">
                    {team.slice(0, 4).map((m) => <MemberAvatar key={m.id} member={m} size={24} ring />)}
                    {team.length > 4 && <span className="pl-2.5 text-xs text-slate-500">+{team.length - 4}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {creating && <TaskForm onClose={() => setCreating(false)} onSaved={onOpen} />}
    </div>
  );
}
