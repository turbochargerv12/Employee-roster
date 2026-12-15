"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api-client";
import { Button, ErrorText, Field, Input } from "./ui";

/** Sign-in form, or first-run "create the admin account" form when mode is "setup". */
export function AuthForm({ mode }: { mode: "login" | "setup" }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = Object.fromEntries(f.entries());
    setBusy(true);
    setError("");
    try {
      await api.post(mode === "setup" ? "/api/auth/setup" : "/api/auth/login", body);
      router.replace("/");
      router.refresh();
    } catch (err) {
      if (mode === "setup" && err instanceof ApiError && err.code === "CONFLICT") router.replace("/login");
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <div className="m-auto w-full max-w-sm p-4">
      <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-lg font-semibold">Staff Roster</h1>
          <p className="text-sm text-slate-500">
            {mode === "setup" ? "Welcome! Create the first admin account to get started." : "Sign in to see the roster."}
          </p>
        </div>
        {mode === "setup" && (
          <Field label="Your name">
            <Input name="name" required autoComplete="name" />
          </Field>
        )}
        <Field label="Email">
          <Input name="email" type="email" required autoComplete="email" autoFocus />
        </Field>
        <Field label="Password" hint={mode === "setup" ? "At least 8 characters" : undefined}>
          <Input
            name="password"
            type="password"
            required
            minLength={mode === "setup" ? 8 : undefined}
            autoComplete={mode === "setup" ? "new-password" : "current-password"}
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" variant="primary" disabled={busy} className="w-full">
          {busy ? "Please wait…" : mode === "setup" ? "Create admin account" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}
