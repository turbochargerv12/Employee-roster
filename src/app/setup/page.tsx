import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Set up · Staff Roster" };

/** First run only; the API refuses once any user exists. */
export default function SetupPage() {
  return <AuthForm mode="setup" />;
}
