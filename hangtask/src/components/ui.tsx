import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { createElement } from "react";
import {
  Briefcase, BookOpen, Camera, Code2, Globe, GraduationCap, Heart, Home, Megaphone,
  Music, Palette, PenTool, Rocket, ShoppingCart, Smartphone, Star, type LucideIcon,
} from "lucide-react";
import { PRIORITY_META, STATUS_META } from "../lib/meta";
import type { Member, Priority, Status, TaskView } from "../lib/types";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const TASK_ICONS: Record<string, LucideIcon> = {
  globe: Globe, code: Code2, smartphone: Smartphone, megaphone: Megaphone,
  graduation: GraduationCap, briefcase: Briefcase, rocket: Rocket, palette: Palette,
  pen: PenTool, book: BookOpen, cart: ShoppingCart, camera: Camera, music: Music,
  home: Home, heart: Heart, star: Star,
};

/** Circular progress ring; children render in the middle. */
export function ProgressRing({
  pct, size = 40, stroke = 3, color, track = "rgb(148 163 184 / 0.25)", children,
}: {
  pct: number; size?: number; stroke?: number; color: string; track?: string; children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)}
          style={{ transition: "stroke-dashoffset 600ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function TaskIcon({ task, size = 28 }: { task: Pick<TaskView, "title" | "icon_type" | "icon_value" | "accent">; size?: number }) {
  const style = { width: size, height: size, background: task.accent };
  if (task.icon_type === "image" && task.icon_value) {
    return <img src={task.icon_value} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  if (task.icon_type === "icon" && task.icon_value && TASK_ICONS[task.icon_value]) {
    return (
      <div className="grid shrink-0 place-items-center rounded-full text-white" style={style}>
        {createElement(TASK_ICONS[task.icon_value], { size: size * 0.55, strokeWidth: 2.2 })}
      </div>
    );
  }
  return (
    <div
      className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{ ...style, fontSize: size * 0.45 }}
    >
      {(task.title.trim()[0] ?? "?").toUpperCase()}
    </div>
  );
}

export function MemberAvatar({ member, size = 26, ring }: { member: Member; size?: number; ring?: boolean }) {
  const initials = member.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  return member.avatar ? (
    <img
      src={member.avatar} alt={member.name} title={member.name}
      className={cx("shrink-0 rounded-full object-cover", ring && "ring-2 ring-white dark:ring-slate-900")}
      style={{ width: size, height: size }}
    />
  ) : (
    <div
      title={member.name}
      className={cx("grid shrink-0 place-items-center rounded-full font-semibold text-white", ring && "ring-2 ring-white dark:ring-slate-900")}
      style={{ width: size, height: size, background: member.color, fontSize: size * 0.38 }}
    >
      {initials}
    </div>
  );
}

export function StatusBadge({ status, small }: { status: Status; small?: boolean }) {
  const m = STATUS_META[status];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap",
        small ? "px-1.5 py-px text-[10px]" : "px-2 py-0.5 text-xs",
      )}
      style={{ background: `${m.color}22`, color: m.color }}
    >
      <span className="size-1.5 rounded-full" style={{ background: m.color }} />
      {m.label}
    </span>
  );
}

export function PriorityTag({ priority }: { priority: Priority }) {
  const m = PRIORITY_META[priority];
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: m.color }}>
      <span className="flex gap-px">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="w-[3px] rounded-sm" style={{ height: 4 + i * 2, background: i <= m.rank ? m.color : "rgb(148 163 184 / 0.3)", alignSelf: "flex-end" }} />
        ))}
      </span>
      {m.label}
    </span>
  );
}

export function Button({
  variant = "ghost", className, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "soft" }) {
  return (
    <button
      {...rest}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:opacity-40",
        variant === "primary" && "bg-indigo-500 text-white shadow-sm shadow-indigo-500/30 hover:bg-indigo-400",
        variant === "ghost" && "text-slate-600 hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/10",
        variant === "soft" && "bg-slate-900/5 text-slate-700 hover:bg-slate-900/10 dark:bg-white/8 dark:text-slate-200 dark:hover:bg-white/15",
        variant === "danger" && "text-red-500 hover:bg-red-500/10",
        className,
      )}
    />
  );
}

export function IconButton({ className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={cx(
        "grid size-7 place-items-center rounded-md text-slate-500 transition hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white",
        className,
      )}
    />
  );
}

const fieldCls =
  "w-full rounded-lg border border-slate-300/70 bg-white px-2.5 py-1.5 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 dark:border-white/10 dark:bg-white/5 dark:text-slate-100";

export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => (
  <input {...p} className={cx(fieldCls, className)} />
);

export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...p} className={cx(fieldCls, "pr-7 dark:[&>option]:bg-slate-800", className)} />
);

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
      {children}
    </label>
  );
}

export function StatTile({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="rounded-xl bg-slate-900/[0.04] px-2.5 py-2 dark:bg-white/[0.05]">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {tone && <span className="size-1.5 rounded-full" style={{ background: tone }} />}
        {label}
      </div>
      <div className="mt-0.5 font-display text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

export function ProgressBar({ pct, color, className }: { pct: number; color: string; className?: string }) {
  return (
    <div className={cx("h-1.5 overflow-hidden rounded-full bg-slate-400/20", className)}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide }: {
  title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        className={cx(
          "pop-in flex max-h-full w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-white shadow-2xl dark:bg-[#161a23]",
          wide ? "max-w-2xl" : "max-w-md",
        )}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-200 px-5 py-3.5 font-display text-base font-semibold dark:border-white/10">{title}</div>
        <div className="thin-scroll flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-white/10">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, hint, action }: { icon: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-slate-500 dark:text-slate-400">
      <div className="grid size-11 place-items-center rounded-2xl bg-slate-900/5 dark:bg-white/5">{icon}</div>
      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{title}</p>
      {hint && <p className="max-w-xs text-xs">{hint}</p>}
      {action}
    </div>
  );
}
