// Typed fetch wrapper for the browser. Throws ApiError with the server's message.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (res.status === 401 && !url.startsWith("/api/auth/")) {
    // Session expired: a full reload clears all client state. eslint-disable-next-line is intentional.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.code ?? "ERROR", data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  get: <T>(url: string) => request<T>("GET", url),
  post: <T>(url: string, body?: unknown) => request<T>("POST", url, body ?? {}),
  patch: <T>(url: string, body: unknown) => request<T>("PATCH", url, body),
  delete: (url: string) => request<void>("DELETE", url),
};

// Shapes returned by the API (dates arrive as ISO strings).
export interface Employee {
  id: string;
  name: string;
  position: string;
  color: string;
  defaultStart: string;
  defaultEnd: string;
  userId: string | null;
  archived: boolean;
}
export interface Shift {
  id: string;
  employeeId: string;
  date: string;
  start: string;
  end: string;
  note: string;
}
export interface RosterWeek {
  week: string;
  employees: Employee[];
  shifts: Shift[];
}
export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: "admin" | "manager" | "staff";
  active: boolean;
  createdAt: string;
}
export interface AuditRow {
  id: string;
  at: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: Record<string, unknown>;
  actorName: string | null;
}
