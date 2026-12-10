import {
  Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { STATUS_META } from "../lib/meta";
import { subtaskStatus } from "../lib/progress";
import type { Member, Status, TaskView } from "../lib/types";

const DONE = STATUS_META.completed.color;
const PENDING = "#6366f1";
const LATE = STATUS_META.overdue.color;

const tooltipStyle = {
  contentStyle: {
    background: "rgb(15 23 42 / 0.92)",
    border: "1px solid rgb(255 255 255 / 0.1)",
    borderRadius: 8,
    fontSize: 11,
    color: "#e2e8f0",
    padding: "4px 8px",
  },
  itemStyle: { color: "#e2e8f0", padding: 0 },
  labelStyle: { color: "#94a3b8" },
  cursor: { fill: "rgb(148 163 184 / 0.12)" },
};

function Legend({ items }: { items: { label: string; color: string; value?: number }[] }) {
  return (
    <ul className="space-y-1 text-[11px]">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <span className="size-2 rounded-sm" style={{ background: i.color }} />
          <span className="flex-1">{i.label}</span>
          {i.value != null && <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{i.value}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Completion donut: completed vs pending vs overdue subtasks, % in the middle. */
export function CompletionDonut({ view, size = 92 }: { view: TaskView; size?: number }) {
  const pendingOnTime = view.pending - view.overdue;
  const data = [
    { name: "Completed", value: view.done, color: DONE },
    { name: "Pending", value: pendingOnTime, color: PENDING },
    { name: "Overdue", value: view.overdue, color: LATE },
  ];
  const empty = view.total === 0;
  return (
    <div className="flex items-center gap-3">
      <div className="relative" style={{ width: size, height: size }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={empty ? [{ name: "No subtasks", value: 1, color: "rgb(148 163 184 / 0.25)" }] : data.filter((d) => d.value > 0)}
              dataKey="value" innerRadius="72%" outerRadius="100%" startAngle={90} endAngle={-270}
              paddingAngle={empty ? 0 : 3} cornerRadius={4} stroke="none" isAnimationActive={false}
            >
              {(empty ? [{ color: "rgb(148 163 184 / 0.25)" }] : data.filter((d) => d.value > 0)).map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
            </Pie>
            {!empty && <Tooltip {...tooltipStyle} />}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-center leading-none">
            <div className="font-display text-lg font-semibold tabular-nums">{view.pct}%</div>
            <div className="mt-0.5 text-[9px] uppercase tracking-wide text-slate-500">done</div>
          </div>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <Legend items={data.map((d) => ({ label: d.name, color: d.color, value: d.value }))} />
      </div>
    </div>
  );
}

/** Subtask counts by (effective) status. */
export function StatusBreakdown({ view, height = 110 }: { view: TaskView; height?: number }) {
  const counts = new Map<Status, number>();
  for (const s of view.subtasks) {
    const st = subtaskStatus(s);
    counts.set(st, (counts.get(st) ?? 0) + 1);
  }
  const data = (Object.keys(STATUS_META) as Status[])
    .filter((s) => counts.get(s))
    .map((s) => ({ name: STATUS_META[s].label, value: counts.get(s)!, color: STATUS_META[s].color }));
  if (!data.length) return <p className="py-3 text-center text-xs text-slate-500">Add subtasks to see the breakdown.</p>;
  return (
    <ResponsiveContainer width="100%" height={Math.min(height, 22 * data.length + 10)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }} barCategoryGap={4}>
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis type="category" dataKey="name" width={84} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#94a3b8" }} />
        <Tooltip {...tooltipStyle} formatter={(v) => [v, "Subtasks"]} />
        <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false} label={{ position: "right", fontSize: 10, fill: "#94a3b8" }}>
          {data.map((d) => <Cell key={d.name} fill={d.color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export interface Workload {
  member: Member;
  assigned: number;
  done: number;
}

/** Completed vs pending subtasks per team member (stacked). */
export function WorkloadChart({ rows, height }: { rows: Workload[]; height?: number }) {
  if (!rows.length) return null;
  const data = rows.map((r) => ({
    name: r.member.name.split(" ")[0],
    Completed: r.done,
    Pending: r.assigned - r.done,
  }));
  return (
    <div>
      <ResponsiveContainer width="100%" height={height ?? Math.max(60, rows.length * 24 + 10)}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }} barCategoryGap={5}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="name" width={64} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#94a3b8" }} />
          <Tooltip {...tooltipStyle} />
          <Bar dataKey="Completed" stackId="w" fill={DONE} maxBarSize={12} isAnimationActive={false} />
          <Bar dataKey="Pending" stackId="w" fill={PENDING} radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
      <div className="mt-1 flex justify-end gap-3 text-[10px] text-slate-500">
        <span className="flex items-center gap-1"><span className="size-2 rounded-sm" style={{ background: DONE }} />Completed</span>
        <span className="flex items-center gap-1"><span className="size-2 rounded-sm" style={{ background: PENDING }} />Pending</span>
      </div>
    </div>
  );
}
