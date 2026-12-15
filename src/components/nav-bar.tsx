"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { can, ROLE_LABELS } from "@/lib/permissions";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "./ui";
import { useUser } from "./user-context";

export function NavBar() {
  const user = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const links = [
    { href: "/dashboard", label: "Dashboard", show: true },
    { href: "/", label: "Roster", show: true },
    { href: "/employees", label: "Employees", show: can(user.role, "employees:write") },
    { href: "/users", label: "Logins", show: can(user.role, "users:manage") },
    { href: "/audit", label: "History", show: can(user.role, "audit:read") },
  ].filter((l) => l.show);

  async function logout() {
    await api.post("/api/auth/logout");
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-1 px-4 py-2">
        <span className="mr-4 font-semibold text-slate-900">Staff Roster</span>
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded-md px-3 py-1.5 text-sm ${pathname === l.href ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:bg-slate-50"}`}
          >
            {l.label}
          </Link>
        ))}
        <span className="ml-auto mr-2 text-right text-xs leading-tight text-slate-500">
          {user.name}
          <br />
          {ROLE_LABELS[user.role]}
        </span>
        <ThemeToggle />
        <Button variant="ghost" onClick={logout}>
          Sign out
        </Button>
      </div>
    </header>
  );
}
