// Role-based permissions, shared so the UI hides what the API would refuse anyway.
export type Role = "admin" | "manager" | "staff";

const RULES = {
  "roster:read": ["admin", "manager", "staff"],
  "roster:write": ["admin", "manager"],
  "employees:write": ["admin", "manager"],
  "audit:read": ["admin", "manager"],
  "users:manage": ["admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof RULES;

export function can(role: Role, permission: Permission): boolean {
  return (RULES[permission] as readonly Role[]).includes(role);
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  manager: "Manager",
  staff: "Staff (view only)",
};
