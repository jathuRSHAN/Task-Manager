import { useEffect, useMemo, useRef, useState } from "react";
import { emitTo, listen } from "@tauri-apps/api/event";
import { getCurrentWindow, primaryMonitor, availableMonitors, Window } from "@tauri-apps/api/window";
import { LogicalSize, PhysicalPosition } from "@tauri-apps/api/dpi";
import { EyeOff, GripHorizontal, LayoutDashboard, Plus } from "lucide-react";
import { startSync, useAppStore } from "../../store/useAppStore";
import { saveSettings } from "../../lib/repo";
import { applyTheme, openMainWindow } from "../../lib/platform";
import type { Settings, TaskView } from "../../lib/types";
import { CARD_DIMS, COMPACT_SIZE, HangingCard } from "./HangingCard";

const win = getCurrentWindow();
const SIDE_PAD = 14; // room for swing and shadows
const POPUP = { w: 360, h: 540, gap: 6 };

function visibleTasks(views: TaskView[], s: Settings) {
  return views
    .filter((v) => v.show_on_desktop && (s.showCompleted || v.effectiveStatus !== "completed"))
    .sort((a, b) => {
      const done = Number(a.effectiveStatus === "completed") - Number(b.effectiveStatus === "completed");
      if (done) return done;
      if (a.deadline !== b.deadline) return !a.deadline ? 1 : !b.deadline ? -1 : a.deadline.localeCompare(b.deadline);
      return a.sort_order - b.sort_order;
    });
}

async function anchorPosition(s: Settings, widthPx: number) {
  if (s.panelPosition === "custom" && s.panelX != null && s.panelY != null) {
    const mons = await availableMonitors();
    const onScreen = mons.some(
      (m) =>
        s.panelX! >= m.position.x - 40 && s.panelX! < m.position.x + m.size.width - 40 &&
        s.panelY! >= m.position.y - 10 && s.panelY! < m.position.y + m.size.height - 40,
    );
    if (onScreen) return new PhysicalPosition(s.panelX, s.panelY);
  }
  const mon = await primaryMonitor();
  if (!mon) return new PhysicalPosition(0, 0);
  const margin = Math.round(10 * mon.scaleFactor);
  const x =
    s.panelPosition === "top-left"
      ? mon.position.x + margin
      : mon.position.x + mon.size.width - widthPx - margin;
  return new PhysicalPosition(x, mon.position.y);
}

