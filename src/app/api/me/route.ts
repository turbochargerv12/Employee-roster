import { requireActor } from "@/server/auth/current-user";
import { ok, route } from "@/server/http";

export const GET = route(async () => ok(await requireActor()));
