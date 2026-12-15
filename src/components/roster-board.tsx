"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, type Employee, type RosterWeek, type Shift } from "@/lib/api-client";
import { can } from "@/lib/permissions";
import { toCsv } from "@/lib/roster-stats";
import { addDays, formatHours, mondayOf, shiftHours, today, weekDates, WEEKDAYS } from "@/lib/time";
import { Button, Card, ErrorText, Field, Input, Modal, PageHeader, Select } from "./ui";
import { useUser } from "./user-context";

type Editing = { shift?: Shift; employeeId: string; date: string } | null;

export function RosterBoard() {
  const user = useUser();
  const canEdit = can(user.role, "roster:write");
  const [week, setWeek] = useState(() => mondayOf(today()));
  const [data, setData] = useState<RosterWeek | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Editing>(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setData(await api.get<RosterWeek>(`/api/roster?week=${week}`));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [week]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetching on week change is the intent
    void load();
  }, [load]);

  function exportCsv() {
    if (!data) return;
    const byId = new Map(data.employees.map((e) => [e.id, e]));
    const rows = [...data.shifts]
      .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
      .map((s) => {
        const e = byId.get(s.employeeId);
        return [e?.name ?? "", e?.position ?? "", s.date, WEEKDAYS[weekDates(week).indexOf(s.date)], s.start, s.end, shiftHours(s), s.note];
      });
    const csv = toCsv([["Employee", "Position", "Date", "Day", "Start", "End", "Hours", "Note"], ...rows]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `roster-${week}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function copyLastWeek() {
    if (!confirm("Copy all shifts from last week into this week? Shifts that would clash are skipped.")) return;
    try {
      const r = await api.post<{ copied: number; skipped: number }>("/api/roster/copy-week", { from: addDays(week, -7), to: week });
      setNotice(`Copied ${r.copied} shift${r.copied === 1 ? "" : "s"}${r.skipped ? `, skipped ${r.skipped} that clashed` : ""}.`);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const dates = weekDates(week);
  const todayIso = today();
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00`).toLocaleDateString(undefined, o);
  const shiftsFor = (empId: string, date?: string) =>
    (data?.shifts ?? []).filter((s) => s.employeeId === empId && (!date || s.date === date));
  const sumHours = (list: Shift[]) => list.reduce((a, s) => a + shiftHours(s), 0);

  return (
    <>
      <PageHeader title={`${fmt(dates[0], { day: "numeric", month: "short" })} – ${fmt(dates[6], { day: "numeric", month: "short", year: "numeric" })}`}>
        <div className="flex gap-1 print:hidden">
          <Button onClick={() => setWeek(addDays(week, -7))} aria-label="Previous week">◀</Button>
          <Button onClick={() => setWeek(mondayOf(today()))}>This week</Button>
          <Button onClick={() => setWeek(addDays(week, 7))} aria-label="Next week">▶</Button>
        </div>
        <div className="flex gap-1 print:hidden">
          {canEdit && <Button onClick={copyLastWeek}>Copy last week</Button>}
          <Button onClick={exportCsv} disabled={!data?.shifts.length}>Export CSV</Button>
          <Button onClick={() => window.print()}>Print</Button>
        </div>
      </PageHeader>

      <ErrorText>{error}</ErrorText>
      {notice && (
        <p className="mb-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800 print:hidden" onClick={() => setNotice("")}>
          {notice}
        </p>
      )}

      {!data ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : data.employees.length === 0 ? (
        <Card className="p-10 text-center text-sm text-slate-500">
          No employees yet.{" "}
          {can(user.role, "employees:write") ? (
            <Link href="/employees" className="text-blue-600 underline">Add your team</Link>
          ) : (
            "Ask a manager to add the team."
          )}
        </Card>
      ) : (
        <Card>
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-left">
                <th className="w-44 border-b border-r border-slate-200 p-2 font-semibold">Employee</th>
                {dates.map((d, i) => (
                  <th key={d} className={`border-b border-r border-slate-200 p-2 font-semibold ${d === todayIso ? "bg-blue-50 text-blue-700" : ""}`}>
                    {WEEKDAYS[i]} <span className="font-normal text-slate-500">{fmt(d, { day: "numeric", month: "numeric" })}</span>
                  </th>
                ))}
                <th className="w-20 border-b border-slate-200 p-2 font-semibold">Hours</th>
              </tr>
            </thead>
            <tbody>
              {data.employees.map((emp) => {
                const mine = shiftsFor(emp.id);
                const isMe = emp.userId === user.id;
                return (
                  <tr key={emp.id} className={isMe ? "bg-amber-50/60" : undefined}>
                    <td className="border-b border-r border-slate-200 p-2 align-top">
                      <div className="flex items-center gap-2 font-medium">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: emp.color }} />
                        {emp.name}
                        {isMe && <span className="rounded bg-amber-200 px-1 text-[10px] font-semibold uppercase">You</span>}
                      </div>
                      <div className="text-xs text-slate-500">{emp.archived ? "Archived" : emp.position}</div>
                    </td>
                    {dates.map((d) => (
                      <td
                        key={d}
                        className={`group h-16 border-b border-r border-slate-200 p-1 align-top ${canEdit && !emp.archived ? "cursor-pointer hover:bg-slate-50" : ""}`}
                        onClick={() => canEdit && !emp.archived && setEditing({ employeeId: emp.id, date: d })}
                      >
                        {shiftsFor(emp.id, d).map((s) => (
                          <ShiftChip key={s.id} shift={s} employee={emp} onClick={canEdit ? () => setEditing({ shift: s, employeeId: emp.id, date: d }) : undefined} />
                        ))}
                        {canEdit && !emp.archived && shiftsFor(emp.id, d).length === 0 && (
                          <span className="hidden text-xs text-slate-400 group-hover:inline print:hidden">+ add</span>
                        )}
                      </td>
                    ))}
                    <td className="border-b border-slate-200 p-2 align-top">
                      <div className="font-semibold">{formatHours(sumHours(mine))}</div>
                      <div className="text-xs text-slate-500">{mine.length} shift{mine.length === 1 ? "" : "s"}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 text-xs text-slate-500">
                <td className="border-r border-slate-200 p-2">Total</td>
                {dates.map((d) => (
                  <td key={d} className="border-r border-slate-200 p-2">
                    {formatHours(sumHours(data.shifts.filter((s) => s.date === d)))}
                  </td>
                ))}
                <td className="p-2 font-semibold text-slate-700">{formatHours(sumHours(data.shifts))}</td>
              </tr>
            </tfoot>
          </table>
        </Card>
      )}

      {data && (
        <ShiftDialog
          editing={editing}
          employees={data.employees.filter((e) => !e.archived)}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
    </>
  );
}

function ShiftChip({ shift, employee, onClick }: { shift: Shift; employee: Employee; onClick?: () => void }) {
  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      className="mb-1 block w-full rounded border-l-4 px-1.5 py-0.5 text-left text-xs text-slate-900 enabled:hover:brightness-95 disabled:cursor-default"
      style={{ background: `${employee.color}22`, borderColor: employee.color }}
    >
      <span className="font-semibold">
        {shift.start}–{shift.end}
      </span>
      {shift.note && <span className="block text-slate-600">{shift.note}</span>}
    </button>
  );
}

function ShiftDialog({
  editing,
  employees,
  onClose,
  onSaved,
}: {
  editing: Editing;
  employees: Employee[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const emp = employees.find((e) => e.id === editing?.employeeId);
  const s = editing?.shift;

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    void run(() => (s ? api.patch(`/api/shifts/${s.id}`, body) : api.post("/api/shifts", body)));
  }

  return (
    <Modal
      open={!!editing}
      onClose={() => {
        setError("");
        onClose();
      }}
      title={s ? "Edit shift" : "Add shift"}
    >
      {editing && (
        <form onSubmit={submit} className="space-y-3" key={s?.id ?? `${editing.employeeId}-${editing.date}`}>
          <Field label="Employee">
            <Select name="employeeId" defaultValue={editing.employeeId}>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date">
            <Input name="date" type="date" required defaultValue={s?.date ?? editing.date} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start">
              <Input name="start" type="time" required defaultValue={s?.start ?? emp?.defaultStart ?? "09:00"} />
            </Field>
            <Field label="End" hint="Earlier than start = overnight">
              <Input name="end" type="time" required defaultValue={s?.end ?? emp?.defaultEnd ?? "17:00"} />
            </Field>
          </div>
          <Field label="Note / position">
            <Input name="note" maxLength={200} defaultValue={s?.note ?? ""} placeholder="e.g. Front desk" />
          </Field>
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-2 pt-1">
            {s && (
              <Button variant="danger" disabled={busy} onClick={() => confirm("Delete this shift?") && run(() => api.delete(`/api/shifts/${s.id}`))}>
                Delete
              </Button>
            )}
            <span className="flex-1" />
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={busy}>
              Save
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
