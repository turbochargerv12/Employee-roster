# Staff Roster

A weekly staff roster for small teams: plan shifts, see hours at a glance, copy last week, print, and give each person their own login.

## Features

- **Weekly grid**: employees down the side, Mon–Sun across. Click a cell to add a shift; click a shift to edit it. Totals per person, per day and per week. Overnight shifts (e.g. 22:00–06:00) are handled.
- **Rules enforced on the server**: no overlapping shifts for the same person (including across midnight), no shifts for archived employees, valid times and dates only.
- **Copy last week** in one click. Shifts that would clash are skipped and reported.
- **Logins and roles**
  - *Admin*: everything, including managing logins.
  - *Manager*: edits the roster and employees and can view history.
  - *Staff*: view-only, with their own row highlighted when their login is linked to an employee.
- **History**: every change is recorded with who made it and when.
- **Archive, don't delete**: archiving an employee removes their future shifts but keeps past ones for records.

## Architecture

```
src/
  app/                 Next.js App Router
    (app)/             signed-in pages (roster, employees, logins, history)
    login/, setup/     sign-in and first-run admin setup
    api/               REST API: thin handlers that authenticate, validate, then call a service
  components/          React client components (UI only, talks to the API)
  lib/                 code shared by browser and server: date/time maths, permissions, API client
  server/
    db/                Drizzle schema, connection (Postgres or embedded PGlite), migrations runner
    services/          business logic: users, employees, shifts, audit. Each call takes the acting user
                       and checks permissions, so rules can't be bypassed by another route
    auth/              signed, httpOnly session cookies; current-user lookup
    validation.ts      Zod schemas for every input
    http.ts            error-to-HTTP mapping, JSON body parsing, CSRF checks
drizzle/               SQL migrations (generated; commit them)
tests/                 Vitest tests that run the services against a real (in-memory) Postgres
```

Stack: Next.js 16, React 19, TypeScript, Tailwind CSS, Drizzle ORM, PostgreSQL, Zod, jose (sessions), bcrypt (passwords), Vitest. GitHub Actions runs lint, type-check, tests and build on every push.

## Run it locally

Needs Node.js 22 or newer. No database to install: locally it uses an embedded Postgres stored in `.data/`.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first visit asks you to create the admin account.

Other commands: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.

## Deploy to Vercel

1. In Vercel: **Add New → Project** and import this GitHub repo. Keep the defaults.
2. Before (or right after) the first deploy, open the project's **Storage** tab, choose **Neon (Postgres)** and connect it. This sets `DATABASE_URL`.
3. In **Settings → Environment Variables**, add `SESSION_SECRET` with a random value of at least 32 characters. Generate one with `openssl rand -base64 32`.
4. **Deployments → Redeploy**. Each deploy applies database migrations automatically (the `vercel-build` script).
5. Open the site and create your admin account. Then add logins and employees.

## Changing the database

Edit `src/server/db/schema.ts`, then run `npm run db:generate` and commit the new file in `drizzle/`. It's applied on the next deploy, and on the next `npm run dev` locally.
