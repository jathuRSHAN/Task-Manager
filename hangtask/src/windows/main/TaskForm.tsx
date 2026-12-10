import { createElement, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { useAppStore } from "../../store/useAppStore";
import { EDITABLE_STATUSES, PRIORITY_META, STATUS_META, SWATCHES } from "../../lib/meta";
import { createTask, setTaskMembers, updateTask, type TaskInput } from "../../lib/repo";
import { imageToDataUrl } from "../../lib/platform";
import type { IconType, Priority, Status, TaskView } from "../../lib/types";
import { Button, cx, Field, Input, MemberAvatar, Modal, Select, TASK_ICONS, TaskIcon } from "../../components/ui";

export function TaskForm({ task, onClose, onSaved }: { task?: TaskView; onClose: () => void; onSaved?: (id: number) => void }) {
  const categories = useAppStore((s) => s.categories);
  const members = useAppStore((s) => s.members);
  const assignments = useAppStore((s) => s.assignments);
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<TaskInput>({
    title: task?.title ?? "",
    description: task?.description ?? "",
    category_id: task?.category_id ?? null,
    status: task?.status ?? "not_started",
    priority: task?.priority ?? "medium",
    start_date: task?.start_date ?? new Date().toISOString().slice(0, 10),
    deadline: task?.deadline ?? null,
    progress: task?.progress ?? 0,
    icon_type: task?.icon_type ?? "letter",
    icon_value: task?.icon_value ?? null,
    color: task?.color ?? null,
    show_on_desktop: task?.show_on_desktop ?? 1,
  });
  const [team, setTeam] = useState<number[]>(
    task ? assignments.filter((a) => a.task_id === task.id).map((a) => a.member_id) : [],
  );
  const set = <K extends keyof TaskInput>(k: K, v: TaskInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const category = categories.find((c) => c.id === form.category_id);
  const accent = form.color || category?.color || "#6366f1";

  const save = async () => {
    if (!form.title.trim()) return setError("Give the task a name.");
    if (form.start_date && form.deadline && form.deadline < form.start_date)
      return setError("The deadline is before the start date.");
    setSaving(true);
    try {
      const data = { ...form, title: form.title.trim() };
      let id = task?.id;
      if (id) await updateTask(id, data);
      else id = await createTask(data);
      await setTaskMembers(id, team);
      onSaved?.(id);
      onClose();
    } catch (e) {
      setError(String(e));
      setSaving(false);
    }
  };

  return (
    <Modal
      title={task ? "Edit task" : "New task"}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="soft" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={saving}>{task ? "Save changes" : "Create task"}</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
        <div className="space-y-3">
          <Field label="Task name">
            <Input autoFocus value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Website Development" onKeyDown={(e) => e.key === "Enter" && save()} />
          </Field>
          <Field label="Description">
            <textarea
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              rows={3}
              className="w-full resize-none rounded-lg border border-slate-300/70 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 dark:border-white/10 dark:bg-white/5"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={form.category_id ?? ""} onChange={(e) => set("category_id", e.target.value ? Number(e.target.value) : null)}>
                <option value="">None</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={form.priority} onChange={(e) => set("priority", e.target.value as Priority)}>
                {(Object.keys(PRIORITY_META) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_META[p].label}</option>)}
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => set("status", e.target.value as Status)}>
                {EDITABLE_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
              </Select>
            </Field>
            <Field label={task?.total ? "Progress (from subtasks)" : "Progress"}>
              <div className="flex h-[34px] items-center gap-2">
                <input
                  type="range" min={0} max={100} step={5} className="flex-1 accent-indigo-500"
                  disabled={!!task?.total}
                  value={task?.total ? task.pct : form.progress}
                  onChange={(e) => set("progress", Number(e.target.value))}
                />
                <span className="w-9 text-right text-xs tabular-nums">{task?.total ? task.pct : form.progress}%</span>
              </div>
            </Field>
            <Field label="Start date">
              <Input type="date" value={form.start_date ?? ""} onChange={(e) => set("start_date", e.target.value || null)} />
            </Field>
            <Field label="Deadline">
              <Input type="date" value={form.deadline ?? ""} onChange={(e) => set("deadline", e.target.value || null)} />
            </Field>
          </div>
          {members.length > 0 && (
            <Field label="Team members">
              <div className="flex flex-wrap gap-1.5">
                {members.map((m) => {
                  const on = team.includes(m.id);
                  return (
                    <button
                      key={m.id} type="button"
                      onClick={() => setTeam(on ? team.filter((x) => x !== m.id) : [...team, m.id])}
                      className={cx(
                        "flex items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-xs transition",
                        on ? "border-indigo-400 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300" : "border-slate-300/70 text-slate-500 dark:border-white/10",
                      )}
                    >
                      <MemberAvatar member={m} size={20} /> {m.name}
                    </button>
                  );
                })}
              </div>
            </Field>
          )}
        </div>

        {/* Appearance */}
        <div className="space-y-3 rounded-xl bg-slate-900/[0.03] p-3 dark:bg-white/[0.03]">
          <div className="flex flex-col items-center gap-1.5 py-1">
            <TaskIcon task={{ title: form.title || "?", icon_type: form.icon_type, icon_value: form.icon_value, accent }} size={52} />
            <span className="text-[11px] text-slate-500">Card icon</span>
          </div>
          <div className="flex rounded-lg bg-slate-900/5 p-0.5 text-xs dark:bg-white/5">
            {(["letter", "icon", "image"] as IconType[]).map((t) => (
              <button
                key={t}
                onClick={() => (t === "image" ? fileRef.current?.click() : setForm((f) => ({ ...f, icon_type: t, icon_value: t === "icon" ? f.icon_value && TASK_ICONS[f.icon_value] ? f.icon_value : "globe" : null })))}
                className={cx("flex-1 rounded-md py-1 capitalize", form.icon_type === t && "bg-white shadow-sm dark:bg-white/15")}
              >
                {t}
              </button>
            ))}
          </div>
          <input
            ref={fileRef} type="file" accept="image/*" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                setForm((s) => ({ ...s, icon_type: "image" }));
                const url = await imageToDataUrl(f);
                setForm((s) => ({ ...s, icon_type: "image", icon_value: url }));
              } catch (err) {
                setError(String(err));
              }
            }}
          />
          {form.icon_type === "image" && !form.icon_value && (
            <button onClick={() => fileRef.current?.click()} className="flex w-full items-center justify-center gap-1 text-xs text-indigo-500">
              <ImagePlus size={13} /> Choose image
            </button>
          )}
          {form.icon_type === "icon" && (
            <div className="grid grid-cols-6 gap-1">
              {Object.entries(TASK_ICONS).map(([k, I]) => (
                <button
                  key={k} onClick={() => set("icon_value", k)}
                  className={cx("grid aspect-square place-items-center rounded-md transition hover:bg-slate-900/10 dark:hover:bg-white/10", form.icon_value === k && "bg-indigo-500/15 text-indigo-500")}
                >
                  {createElement(I, { size: 14 })}
                </button>
              ))}
            </div>
          )}
          <div>
            <span className="mb-1 block text-xs font-medium text-slate-500">Accent color</span>
            <div className="flex flex-wrap gap-1.5">
              <button
                title="Use category color"
                onClick={() => set("color", null)}
                className={cx("size-5 rounded-full border border-dashed border-slate-400 text-[9px]", !form.color && "ring-2 ring-indigo-400 ring-offset-1 ring-offset-transparent")}
              >
                A
              </button>
              {SWATCHES.map((c) => (
                <button
                  key={c} onClick={() => set("color", c)}
                  className={cx("size-5 rounded-full", form.color === c && "ring-2 ring-indigo-400 ring-offset-1 ring-offset-transparent")}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" className="accent-indigo-500" checked={!!form.show_on_desktop} onChange={(e) => set("show_on_desktop", e.target.checked ? 1 : 0)} />
            Hang on desktop
          </label>
        </div>
      </div>
      {error && <p className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-500">{error}</p>}
    </Modal>
  );
}
