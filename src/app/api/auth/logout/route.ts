import { endSession } from "@/server/auth/session";
import { noContent, route } from "@/server/http";

export const POST = route(async () => {
  await endSession();
  return noContent();
});
