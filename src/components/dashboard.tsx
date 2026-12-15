"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type RosterWeek } from "@/lib/api-client";
import { OVERTIME_HOURS, pctChange, positionBreakdown, weekStats, type WeekStats } from "@/lib/roster-stats";
import { addDays, formatHours, mondayOf, today, weekDates, WEEKDAYS } from "@/lib/time";
import { Button, Card, ErrorText, PageHeader } from "./ui";

const fmtDate = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00`).toLocaleDateString(undefined, o);

export function Dashboard() {
  const [week, setWeek] = useState(() => mondayOf(today()));
  const [data, setData] = useState<{ week: string; now: RosterWeek; prev: RosterWeek } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    Promise.all([api.get<RosterWeek>(`/api/roster?week=${week}`), api.get<RosterWeek>(`/api/roster?week=${addDays(week, -7)}`)])
      .then(([now, prev]) => live && setData({ week, now, prev }))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [week]);

  const dates = weekDates(week);
  const title = `${fmtDate(dates[0], { day: "numeric", month: "short" })} – ${fmtDate(dates[6], { day: "numeric", month: "short", year: "numeric" })}`;
  const ready = data?.week === week ? data : null;
  const now = ready && weekStats(ready.now);
  const prev = ready && weekStats(ready.prev);

  return (
    <>
      <PageHeader title={title}>
        <Button onClick={() => setWeek(addDays(week, -7))} aria-label="Previous week">◀</Button>
        <Button onClick={() => setWeek(mondayOf(today()))}>This week</Button>
        <Button onClick={() => setWeek(addDays(week, 7))} aria-label="Next week">▶</Button>
      </PageHeader>
      <ErrorText>{error}</ErrorText>
      {!now || !prev || !ready ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : (
        <div className="space-y-4">
          <Insights stats={now} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Employees" value={now.activeEmployees} rows={[["Scheduled this week", now.scheduledEmployees], ["Not scheduled", Math.max(now.activeEmployees - now.scheduledEmployees, 0)]]} />
            <Kpi label="Shifts" value={now.shifts} change={pctChange(now.shifts, prev.shifts)} rows={[["Last week", prev.shifts]]} />
            <Kpi label="Scheduled hours" value={formatHours(now.hours)} change={pctChange(now.hours, prev.hours)} rows={[["Last week", formatHours(prev.hours)]]} />
            <Kpi label="Avg hours / person" value={formatHours(now.avgHours)} change={pctChange(now.avgHours, prev.avgHours)} rows={[[`Over ${OVERTIME_HOURS}h`, now.overtime.length]]} />
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <TeamByPosition week={ready.now} />
            <HoursByDay dates={dates} now={now.hoursByDay} prev={prev.hoursByDay} total={now.hours} />
          </div>
          <HoursByPerson stats={now} />
        </div>
      )}
    </>
  );
}

function Insights({ stats }: { stats: WeekStats }) {
  const notes: string[] = [];
  if (stats.overtime.length)
    notes.push(`${stats.overtime.map((o) => `${o.employee.name} (${formatHours(o.hours)})`).join(", ")} ${stats.overtime.length === 1 ? "is" : "are"} over ${OVERTIME_HOURS} hours.`);
  if (stats.emptyDays.length && stats.emptyDays.length < 7)
    notes.push(`No shifts on ${stats.emptyDays.map((d) => fmtDate(d, { weekday: "long" })).join(", ")}.`);
  if (stats.shifts === 0) notes.push("Nothing scheduled this week yet.");
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-600/20 bg-blue-50 px-4 py-2.5 text-sm text-slate-700">
      <span aria-hidden>💡</span>
      <span className="font-medium text-blue-700">Insight:</span>
      <span className="mr-auto">{notes.length ? notes.join(" ") : `Every day has cover and nobody is over ${OVERTIME_HOURS} hours.`}</span>
      <Link href="/" className="font-medium text-blue-700 hover:underline">Open roster →</Link>
    </div>
  );
}

function Kpi({ label, value, change, rows }: { label: string; value: string | number; change?: number | null; rows: [string, string | number][] }) {
  return (
    <Card className="p-4">
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <div className="mt-2 flex items-center gap-2">
        <span className="text-3xl font-semibold tabular-nums">{value}</span>
        {change != null && Math.round(change) !== 0 && (
          // Neutral pill: more hours isn't inherently good or bad, so no status colour.
          <span className="rounded-md border border-slate-200 px-1.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
            {change > 0 ? "▲" : "▼"} {Math.abs(Math.round(change))}% <span className="sr-only">vs last week</span>
          </span>
        )}
      </div>
      <dl className="mt-3 space-y-1 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between">
            <dt className="text-slate-500">{k}</dt>
            <dd className="font-medium tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function TeamByPosition({ week }: { week: RosterWeek }) {
  const slices = positionBreakdown(week.employees);
  const total = slices.reduce((n, s) => n + s.count, 0);
  // Conic gradient with a thin surface-coloured gap between slices.
  const GAP = slices.length > 1 ? 1.5 : 0;
  const deg = (n: number) => (slices.slice(0, n).reduce((a, s) => a + s.count, 0) / total) * 360;
  const stops = slices.flatMap((_, i) => {
    const [from, to] = [deg(i), deg(i + 1)];
    return [`var(--chart-${i + 1}) ${from}deg ${to - GAP}deg`, `var(--color-white) ${to - GAP}deg ${to}deg`];
  });
  return (
    <Card className="p-4">
      <h2 className="text-sm font-medium text-slate-600">Team by position</h2>
      {total === 0 ? (
        <p className="mt-6 text-sm text-slate-500">No active employees.</p>
      ) : (
        <>
          <div className="relative mx-auto my-4 size-36 rounded-full" style={{ background: `conic-gradient(${stops.join(",")})` }} role="img" aria-label={slices.map((s) => `${s.label}: ${s.count}`).join(", ")}>
            <div className="absolute inset-4 grid place-items-center rounded-full bg-white text-center">
              <div>
                <div className="text-2xl font-semibold tabular-nums">{total}</div>
                <div className="text-xs text-slate-500">employees</div>
              </div>
            </div>
          </div>
          <ul className="space-y-1.5 text-sm">
            {slices.map((s, i) => (
              <li key={s.label} className="flex items-center gap-2 rounded-md border border-slate-200 px-2.5 py-1.5">
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: `var(--chart-${i + 1})` }} />
                <span className="mr-auto truncate">{s.label}</span>
                <span className="font-medium tabular-nums">{s.count}</span>
                <span className="w-10 text-right text-slate-500 tabular-nums">{Math.round((s.count / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

function niceMax(v: number): number {
  if (v <= 0) return 8;
  const step = v <= 16 ? 4 : v <= 40 ? 10 : v <= 80 ? 20 : 50;
  return Math.ceil(v / step) * step;
}

function HoursByDay({ dates, now, prev, total }: { dates: string[]; now: number[]; prev: number[]; total: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...now, ...prev));
  const ticks = [max, (max * 3) / 4, max / 2, max / 4, 0];
  const todayIso = today();
  return (
    <Card className="p-4 lg:col-span-2">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-sm font-medium text-slate-600">Scheduled hours by day</h2>
        <span className="ml-auto flex items-center gap-3 text-xs text-slate-500">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: "var(--chart-muted)" }} />Last week</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: "var(--chart-1)" }} />This week</span>
        </span>
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{formatHours(total)} <span className="text-sm font-normal text-slate-500">this week</span></p>
      <div className="mt-4 flex h-56 gap-2">
        <div className="relative flex-1">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t" style={{ bottom: `${(t / max) * 100}%`, borderColor: t === 0 ? "var(--color-slate-400)" : "var(--chart-grid)" }} />
          ))}
          <div className="absolute inset-0 grid grid-cols-7">
            {dates.map((d, i) => (
              <div
                key={d}
                className={`relative flex items-end justify-center gap-0.5 rounded-t-md ${hover === i || d === todayIso ? "bg-blue-50/60" : ""}`}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                tabIndex={0}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${WEEKDAYS[i]}: ${formatHours(now[i])} this week, ${formatHours(prev[i])} last week`}
              >
                <div className="w-3 rounded-t sm:w-4" style={{ height: `${(prev[i] / max) * 100}%`, background: "var(--chart-muted)" }} />
                <div className="w-3 rounded-t sm:w-4" style={{ height: `${(now[i] / max) * 100}%`, background: "var(--chart-1)" }} />
                {hover === i && (
                  <div className="pointer-events-none absolute bottom-full z-10 mb-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg">
                    <div className="font-medium">{fmtDate(d, { weekday: "long", day: "numeric", month: "short" })}</div>
                    <div className="tabular-nums">This week: {formatHours(now[i])}</div>
                    <div className="text-slate-500 tabular-nums">Last week: {formatHours(prev[i])}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="relative w-8 text-xs text-slate-500 tabular-nums">
          {ticks.map((t) => (
            <span key={t} className="absolute translate-y-1/2" style={{ bottom: `${(t / max) * 100}%` }}>{t}h</span>
          ))}
        </div>
      </div>
      <div className="mr-10 mt-2 grid grid-cols-7 text-center text-xs">
        {dates.map((d, i) => (
          <span key={d} className={d === todayIso ? "font-semibold text-blue-700" : "text-slate-500"}>{WEEKDAYS[i]}</span>
        ))}
      </div>
    </Card>
  );
}

function HoursByPerson({ stats }: { stats: WeekStats }) {
  const max = Math.max(OVERTIME_HOURS, ...stats.hoursByEmployee.map((x) => x.hours));
  return (
    <Card className="p-4">
      <h2 className="text-sm font-medium text-slate-600">Hours per person</h2>
      {stats.hoursByEmployee.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No shifts this week.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {stats.hoursByEmployee.map(({ employee, hours }) => (
            <li key={employee.id} className="grid grid-cols-[9rem_1fr_6.5rem] items-center gap-3 text-sm">
              <span className="truncate">{employee.name}</span>
              <span className="relative h-2.5 rounded-full bg-slate-100">
                <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(hours / max) * 100}%`, background: employee.color }} />
                {/* marker at the overtime threshold */}
                <span className="absolute -inset-y-1 w-px bg-slate-400" style={{ left: `${(OVERTIME_HOURS / max) * 100}%` }} title={`${OVERTIME_HOURS}h`} />
              </span>
              <span className="text-right tabular-nums">
                {formatHours(hours)}
                {hours > OVERTIME_HOURS && <span className="ml-1.5 text-xs font-medium text-red-700">⚠ over</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
