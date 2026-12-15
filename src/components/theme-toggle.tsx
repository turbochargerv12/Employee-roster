"use client";

import { Button } from "./ui";

/** Runs before first paint (from the root layout): saved choice, else the system setting. */
export const THEME_SCRIPT = `try{var t=localStorage.theme;if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export function ThemeToggle() {
  function toggle() {
    const dark = document.documentElement.classList.toggle("dark");
    localStorage.theme = dark ? "dark" : "light";
  }
  // The icon follows the .dark class via CSS, so it needs no state and can't mismatch on hydration.
  return (
    <Button variant="ghost" onClick={toggle} aria-label="Toggle dark mode" title="Toggle dark mode">
      <span className="dark:hidden" aria-hidden>☾</span>
      <span className="hidden dark:inline" aria-hidden>☀</span>
    </Button>
  );
}
