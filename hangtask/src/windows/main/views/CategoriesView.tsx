import { useState } from "react";
import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { useAppStore } from "../../../store/useAppStore";
import { deleteCategory, saveCategory } from "../../../lib/repo";
import { confirmAction } from "../../../lib/platform";
import { CARD_STYLES, SWATCHES } from "../../../lib/meta";
import type { Category } from "../../../lib/types";
import { Button, cx, EmptyState, Field, IconButton, Input, Modal } from "../../../components/ui";

function CategoryForm({ category, onClose }: { category?: Category; onClose: () => void }) {
  const [c, setC] = useState<Omit<Category, "id">>({
    name: category?.name ?? "",
    color: category?.color ?? SWATCHES[0],
    card_style: category?.card_style ?? "glass",
  });
  const save = async () => {
    if (!c.name.trim()) return;
    await saveCategory({ ...c, name: c.name.trim() }, category?.id);
    onClose();
  };
  return (
    <Modal
      title={category ? "Edit category" : "New category"}
      onClose={onClose}
      footer={<><Button variant="soft" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} disabled={!c.name.trim()}>Save</Button></>}
    >
      <div className="space-y-3">
        <Field label="Name"><Input autoFocus value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && save()} /></Field>
        <Field label="Color">
          <div className="flex gap-1.5">
            {SWATCHES.map((s) => (
              <button key={s} onClick={() => setC({ ...c, color: s })} className={cx("size-6 rounded-full", c.color === s && "ring-2 ring-indigo-400 ring-offset-2 dark:ring-offset-[#161a23]")} style={{ background: s }} />
            ))}
          </div>
        </Field>
        <Field label="Hanging card style">
          <div className="grid grid-cols-4 gap-2">
            {CARD_STYLES.map((s) => (
              <button
                key={s.value}
                onClick={() => setC({ ...c, card_style: s.value })}
                className={cx("rounded-xl border p-2 text-[11px] transition", c.card_style === s.value ? "border-indigo-400 bg-indigo-500/10" : "border-slate-200 dark:border-white/10")}
              >
                <StylePreview style={s.value} color={c.color} />
                <div className="mt-1.5">{s.label}</div>
              </button>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  );
}

function StylePreview({ style, color }: { style: Category["card_style"]; color: string }) {
  const bg =
    style === "paper" ? `color-mix(in srgb, ${color} 20%, #fffaf0)` :
    style === "solid" ? color :
    style === "outline" ? "transparent" : "rgb(30 41 59 / 0.85)";
  return (
    <div className="mx-auto flex flex-col items-center">
      <div className="h-2 w-px bg-slate-400" />
      <div className="h-6 w-full rounded-md" style={{ background: bg, border: style === "outline" ? `1.5px solid ${color}` : undefined, boxShadow: style === "glass" ? `inset 3px 0 0 ${color}` : undefined }} />
    </div>
  );
}

export function CategoriesView() {
  const categories = useAppStore((s) => s.categories);
  const tasks = useAppStore((s) => s.tasks);
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  return (
    <div className="thin-scroll h-full overflow-y-auto px-7 pt-6 pb-6">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold">Categories</h1>
          <p className="text-sm text-slate-500">Each category can give its hanging cards a different look.</p>
        </div>
        <Button variant="primary" onClick={() => setEditing("new")}><Plus size={16} /> New category</Button>
      </header>
      {!categories.length ? (
        <EmptyState icon={<Tags size={20} />} title="No categories yet" hint="Group tasks like Client work, Study or Personal." />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
          {categories.map((c) => (
            <div key={c.id} className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-white/[0.07] dark:bg-white/[0.03]">
              <div className="w-14"><StylePreview style={c.card_style} color={c.color} /></div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{c.name}</div>
                <div className="text-xs text-slate-500">
                  {tasks.filter((t) => t.category_id === c.id).length} tasks · {CARD_STYLES.find((s) => s.value === c.card_style)?.label}
                </div>
              </div>
              <IconButton className="opacity-0 group-hover:opacity-100" onClick={() => setEditing(c)}><Pencil size={14} /></IconButton>
              <IconButton
                className="opacity-0 group-hover:opacity-100 hover:!text-red-500"
                onClick={async () => (await confirmAction(`Delete category "${c.name}"? Its tasks are kept.`)) && deleteCategory(c.id)}
              >
                <Trash2 size={14} />
              </IconButton>
            </div>
          ))}
        </div>
      )}
      {editing && <CategoryForm category={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
