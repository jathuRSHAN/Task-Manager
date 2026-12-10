import { useRef, useState } from "react";
import { ImagePlus, Pencil, Plus, Trash2, Users } from "lucide-react";
import { useAppStore } from "../../../store/useAppStore";
import { deleteMember, saveMember, type MemberInput } from "../../../lib/repo";
import { confirmAction, imageToDataUrl } from "../../../lib/platform";
import { SWATCHES } from "../../../lib/meta";
import type { Member, MemberStatus } from "../../../lib/types";
import { Button, cx, EmptyState, Field, IconButton, Input, MemberAvatar, Modal, ProgressBar, Select } from "../../../components/ui";

function MemberForm({ member, onClose }: { member?: Member; onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [m, setM] = useState<MemberInput>({
    name: member?.name ?? "",
    role: member?.role ?? "",
    avatar: member?.avatar ?? null,
    color: member?.color ?? SWATCHES[Math.floor(Math.random() * SWATCHES.length)],
    status: member?.status ?? "available",
  });
  const save = async () => {
    if (!m.name.trim()) return;
    await saveMember({ ...m, name: m.name.trim() }, member?.id);
    onClose();
  };
  return (
    <Modal
      title={member ? "Edit member" : "Add team member"}
      onClose={onClose}
      footer={<><Button variant="soft" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} disabled={!m.name.trim()}>Save</Button></>}
    >
      <div className="flex gap-4">
        <div className="flex flex-col items-center gap-2">
          <MemberAvatar member={{ id: 0, ...m, name: m.name || "?" }} size={64} />
          <button className="flex items-center gap-1 text-xs text-indigo-500" onClick={() => fileRef.current?.click()}>
            <ImagePlus size={12} /> Photo
          </button>
          {m.avatar && <button className="text-xs text-slate-500" onClick={() => setM({ ...m, avatar: null })}>Remove</button>}
          <input
            ref={fileRef} type="file" accept="image/*" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) setM({ ...m, avatar: await imageToDataUrl(f) });
            }}
          />
        </div>
        <div className="flex-1 space-y-3">
          <Field label="Name"><Input autoFocus value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && save()} /></Field>
          <Field label="Role"><Input value={m.role} placeholder="e.g. Frontend developer" onChange={(e) => setM({ ...m, role: e.target.value })} /></Field>
          <Field label="Working status">
            <Select value={m.status} onChange={(e) => setM({ ...m, status: e.target.value as MemberStatus })}>
              <option value="available">Available</option>
              <option value="busy">Busy</option>
              <option value="away">Away</option>
            </Select>
          </Field>
          <div className="flex gap-1.5">
            {SWATCHES.map((c) => (
              <button key={c} onClick={() => setM({ ...m, color: c })} className={cx("size-5 rounded-full", m.color === c && "ring-2 ring-indigo-400 ring-offset-1")} style={{ background: c }} />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function MembersView() {
  const members = useAppStore((s) => s.members);
  const subtasks = useAppStore((s) => s.subtasks);
  const assignments = useAppStore((s) => s.assignments);
  const tasks = useAppStore((s) => s.tasks);
  const [editing, setEditing] = useState<Member | "new" | null>(null);

  return (
    <div className="thin-scroll h-full overflow-y-auto px-7 pt-6 pb-6">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold">Team Members</h1>
          <p className="text-sm text-slate-500">{members.length} member{members.length === 1 ? "" : "s"}</p>
        </div>
        <Button variant="primary" onClick={() => setEditing("new")}><Plus size={16} /> Add member</Button>
      </header>
      {!members.length ? (
        <EmptyState icon={<Users size={20} />} title="No team members yet" hint="Add people to assign them to tasks and subtasks." />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
          {members.map((m) => {
            const mine = subtasks.filter((s) => s.assignee_id === m.id);
            const done = mine.filter((s) => s.status === "completed").length;
            const taskCount = new Set([
              ...assignments.filter((a) => a.member_id === m.id).map((a) => a.task_id),
              ...mine.map((s) => s.task_id),
            ]).size;
            const current = mine.find((s) => s.status === "in_progress");
            return (
              <div key={m.id} className="group rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-white/[0.07] dark:bg-white/[0.03]">
                <div className="flex items-center gap-3">
                  <MemberAvatar member={m} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{m.name}</div>
                    <div className="truncate text-xs text-slate-500">{m.role || "—"}</div>
                  </div>
                  <IconButton className="opacity-0 group-hover:opacity-100" onClick={() => setEditing(m)}><Pencil size={14} /></IconButton>
                  <IconButton
                    className="opacity-0 group-hover:opacity-100 hover:!text-red-500"
                    onClick={async () => (await confirmAction(`Remove ${m.name}? Their subtasks become unassigned.`)) && deleteMember(m.id)}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div><div className="font-semibold text-base tabular-nums">{taskCount}</div><div className="text-slate-500">Tasks</div></div>
                  <div><div className="font-semibold text-base tabular-nums">{mine.length}</div><div className="text-slate-500">Assigned</div></div>
                  <div><div className="font-semibold text-base tabular-nums">{done}</div><div className="text-slate-500">Done</div></div>
                </div>
                <ProgressBar pct={mine.length ? (done / mine.length) * 100 : 0} color="#10b981" className="mt-3" />
                <p className="mt-2 truncate text-xs text-slate-500">
                  {current
                    ? <>Working on <b className="font-medium text-slate-700 dark:text-slate-300">{current.title}</b> · {tasks.find((t) => t.id === current.task_id)?.title}</>
                    : m.status === "busy" ? "Busy" : m.status === "away" ? "Away" : "Available"}
                </p>
              </div>
            );
          })}
        </div>
      )}
      {editing && <MemberForm member={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
