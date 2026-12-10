import { useEffect, useRef, useState, type ReactNode } from "react";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import { Monitor, Moon, Sun } from "lucide-react";
import { useAppStore } from "../../../store/useAppStore";
import { saveSettings } from "../../../lib/repo";
import type { CardSize, PanelPosition, Settings, ThemeMode } from "../../../lib/types";
import { DEFAULT_SETTINGS } from "../../../lib/types";
import { Button, cx } from "../../../components/ui";

function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-slate-100 py-3 last:border-0 dark:border-white/[0.05]">
      <div>
        <div className="text-sm font-medium">{title}</div>
        {hint && <div className="text-xs text-slate-500">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch" aria-checked={on} onClick={() => onChange(!on)}
      className={cx("relative h-5 w-9 rounded-full transition", on ? "bg-indigo-500" : "bg-slate-300 dark:bg-white/15")}
    >
      <span className={cx("absolute top-0.5 size-4 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-lg bg-slate-900/5 p-0.5 text-xs dark:bg-white/[0.06]">
      {options.map((o) => (
        <button
          key={o.value} onClick={() => onChange(o.value)}
          className={cx("flex items-center gap-1 rounded-md px-2.5 py-1 transition", value === o.value ? "bg-white shadow-sm dark:bg-white/15" : "text-slate-500")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Slider({ value, min, max, step = 1, suffix = "", onChange }: { value: number; min: number; max: number; step?: number; suffix?: string; onChange: (v: number) => void }) {
  return (
    <div className="flex w-52 items-center gap-3">
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-indigo-500" />
      <span className="w-10 text-right text-xs tabular-nums text-slate-500">{value}{suffix}</span>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white px-5 py-2 dark:border-white/[0.07] dark:bg-white/[0.03]">
      <h2 className="pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</h2>
      {children}
    </section>
  );
}

export function SettingsView() {
  const saved = useAppStore((s) => s.settings);
  const [s, setS] = useState<Settings>(saved);
  const [autostartError, setAutostartError] = useState<string | null>(null);
  const timer = useRef<number>();
  const pending = useRef<Partial<Settings>>({});

  useEffect(() => setS(saved), [saved]);

  // The OS registry is the source of truth for autostart.
  useEffect(() => {
    isEnabled()
      .then((on) => {
        if (on !== saved.autostart) saveSettings({ autostart: on });
      })
      .catch(() => {});
  }, []);

  const update = (patch: Partial<Settings>) => {
    setS((cur) => ({ ...cur, ...patch }));
    pending.current = { ...pending.current, ...patch };
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const p = pending.current;
      pending.current = {};
      saveSettings(p);
    }, 120);
  };

  const setAutostart = async (on: boolean) => {
    setAutostartError(null);
    try {
      await (on ? enable() : disable());
      update({ autostart: on });
    } catch (e) {
      setAutostartError(String(e));
    }
  };

  return (
    <div className="thin-scroll h-full overflow-y-auto px-7 pt-6 pb-8">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold">Settings</h1>
          <p className="text-sm text-slate-500">Changes apply instantly to the hanging cards.</p>
        </div>
        <Button
          variant="soft"
          onClick={() => {
            const { autostart, ...rest } = DEFAULT_SETTINGS;
            void autostart;
            update(rest);
          }}
        >
          Reset to defaults
        </Button>
      </header>

      <div className="mx-auto max-w-3xl space-y-4">
        <Card title="Desktop cards">
          <Row title="Show hanging task cards" hint="You can also toggle them from the tray icon.">
            <Toggle on={s.floatingEnabled} onChange={(v) => update({ floatingEnabled: v })} />
          </Row>
          <Row title="Start with Windows" hint={autostartError ?? "Cards appear when you sign in; the dashboard stays closed."}>
            <Toggle on={s.autostart} onChange={setAutostart} />
          </Row>
          <Row title="Compact mode" hint="Tiny round tags that take very little space.">
            <Toggle on={s.compactMode} onChange={(v) => update({ compactMode: v })} />
          </Row>
          <Row title="Panel position" hint="Drag the bar above the cards to place them anywhere.">
            <Segmented<PanelPosition>
              value={s.panelPosition}
              onChange={(v) => update({ panelPosition: v })}
              options={[
                { value: "top-left", label: "Top left" },
                { value: "top-right", label: "Top right" },
                ...(s.panelX != null ? [{ value: "custom" as const, label: "Custom" }] : []),
              ]}
            />
          </Row>
          <Row title="Card size">
            <Segmented<CardSize>
              value={s.cardSize}
              onChange={(v) => update({ cardSize: v })}
              options={[{ value: "small", label: "Small" }, { value: "medium", label: "Medium" }, { value: "large", label: "Large" }]}
            />
          </Row>
          <Row title="Visible cards" hint="Extra tasks collapse into a “+N” tag.">
            <Slider value={s.maxCards} min={1} max={12} onChange={(v) => update({ maxCards: v })} />
          </Row>
          <Row title="Show completed tasks">
            <Toggle on={s.showCompleted} onChange={(v) => update({ showCompleted: v })} />
          </Row>
        </Card>

        <Card title="Look & feel">
          <Row title="Theme">
            <Segmented<ThemeMode>
              value={s.theme}
              onChange={(v) => update({ theme: v })}
              options={[
                { value: "light", label: <><Sun size={12} /> Light</> },
                { value: "dark", label: <><Moon size={12} /> Dark</> },
                { value: "system", label: <><Monitor size={12} /> System</> },
              ]}
            />
          </Row>
          <Row title="Card opacity">
            <Slider value={Math.round(s.opacity * 100)} min={30} max={100} step={5} suffix="%" onChange={(v) => update({ opacity: v / 100 })} />
          </Row>
          <Row title="Swing animation">
            <Toggle on={s.animations} onChange={(v) => update({ animations: v })} />
          </Row>
          <Row title="String length">
            <Slider value={s.stringLength} min={6} max={60} suffix="px" onChange={(v) => update({ stringLength: v })} />
          </Row>
          <Row title="Card spacing">
            <Slider value={s.cardSpacing} min={0} max={30} suffix="px" onChange={(v) => update({ cardSpacing: v })} />
          </Row>
        </Card>

        <p className="text-center text-xs text-slate-500">
          HangTask keeps all data in a local SQLite database. Closing this window keeps the cards running; quit from the tray icon.
        </p>
      </div>
    </div>
  );
}