export default function FloatingApp() {
  const loaded = useAppStore((s) => s.loaded);
  const views = useAppStore((s) => s.views);
  const settings = useAppStore((s) => s.settings);
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [hover, setHover] = useState(false);
  const [dark, setDark] = useState(true);
  const userDrag = useRef(false);
  const lastPlace = useRef("");
  const lastClosed = useRef<{ taskId: number; at: number } | null>(null);

  useEffect(() => {
    const unsubs = [
      startSync(),
      listen("tray-toggle-floating", () => {
        const s = useAppStore.getState().settings;
        saveSettings({ floatingEnabled: !s.floatingEnabled });
      }),
      listen<{ taskId: number; at: number }>("popup-closed", (e) => (lastClosed.current = e.payload)),
    ];
    return () => unsubs.forEach((p) => p.then((f) => f()));
  }, []);

  useEffect(() => {
    applyTheme(settings.theme);
    setDark(document.documentElement.classList.contains("dark"));
  }, [settings.theme]);

  const cards = useMemo(() => visibleTasks(views, settings), [views, settings]);
  const shown = cards.slice(0, Math.max(1, settings.maxCards));
  const hidden = cards.length - shown.length;
  const cardWidth = settings.compactMode ? COMPACT_SIZE + 8 : CARD_DIMS[settings.cardSize].width;
  const width = cardWidth + SIDE_PAD * 2;

  // Track the real content height so the window never covers more desktop than needed.
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(Math.ceil(el.scrollHeight) + 12));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Size, place and show/hide the window.
  useEffect(() => {
    if (!loaded || height === 0) return;
    if (!settings.floatingEnabled) {
      lastPlace.current = "";
      win.hide();
      return;
    }
    const key = JSON.stringify([width, height, settings.panelPosition, settings.panelX, settings.panelY]);
    if (key === lastPlace.current) return;
    lastPlace.current = key;
    // Our own move must not be mistaken for a user drag.
    userDrag.current = false;
    (async () => {
      await win.setSize(new LogicalSize(width, height));
      const sf = await win.scaleFactor();
      const pos = await anchorPosition(settings, Math.round(width * sf));
      await win.setPosition(pos);
      await win.show();
      await win.setAlwaysOnTop(true);
    })().catch(console.error);
  }, [loaded, width, height, settings]);

  // Remember where the user dragged the panel.
  useEffect(() => {
    let timer: number | undefined;
    const un = win.onMoved(({ payload }) => {
      if (!userDrag.current) return;
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        userDrag.current = false;
        lastPlace.current = JSON.stringify([width, height, "custom", payload.x, payload.y]);
        saveSettings({ panelPosition: "custom", panelX: payload.x, panelY: payload.y });
      }, 400);
    });
    return () => {
      clearTimeout(timer);
      un.then((f) => f());
    };
  }, [width, height]);

  async function openPopup(taskId: number, el: HTMLElement) {
    const lc = lastClosed.current;
    // A click on the open card's tag closes the popup rather than reopening it.
    if (lc && lc.taskId === taskId && Date.now() - lc.at < 300) return;
    const popup = await Window.getByLabel("popup");
    if (!popup) return;
    const [pos, sf, mons] = await Promise.all([win.outerPosition(), win.scaleFactor(), availableMonitors()]);
    const mon =
      mons.find((m) => pos.x >= m.position.x && pos.x < m.position.x + m.size.width) ?? mons[0];
    const rect = el.getBoundingClientRect();
    const pw = POPUP.w * sf;
    const ph = POPUP.h * sf;
    let x = pos.x + (SIDE_PAD - POPUP.gap) * sf - pw;
    if (mon && x < mon.position.x) x = pos.x + (width - SIDE_PAD + POPUP.gap) * sf;
    let y = pos.y + (rect.top - 8) * sf;
    if (mon) {
      const maxY = mon.position.y + mon.size.height - ph - 48 * sf; // keep clear of the taskbar
      y = Math.max(mon.position.y + 4 * sf, Math.min(y, maxY));
    }
    await emitTo("popup", "show-task", { taskId });
    await popup.setPosition(new PhysicalPosition(Math.round(x), Math.round(y)));
    await popup.show();
    await popup.setFocus();
  }

  return (
    <div
      ref={contentRef}
      className={settings.animations ? "" : "no-anim"}
      style={{ width, padding: `0 ${SIDE_PAD}px` }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {/* The rod the strings hang from: drag it to move the panel. */}
      <div
        className="relative flex h-4 cursor-grab items-center justify-center active:cursor-grabbing"
        onMouseDown={(e) => {
          if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
          userDrag.current = true;
          win.startDragging();
        }}
        title="Drag to move"
      >
        <div className="absolute inset-x-2 top-1.5 h-[3px] rounded-full bg-gradient-to-r from-white/30 via-white/70 to-white/30 shadow-[0_1px_2px_rgb(0_0_0/0.5)]" />
        <div
          className={`relative z-10 flex items-center gap-0.5 rounded-full bg-slate-900/85 px-1 py-px text-white shadow-md ring-1 ring-white/15 transition-opacity duration-200 ${hover ? "opacity-100" : "opacity-0"}`}
        >
          <GripHorizontal size={11} className="mx-0.5 text-white/60" />
          {!settings.compactMode && (
            <button className="rounded-full p-0.5 hover:bg-white/15" title="Open dashboard" onClick={() => openMainWindow()}>
              <LayoutDashboard size={11} />
            </button>
          )}
          <button className="rounded-full p-0.5 hover:bg-white/15" title="Hide cards (re-enable from tray)" onClick={() => saveSettings({ floatingEnabled: false })}>
            <EyeOff size={11} />
          </button>
        </div>
      </div>

      {loaded && shown.length === 0 && (
        <div className="hang-drop">
          <div className="hang-swing">
            <div className="mx-auto h-4 w-px bg-white/70" />
            <button
              onClick={() => openMainWindow()}
              className="mx-auto flex items-center gap-1.5 rounded-xl border border-white/20 bg-slate-900/75 px-2.5 py-1.5 text-[11px] text-slate-200 shadow-lg"
            >
              <Plus size={12} /> {settings.compactMode ? "" : "Add a task"}
            </button>
          </div>
        </div>
      )}

      {shown.map((v, i) => (
        <HangingCard
          key={v.id}
          view={v}
          index={i}
          settings={settings}
          dark={dark}
          onOpen={(el) => openPopup(v.id, el)}
        />
      ))}

      {hidden > 0 && (
        <button
          onClick={() => openMainWindow()}
          className="mx-auto mt-1.5 block rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-slate-200 shadow ring-1 ring-white/15 hover:bg-slate-800"
          title="Show all tasks"
        >
          +{hidden}
        </button>
      )}
    </div>
  );
}
