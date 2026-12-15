"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, type Employee, type UserRow } from "@/lib/api-client";
import { can } from "@/lib/permissions";
import { Button, Card, COLORS, ErrorText, Field, Input, Modal, PageHeader, Select } from "./ui";
import { useUser } from "./user-context";

export function EmployeesManager() {
  const user = useUser();
  const canLinkLogins = can(user.role, "users:manage");
  const [list, setList] = useState<Employee[] | null>(null);
  const [logins, setLogins] = useState<UserRow[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Employee | "new" | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setList(await api.get<Employee[]>("/api/employees?archived=1"));
      if (canLinkLogins) setLogins(await api.get<UserRow[]>("/api/users"));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [canLinkLogins]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  async function setArchived(e: Employee, archived: boolean) {
    const msg = archived
      ? `Archive ${e.name}? They'll be hidden from the roster and their shifts from today onward will be deleted. Past shifts are kept.`
      : `Restore ${e.name} to the roster?`;
    if (!confirm(msg)) return;
    try {
      await api.patch(`/api/employees/${e.id}`, { archived });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const q = query.trim().toLowerCase();
  const visible = (list ?? []).filter(
    (e) => (showArchived || !e.archived) && (!q || e.name.toLowerCase().includes(q) || e.position.toLowerCase().includes(q)),
  );
  const loginName = (id: string | null) => logins.find((u) => u.id === id)?.email;

  return (
    <>
      <PageHeader title="Employees">
        <div className="w-56">
          <Input type="search" placeholder="Search name or position" aria-label="Search employees" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <label className="flex items-center gap-1.5 text-sm text-slate-600">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived
        </label>
        <Button variant="primary" onClick={() => setEditing("new")}>
          + Add employee
        </Button>
      </PageHeader>
      <ErrorText>{error}</ErrorText>
      <Card>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Position</th>
              <th className="p-3">Default hours</th>
              {canLinkLogins && <th className="p-3">Login</th>}
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {list === null && (
              <tr>
                <td className="p-3 text-slate-500" colSpan={5}>Loading…</td>
              </tr>
            )}
            {list && visible.length === 0 && (
              <tr>
                <td className="p-6 text-center text-slate-500" colSpan={5}>{list.length ? "No employees match." : "No employees yet. Add your first one."}</td>
              </tr>
            )}
            {visible.map((e) => (
              <tr key={e.id} className={`border-t border-slate-100 ${e.archived ? "text-slate-400" : ""}`}>
                <td className="p-3 font-medium">
                  <span className="mr-2 inline-block size-2.5 rounded-full" style={{ background: e.color }} />
                  {e.name}
                  {e.archived && <span className="ml-2 text-xs font-normal">(archived)</span>}
                </td>
                <td className="p-3">{e.position}</td>
                <td className="p-3">{e.defaultStart}–{e.defaultEnd}</td>
                {canLinkLogins && <td className="p-3 text-slate-500">{loginName(e.userId) ?? "—"}</td>}
                <td className="space-x-1 p-3 text-right whitespace-nowrap">
                  {!e.archived && <Button onClick={() => setEditing(e)}>Edit</Button>}
                  <Button variant={e.archived ? "default" : "danger"} onClick={() => setArchived(e, !e.archived)}>
                    {e.archived ? "Restore" : "Archive"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <EmployeeDialog
        editing={editing}
        logins={canLinkLogins ? logins : null}
        takenLogins={new Set((list ?? []).filter((e) => e !== editing && e.userId).map((e) => e.userId!))}
        nextColor={COLORS[(list?.length ?? 0) % COLORS.length]}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          void load();
        }}
      />
    </>
  );
}

function EmployeeDialog({
  editing,
  logins,
  takenLogins,
  nextColor,
  onClose,
  onSaved,
}: {
  editing: Employee | "new" | null;
  logins: UserRow[] | null;
  takenLogins: Set<string>;
  nextColor: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const e = editing === "new" ? null : editing;

  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.currentTarget).entries()) as Record<string, string>;
    const body: Record<string, unknown> = { ...f };
    if (logins) body.userId = f.userId || null;
    setBusy(true);
    setError("");
    try {
      if (e) await api.patch(`/api/employees/${e.id}`, body);
      else await api.post("/api/employees", body);
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={!!editing} onClose={() => { setError(""); onClose(); }} title={e ? `Edit ${e.name}` : "Add employee"}>
      {editing && (
        <form onSubmit={submit} className="space-y-3" key={e?.id ?? "new"}>
          <Field label="Name">
            <Input name="name" required maxLength={120} defaultValue={e?.name} autoFocus />
          </Field>
          <Field label="Position">
            <Input name="position" maxLength={80} defaultValue={e?.position} placeholder="e.g. Barista" />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Colour">
              <Input name="color" type="color" defaultValue={e?.color ?? nextColor} />
            </Field>
            <Field label="Default start">
              <Input name="defaultStart" type="time" required defaultValue={e?.defaultStart ?? "09:00"} />
            </Field>
            <Field label="Default end">
              <Input name="defaultEnd" type="time" required defaultValue={e?.defaultEnd ?? "17:00"} />
            </Field>
          </div>
          {logins && (
            <Field label="Linked login" hint="Lets this person sign in and see their own shifts highlighted.">
              <Select name="userId" defaultValue={e?.userId ?? ""}>
                <option value="">— None —</option>
                {logins
                  .filter((u) => u.active && (!takenLogins.has(u.id) || u.id === e?.userId))
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
              </Select>
            </Field>
          )}
          <ErrorText>{error}</ErrorText>
          <div className="flex justify-end gap-2 pt-1">
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={busy}>Save</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
