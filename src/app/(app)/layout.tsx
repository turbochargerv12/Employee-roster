import { Suspense } from "react";
import { NavBar } from "@/components/nav-bar";
import { UserProvider } from "@/components/user-context";
import { requirePageActor } from "@/server/auth/current-user";

/** Every page in (app) needs a signed-in user. The session read streams in behind Suspense. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading…</div>}>
      <SignedIn>{children}</SignedIn>
    </Suspense>
  );
}

async function SignedIn({ children }: { children: React.ReactNode }) {
  const user = await requirePageActor();
  return (
    <UserProvider user={user}>
      <NavBar />
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 print:max-w-none print:p-0">{children}</main>
    </UserProvider>
  );
}
