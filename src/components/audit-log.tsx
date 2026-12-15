"use client";

import { useEffect, useState } from "react";
import { api, type AuditRow } from "@/lib/api-client";
import { Button, Card, ErrorText, PageHeader } from "./ui";

const PAGE = 100;

function describe(row: AuditRow): string {
  const d = row.details as Record<string, unknown>;
  const pick = (o: unknown) => {
    const x = o as Record<string, unknown> | undefined;
    return x?.date ? `${x.date} ${x.start ?? ""}${x.end ? `–${x.end}` : ""}` : "";
  };
  switch (`${row.action}:${row.entity}`) {
    case "copy_week:roster":
      return `Copied week ${d.from} → ${d.to} (${d.copied} copied, ${d.skipped} skipped)`;
    case "update:shift":
      return `${pick(d.before)} → ${JSON.stringify(d.after)}`;
    case "create:shift":
    case "delete:shift":
      return pick(d);
    default:
      return Object.entries(d)
        .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
        .join(", ");
  }
}

export function AuditLog() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function more(before?: string) {
    try {
      const page = await api.get<AuditRow[]>(`/api/audit?limit=${PAGE}${before ? `&before=${encodeURIComponent(before)}` : ""}`);
      setRows((r) => (before ? [...r, ...page] : page));
      setDone(page.length < PAGE);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void more();
  }, []);

  return (
    <>
      <PageHeader title="History" />
      <p className="mb-3 text-sm text-slate-500">Every change to the roster, employees and logins, newest first.</p>
      <ErrorText>{error}</ErrorText>
      <Card>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="p-3">When</th>
              <th className="p-3">Who</th>
              <th className="p-3">What</th>
              <th className="p-3">Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-100 align-top">
                <td className="p-3 whitespace-nowrap text-slate-500">{new Date(r.at).toLocaleString()}</td>
                <td className="p-3">{r.actorName ?? "—"}</td>
                <td className="p-3 whitespace-nowrap">
                  {r.action.replace("_", " ")} {r.entity}
                </td>
                <td className="p-3 break-all text-slate-600">{describe(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {!done && rows.length > 0 && (
        <div className="mt-3 text-center">
          <Button onClick={() => more(rows.at(-1)!.at)}>Load older</Button>
        </div>
      )}
    </>
  );
}
