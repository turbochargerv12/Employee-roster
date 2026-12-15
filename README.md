# Staff Roster

A weekly employee roster: add staff, click a cell to add a shift, see hours per person and per day, copy last week, print.

No build step and no dependencies: `index.html` is the whole app, `api/roster.js` is one Vercel function that stores the roster in Upstash Redis.

## Deploy to Vercel

1. Push this folder to a GitHub repo (or run `npx vercel` in it).
2. In Vercel: **Add New → Project**, import the repo, keep the defaults, **Deploy**.
3. In the project: **Storage → Create Database → Upstash (Redis)** → connect it to the project. This adds the `KV_REST_API_URL` / `KV_REST_API_TOKEN` env vars for you. Free tier is plenty.
4. **Settings → Environment Variables**: add `ROSTER_PASSWORD` with a password your staff/managers will use. Without it, anyone with the URL can edit the roster.
5. **Deployments → Redeploy** so the new env vars take effect.

## Notes

- Everyone shares one password; it's remembered in each browser.
- If two people save at the same moment, the second gets a "someone else changed it" message and the latest roster is reloaded, so nothing is silently overwritten.
- Shifts that end before they start (e.g. 22:00–06:00) count as overnight.
