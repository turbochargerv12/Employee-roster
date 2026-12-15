import { can, type Permission, type Role } from "@/lib/permissions";
import { forbidden } from "./errors";

/** The signed-in user performing an action. Every service call receives one. */
export interface Actor {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export function assertCan(actor: Actor, permission: Permission): void {
  if (!can(actor.role, permission)) throw forbidden();
}
