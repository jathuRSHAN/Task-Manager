import type { CSSProperties } from "react";
import { CalendarClock } from "lucide-react";
import { STATUS_META, PRIORITY_META } from "../../lib/meta";
import { deadlineLabel, deadlineTone } from "../../lib/progress";
import type { CardStyle, Settings, TaskView } from "../../lib/types";
import { cx, ProgressRing, TaskIcon } from "../../components/ui";

export const CARD_DIMS = {
  small: { width: 150, icon: 22, ring: 30, title: 11.5 },
  medium: { width: 176, icon: 26, ring: 36, title: 12.5 },
  large: { width: 204, icon: 30, ring: 42, title: 13.5 },
} as const;
export const COMPACT_SIZE = 40;

interface Props {
  view: TaskView;
  index: number;
  settings: Settings;
  dark: boolean;
  onOpen: (el: HTMLElement) => void;
}

function surface(style: CardStyle, accent: string, opacity: number, dark: boolean): CSSProperties {
  const a = Math.round(opacity * 100);
  const base = dark ? "#121722" : "#ffffff";
  switch (style) {
    case "paper":
      return {
        background: `color-mix(in srgb, color-mix(in srgb, ${accent} 20%, #fffaf0) ${a}%, transparent)`,
        color: "#1e293b",
        border: "1px solid rgb(255 255 255 / 0.6)",
      };
    case "solid":
      return {
        background: `linear-gradient(140deg, color-mix(in srgb, ${accent} ${a}%, transparent), color-mix(in srgb, color-mix(in srgb, ${accent} 65%, #000) ${a}%, transparent))`,
        color: "#fff",
        border: "1px solid rgb(255 255 255 / 0.22)",
      };
    case "outline":
      return {
        background: `color-mix(in srgb, ${base} ${Math.round(a * 0.75)}%, transparent)`,
        color: dark ? "#e5e7eb" : "#0f172a",
        border: `1.5px solid ${accent}`,
      };
    default:
      return {
        background: `linear-gradient(160deg, color-mix(in srgb, ${base} ${a}%, transparent), color-mix(in srgb, ${base} ${Math.max(a - 12, 10)}%, transparent))`,
        color: dark ? "#e5e7eb" : "#0f172a",
        border: dark ? "1px solid rgb(255 255 255 / 0.14)" : "1px solid rgb(255 255 255 / 0.8)",
      };
  }
}

/** A string (and eyelet) the card hangs from. */
function HangString({ length }: { length: number }) {
  return (
    <div className="flex flex-col items-center" style={{ filter: "drop-shadow(0 0 1px rgb(0 0 0 / 0.55))" }}>
      <div style={{ width: 1.25, height: length, background: "linear-gradient(to bottom, rgb(255 255 255 / 0.35), rgb(255 255 255 / 0.9))" }} />
      <div className="relative z-10 -mb-[5px] size-[9px] rounded-full border-[1.5px] border-white/90 bg-black/20" />
    </div>
  );
}

export function HangingCard({ view, index, settings, dark, onOpen }: Props) {
  const status = view.effectiveStatus;
  const style = view.category?.card_style ?? "glass";
  const swing = {
    "--swing-dur": `${4 + (index % 3) * 0.8}s`,
    "--swing-delay": `-${(index * 1.3) % 4}s`,
  } as CSSProperties;

  if (settings.compactMode) {
    return (
      <div className="hang-drop" style={{ animationDelay: `${index * 90}ms`, marginTop: settings.cardSpacing }}>
        <div className="hang-swing" style={swing}>
          <HangString length={settings.stringLength} />
          <button
            title={`${view.title} — ${view.pct}% · ${STATUS_META[status].label}`}
            onClick={(e) => onOpen(e.currentTarget)}
            className="relative mx-auto grid place-items-center rounded-full shadow-lg shadow-black/30 transition hover:scale-110"
            style={{ ...surface(style, view.accent, settings.opacity, dark), width: COMPACT_SIZE, height: COMPACT_SIZE }}
          >
            <ProgressRing pct={view.pct} size={COMPACT_SIZE - 4} stroke={2.5} color={view.accent}>
              <TaskIcon task={view} size={COMPACT_SIZE - 14} />
            </ProgressRing>
            <span
              className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-black/30"
              style={{ background: STATUS_META[status].color }}
            />
          </button>
        </div>
      </div>
    );
  }

  const dims = CARD_DIMS[settings.cardSize];
  const sub = style === "solid" ? "rgb(255 255 255 / 0.75)" : dark && style !== "paper" ? "#94a3b8" : "#64748b";
  const tone = deadlineTone(view.deadline, status);

  return (
    <div className="hang-drop" style={{ animationDelay: `${index * 90}ms`, marginTop: settings.cardSpacing }}>
      <div className="hang-swing" style={swing}>
        <HangString length={settings.stringLength} />
        <button
          onClick={(e) => onOpen(e.currentTarget)}
          className={cx(
            "group relative mx-auto block overflow-hidden rounded-[14px] text-left shadow-[0_8px_24px_-8px_rgb(0_0_0/0.45)] transition duration-200 hover:-translate-y-px hover:shadow-[0_12px_28px_-8px_rgb(0_0_0/0.55)]",
            style === "paper" && "rounded-[10px]",
          )}
          style={{ ...surface(style, view.accent, settings.opacity, dark), width: dims.width }}
        >
          {/* sheen */}
          <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/12 to-transparent" />
          {style !== "solid" && style !== "outline" && (
            <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full" style={{ background: view.accent }} />
          )}
          <span className="relative flex items-center gap-2 px-2.5 py-2 pt-2.5">
            <ProgressRing pct={view.pct} size={dims.ring} stroke={2.5} color={style === "solid" ? "#fff" : view.accent}>
              <TaskIcon task={view} size={dims.icon} />
            </ProgressRing>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-1 text-[8.5px] font-semibold tracking-[0.12em]" style={{ color: sub }}>
                TASK {String(index + 1).padStart(2, "0")}
                <span className="flex items-center gap-1 tabular-nums tracking-normal">
                  {view.priority !== "medium" && view.priority !== "low" && (
                    <span className="size-1.5 rounded-full" title={`${PRIORITY_META[view.priority].label} priority`} style={{ background: PRIORITY_META[view.priority].color }} />
                  )}
                  {view.pct}%
                </span>
              </span>
              <span className="block truncate leading-tight font-semibold" style={{ fontSize: dims.title }}>
                {view.title}
              </span>
              <span className="mt-0.5 flex items-center justify-between gap-1 text-[9.5px]">
                <span className="flex min-w-0 items-center gap-1" style={{ color: sub }}>
                  <span className="size-1.5 shrink-0 rounded-full" style={{ background: STATUS_META[status].color }} />
                  <span className="truncate">{STATUS_META[status].label}</span>
                </span>
                {(view.deadline || status === "completed") && (
                  <span className="flex shrink-0 items-center gap-0.5 font-medium" style={{ color: style === "solid" ? "#fff" : tone }}>
                    <CalendarClock size={9} />
                    {deadlineLabel(view.deadline, status, true)}
                  </span>
                )}
              </span>
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
