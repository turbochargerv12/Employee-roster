"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, type UserRow } from "@/lib/api-client";
import { ROLE_LABELS, type Role } from "@/lib/permissions";
import { Button, Card, ErrorText, Field, Input, Modal, PageHeader, Select } from "./ui";
import { useUser } from "./user-context";

const ROLES = Object.keys(ROLE_LABELS) as Role[];

export function UsersManager() {
  const me = useUser();
  const [list, setList] = useState<UserRow[] | null>(null);
  const [editing, setEditing] = useState<UserRow | "new" | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setList(await api.get<UserRow[]>("/api/users"));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  return (
    <>
      <PageHeader title="Logins">
        <Button variant="primary" onClick={() => setEditing("new")}>+ Add login</Button>
      </PageHeader>
      <p className="mb-3 text-sm text-slate-500">
        Admins manage logins. Managers edit the roster and employees. Staff can only view the roster. Link a login to an
        employee on the Employees page so they see their own shifts highlighted.
      </p>
      <ErrorText>{error}</ErrorText>
      <Card>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {(list ?? []).map((u) => (
              <tr key={u.id} className={`border-t border-slate-100 ${u.active ? "" : "text-slate-400"}`}>
                <td className="p-3 font-medium">
                  {u.name} {u.id === me.id && <span className="text-xs font-normal text-slate-400">(you)</span>}
                </td>
                <td className="p-3">{u.email}</td>
                <td className="p-3">{ROLE_LABELS[u.role]}</td>
                <td className="p-3">{u.active ? "Active" : "Deactivated"}</td>
                <td className="p-3 text-right">
                  <Button onClick={() => setEditing(u)}>Edit</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <UserDialog
        editing={editing}
        isSelf={editing !== "new" && editing?.id === me.id}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          void load();
        }}
      />
    </>
  );
}

function UserDialog({
  editing,
  isSelf,
  onClose,
  onSaved,
}: {
  editing: UserRow | "new" | null;
  isSelf: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const u = editing === "new" ? null : editing;

  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.currentTarget).entries()) as Record<string, string>;
    setBusy(true);
    setError("");
    try {
      if (u) {
        await api.patch(`/api/users/${u.id}`, {
          name: f.name,
          role: f.role,
          active: f.active === "on",
          ...(f.password ? { password: f.password } : {}),
        });
      } else {
        await api.post("/api/users", f);
      }
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={!!editing} onClose={() => { setError(""); onClose(); }} title={u ? `Edit ${u.name}` : "Add login"}>
      {editing && (
        <form onSubmit={submit} className="space-y-3" key={u?.id ?? "new"}>
          <Field label="Name">
            <Input name="name" required maxLength={120} defaultValue={u?.name} />
          </Field>
          {!u && (
            <Field label="Email">
              <Input name="email" type="email" required autoComplete="off" />
            </Field>
          )}
          <Field label="Role">
            <Select name="role" defaultValue={u?.role ?? "staff"} disabled={isSelf}>
              {ROLES.map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </Select>
            {isSelf && <input type="hidden" name="role" value={u!.role} />}
          </Field>
          <Field label={u ? "New password" : "Password"} hint={u ? "Leave blank to keep the current password" : "At least 8 characters. Share it with them securely."}>
            <Input name="password" type="password" minLength={8} required={!u} autoComplete="new-password" />
          </Field>
          {u && !isSelf && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="active" defaultChecked={u.active} /> Active (can sign in)
            </label>
          )}
          {u && isSelf && <input type="hidden" name="active" value="on" />}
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
