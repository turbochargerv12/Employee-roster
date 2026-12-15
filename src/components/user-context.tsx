"use client";

import { createContext, use, type ReactNode } from "react";
import type { Role } from "@/lib/permissions";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

const UserContext = createContext<SessionUser | null>(null);

export function UserProvider({ user, children }: { user: SessionUser; children: ReactNode }) {
  return <UserContext value={user}>{children}</UserContext>;
}

export function useUser(): SessionUser {
  const user = use(UserContext);
  if (!user) throw new Error("useUser must be used inside UserProvider");
  return user;
}
