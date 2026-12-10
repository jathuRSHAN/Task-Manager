import { useEffect, useMemo, useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import {
  AlertTriangle, CalendarCheck, CalendarClock, CalendarDays, Check, ChevronDown, File, FileArchive,
  FileCode, FileImage, FileSpreadsheet, FileText, Folder, FolderOpen, FolderPlus, FilePlus, Link2Off,
  Plus, Presentation, Search, Trash2, Users, X,
} from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { EDITABLE_STATUSES, STATUS_META } from "../lib/meta";
import {
  daysUntil, deadlineLabel, deadlineTone, formatDate, subtaskPct, subtaskStatus,
} from "../lib/progress";
import {
  addLinks, createSubtask, deleteSubtask, removeLink, updateLink, updateSubtask,
} from "../lib/repo";
import {
  checkPaths, confirmAction, fileExt, fileName, openPath, revealPath, withModal,
} from "../lib/platform";
import type { LinkedPath, Member, Status, Subtask, TaskView } from "../lib/types";
import { CompletionDonut, StatusBreakdown, WorkloadChart, type Workload } from "./charts";
import {
  cx, EmptyState, IconButton, Input, MemberAvatar, ProgressBar, Select, StatTile, StatusBadge,
} from "./ui";

function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200/70 bg-white/60 p-3 dark:border-white/[0.07] dark:bg-white/[0.03]">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

// ---------------- Overview ----------------

export function DeadlineInfo({ view }: { view: TaskView }) {
  const done = view.effectiveStatus === "completed";
  const late = view.effectiveStatus === "overdue";
  const tone = deadlineTone(view.deadline, view.effectiveStatus);
  return (
    <div className="space-y-2">
      {late && (
        <div className="flex items-center gap-2 rounded-lg bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-500">
          <AlertTriangle size={14} /> Overdue by {-(daysUntil(view.deadline) ?? 0)} day(s)
        </div>
      )}
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <div className="flex items-center gap-1 text-slate-500"><CalendarDays size={11} /> Start</div>
          <div className="mt-0.5 font-medium">{formatDate(view.start_date)}</div>
        </div>
        <div>
          <div className="flex items-center gap-1 text-slate-500"><CalendarClock size={11} /> Deadline</div>
          <div className="mt-0.5 font-medium">{formatDate(view.deadline)}</div>
        </div>
        <div>
          <div className="flex items-center gap-1 text-slate-500">
            {done ? <CalendarCheck size={11} /> : <CalendarClock size={11} />} {done ? "Finished" : "Remaining"}
          </div>
          <div className="mt-0.5 font-semibold" style={{ color: tone }}>
            {done ? formatDate(view.completed_at) : deadlineLabel(view.deadline, view.effectiveStatus)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function OverviewPanel({ view, wide }: { view: TaskView; wide?: boolean }) {
  return (
    <div className={cx("grid gap-3", wide && "md:grid-cols-2")}>
      <Section title="Overall progress" right={<StatusBadge status={view.effectiveStatus} small />}>
        <div className="mb-1 flex items-end justify-between">
          <span className="font-display text-2xl font-semibold tabular-nums">{view.pct}%</span>
          <span className="text-[11px] text-slate-500">
            {view.total ? `${view.done} of ${view.total} subtasks` : "Manual progress"}
          </span>
        </div>
        <ProgressBar pct={view.pct} color={view.accent} className="h-2" />
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          <StatTile label="Total" value={view.total} />
          <StatTile label="Done" value={view.done} tone={STATUS_META.completed.color} />
          <StatTile label="Pending" value={view.pending} tone="#6366f1" />
          <StatTile label="Late" value={view.overdue} tone={STATUS_META.overdue.color} />
        </div>
      </Section>
      <Section title="Deadline">
        <DeadlineInfo view={view} />
      </Section>
      <Section title="Completion">
        <CompletionDonut view={view} />
      </Section>
      <Section title="Subtasks by status">
        <StatusBreakdown view={view} />
      </Section>
      {view.description && (
        <Section title="Description">
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-slate-300">{view.description}</p>
        </Section>
      )}
    </div>
  );
}

// ---------------- Subtasks ----------------

function SubtaskRow({ sub, members, taskId }: { sub: Subtask; members: Member[]; taskId: number }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(sub.title);
  const status = subtaskStatus(sub);
  const assignee = members.find((m) => m.id === sub.assignee_id);
  const done = sub.status === "completed";
  useEffect(() => setTitle(sub.title), [sub.title]);

  const save = (patch: Parameters<typeof updateSubtask>[2]) => updateSubtask(sub.id, taskId, patch);

  return (
    <li className="rounded-lg transition hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04]">
      <div className="flex items-center gap-2 px-1.5 py-1.5">
        <button
          onClick={() => save({ status: done ? "in_progress" : "completed" })}
          className={cx(
            "grid size-4 shrink-0 place-items-center rounded-full border-[1.5px] transition",
            done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-400 hover:border-emerald-500",
          )}
          title={done ? "Mark as not done" : "Mark as completed"}
        >
          {done && <Check size={10} strokeWidth={3} />}
        </button>
        <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(!open)}>
          <div className={cx("truncate text-xs font-medium", done && "text-slate-400 line-through")}>{sub.title}</div>
          <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500">
            <span className="flex items-center gap-1">
              <span className="size-1.5 rounded-full" style={{ background: STATUS_META[status].color }} />
              {STATUS_META[status].label}
            </span>
            {!done && sub.progress > 0 && <span className="tabular-nums">{sub.progress}%</span>}
            {sub.deadline && (
              <span style={{ color: deadlineTone(sub.deadline, sub.status) }}>{deadlineLabel(sub.deadline, sub.status, true)}</span>
            )}
          </div>
        </button>
        {assignee && <MemberAvatar member={assignee} size={20} />}
        <ChevronDown size={13} className={cx("shrink-0 text-slate-400 transition", open && "rotate-180")} />
      </div>
      {open && (
        <div className="grid grid-cols-2 gap-2 px-1.5 pb-2.5 pl-7">
          <Input
            className="col-span-2 !py-1 text-xs"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() && title !== sub.title && save({ title: title.trim() })}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          />
          <Select className="!py-1 text-xs" value={sub.status} onChange={(e) => save({ status: e.target.value as Status })}>
            {EDITABLE_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
          </Select>
          <Select
            className="!py-1 text-xs"
            value={sub.assignee_id ?? ""}
            onChange={(e) => save({ assignee_id: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">Unassigned</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </Select>
          <Input
            type="date" className="!py-1 text-xs" value={sub.deadline ?? ""}
            onChange={(e) => save({ deadline: e.target.value || null })}
          />
          <div className="flex items-center gap-2">
            <input
              type="range" min={0} max={100} step={5} value={subtaskPct(sub)} disabled={done}
              className="h-1 flex-1 accent-indigo-500"
              onChange={(e) => {
                const p = Number(e.target.value);
                save({ progress: p, ...(p > 0 && sub.status === "not_started" ? { status: "in_progress" as Status } : {}) });
              }}
            />
            <span className="w-8 text-right text-[10px] tabular-nums text-slate-500">{subtaskPct(sub)}%</span>
          </div>
          <button
            className="col-span-2 flex items-center gap-1 justify-self-end text-[11px] text-red-500 hover:underline"
            onClick={async () => (await confirmAction(`Delete subtask "${sub.title}"?`)) && deleteSubtask(sub.id, taskId)}
          >
            <Trash2 size={11} /> Delete subtask
          </button>
        </div>
      )}
    </li>
  );
}

export function SubtasksPanel({ view }: { view: TaskView }) {
  const members = useAppStore((s) => s.members);
  const [draft, setDraft] = useState("");
  const groups = useMemo(() => {
    const g = { overdue: [] as Subtask[], pending: [] as Subtask[], completed: [] as Subtask[] };
    for (const s of view.subtasks) {
      const st = subtaskStatus(s);
      (st === "overdue" ? g.overdue : st === "completed" ? g.completed : g.pending).push(s);
    }
    return g;
  }, [view.subtasks]);

  const add = async () => {
    if (!draft.trim()) return;
    await createSubtask(view.id, { title: draft.trim() });
    setDraft("");
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          placeholder="Add a subtask and press Enter…"
          className="text-xs"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
        />
        <IconButton onClick={add} className="!size-8 shrink-0 bg-indigo-500 !text-white hover:!bg-indigo-400" title="Add subtask">
          <Plus size={15} />
        </IconButton>
      </div>
      {view.total === 0 && (
        <EmptyState icon={<Check size={18} />} title="No subtasks yet" hint="Break the task into steps. Progress is calculated from them automatically." />
      )}
      {(
        [
          ["Overdue", groups.overdue, STATUS_META.overdue.color],
          ["Pending", groups.pending, "#6366f1"],
          ["Completed", groups.completed, STATUS_META.completed.color],
        ] as const
      ).map(([label, list, color]) =>
        list.length ? (
          <div key={label}>
            <div className="mb-1 flex items-center gap-1.5 px-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <span className="size-1.5 rounded-full" style={{ background: color }} />
              {label} <span className="font-normal">({list.length})</span>
            </div>
            <ul>{list.map((s) => <SubtaskRow key={s.id} sub={s} members={members} taskId={view.id} />)}</ul>
          </div>
        ) : null,
      )}
    </div>
  );
}

// ---------------- Team ----------------

export function useTaskTeam(view: TaskView): Workload[] {
  const members = useAppStore((s) => s.members);
  const assignments = useAppStore((s) => s.assignments);
  return useMemo(() => {
    const ids = new Set(assignments.filter((a) => a.task_id === view.id).map((a) => a.member_id));
    for (const s of view.subtasks) if (s.assignee_id) ids.add(s.assignee_id);
    return members
      .filter((m) => ids.has(m.id))
      .map((member) => {
        const mine = view.subtasks.filter((s) => s.assignee_id === member.id);
        return { member, assigned: mine.length, done: mine.filter((s) => s.status === "completed").length };
      });
  }, [members, assignments, view]);
}

const MEMBER_STATUS = {
  available: { label: "Available", color: "#10b981" },
  busy: { label: "Busy", color: "#f59e0b" },
  away: { label: "Away", color: "#94a3b8" },
};

export function TeamPanel({ view }: { view: TaskView }) {
  const team = useTaskTeam(view);
  if (!team.length)
    return (
      <EmptyState
        icon={<Users size={18} />}
        title="No team members on this task"
        hint="Assign members to the task or its subtasks from the dashboard."
      />
    );
  return (
    <div className="space-y-3">
      <ul className="space-y-1.5">
        {team.map(({ member, assigned, done }) => {
          const current = view.subtasks.find((s) => s.assignee_id === member.id && s.status === "in_progress");
          const ms = MEMBER_STATUS[member.status] ?? MEMBER_STATUS.available;
          return (
            <li key={member.id} className="flex items-center gap-2.5 rounded-xl bg-slate-900/[0.03] p-2 dark:bg-white/[0.04]">
              <div className="relative">
                <MemberAvatar member={member} size={32} />
                <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-white dark:ring-[#151922]" style={{ background: ms.color }} title={ms.label} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-1.5">
                  <span className="truncate text-xs font-semibold">{member.name}</span>
                  {member.role && <span className="truncate text-[10px] text-slate-500">{member.role}</span>}
                </div>
                <div className="truncate text-[10px] text-slate-500">
                  {current ? <>Working on <span className="text-slate-700 dark:text-slate-300">{current.title}</span></> : ms.label}
                </div>
              </div>
              <div className="text-right text-[10px] leading-tight text-slate-500">
                <div><span className="font-semibold text-slate-900 tabular-nums dark:text-white">{done}</span>/{assigned} done</div>
                <ProgressBar pct={assigned ? (done / assigned) * 100 : 0} color={STATUS_META.completed.color} className="mt-1 w-14 !h-1" />
              </div>
            </li>
          );
        })}
      </ul>
      {team.some((t) => t.assigned > 0) && (
        <Section title="Workload">
          <WorkloadChart rows={team.filter((t) => t.assigned > 0)} />
        </Section>
      )}
    </div>
  );
}

// ---------------- Files ----------------

const EXT_ICONS: [RegExp, typeof File, string][] = [
  [/^pdf$/, FileText, "#ef4444"],
  [/^(docx?|odt|rtf|txt|md)$/, FileText, "#3b82f6"],
  [/^(xlsx?|csv|ods)$/, FileSpreadsheet, "#10b981"],
  [/^(pptx?|odp|key)$/, Presentation, "#f97316"],
  [/^(png|jpe?g|gif|svg|webp|bmp|psd|ai|fig)$/, FileImage, "#a855f7"],
  [/^(zip|rar|7z|tar|gz)$/, FileArchive, "#f59e0b"],
  [/^(js|ts|tsx|jsx|py|java|cs|cpp|c|html|css|json|sql|rs|php|go)$/, FileCode, "#14b8a6"],
];

export function FileTypeIcon({ link, size = 16 }: { link: LinkedPath; size?: number }) {
  if (link.kind === "folder") return <Folder size={size} className="text-amber-500" fill="currentColor" fillOpacity={0.2} />;
  const ext = fileExt(link.path);
  const hit = EXT_ICONS.find(([re]) => re.test(ext));
  const Icon = hit?.[1] ?? File;
  return <Icon size={size} style={{ color: hit?.[2] ?? "#94a3b8" }} />;
}

export function FilesPanel({ view }: { view: TaskView }) {
  const allLinks = useAppStore((s) => s.links);
  const links = useMemo(() => allLinks.filter((l) => l.task_id === view.id), [allLinks, view.id]);
  const [exists, setExists] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const refresh = () =>
    checkPaths(links.map((l) => l.path)).then((r) =>
      setExists(Object.fromEntries(links.map((l, i) => [l.path, r[i]]))),
    );
  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [links]);

  const pick = async (kind: LinkedPath["kind"]) => {
    const res = await withModal(() =>
      openDialog({ directory: kind === "folder", multiple: true, title: kind === "folder" ? "Link folders" : "Link documents" }),
    );
    const paths = Array.isArray(res) ? res : res ? [res] : [];
    if (paths.length) await addLinks(view.id, kind, paths);
  };

  const relocate = async (link: LinkedPath) => {
    const res = await withModal(() =>
      openDialog({ directory: link.kind === "folder", multiple: false, title: `Locate ${fileName(link.path)}` }),
    );
    if (typeof res === "string") await updateLink(link, { path: res });
  };

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(String(e));
      refresh();
    }
  };

  const folders = links.filter((l) => l.kind === "folder");
  const docs = links.filter((l) => l.kind === "document");

  const row = (l: LinkedPath) => {
    const missing = exists[l.path] === false;
    return (
      <li key={`${l.kind}-${l.id}`} className="group flex items-center gap-2 rounded-lg px-1.5 py-1.5 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05]">
        <button
          className={cx("flex min-w-0 flex-1 items-center gap-2 text-left", missing && "opacity-60")}
          onClick={() => !missing && run(() => openPath(l.path))}
          title={missing ? "This path no longer exists" : `Open ${l.path}`}
        >
          <FileTypeIcon link={l} />
          <span className="min-w-0">
            <span className="block truncate text-xs font-medium">{l.label || fileName(l.path)}</span>
            <span className="block truncate text-[10px] text-slate-500">{l.path}</span>
          </span>
        </button>
        {missing ? (
          <button
            onClick={() => relocate(l)}
            className="flex shrink-0 items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400"
            title="File was moved or deleted — locate it"
          >
            <Link2Off size={10} /> Locate
          </button>
        ) : (
          <IconButton className="!size-6 opacity-0 group-hover:opacity-100" title="Show in File Explorer" onClick={() => run(() => revealPath(l.path))}>
            {l.kind === "folder" ? <FolderOpen size={13} /> : <Search size={13} />}
          </IconButton>
        )}
        <IconButton className="!size-6 opacity-0 group-hover:opacity-100" title="Remove link (file is not deleted)" onClick={() => removeLink(l)}>
          <X size={13} />
        </IconButton>
      </li>
    );
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => pick("folder")} className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2 text-xs font-medium text-slate-600 transition hover:border-indigo-400 hover:text-indigo-500 dark:border-white/15 dark:text-slate-300">
          <FolderPlus size={14} /> Link folder
        </button>
        <button onClick={() => pick("document")} className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2 text-xs font-medium text-slate-600 transition hover:border-indigo-400 hover:text-indigo-500 dark:border-white/15 dark:text-slate-300">
          <FilePlus size={14} /> Link document
        </button>
      </div>
      {error && <p className="rounded-lg bg-red-500/10 px-2 py-1.5 text-[11px] text-red-500">{error}</p>}
      {!links.length && (
        <EmptyState icon={<Folder size={18} />} title="No linked files" hint="Link project folders and documents. Only their paths are saved; nothing is copied." />
      )}
      {folders.length > 0 && (
        <Section title={`Folders (${folders.length})`}><ul>{folders.map(row)}</ul></Section>
      )}
      {docs.length > 0 && (
        <Section title={`Documents (${docs.length})`}><ul>{docs.map(row)}</ul></Section>
      )}
    </div>
  );
}
