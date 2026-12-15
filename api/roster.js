// Vercel serverless function: GET/PUT the whole roster as one JSON blob in Upstash Redis.
// Env vars (set automatically when you add Upstash Redis from the Vercel Marketplace):
//   KV_REST_API_URL + KV_REST_API_TOKEN  (or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN)
// Optional: ROSTER_PASSWORD — if set, every request must send it in the x-roster-password header.

const URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = "roster:v1";

async function redis(cmd) {
  const r = await fetch(URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error(`Redis ${r.status}`);
  return (await r.json()).result;
}

const empty = () => ({ version: 0, employees: [], shifts: [] });

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const pw = process.env.ROSTER_PASSWORD;
  if (pw && req.headers["x-roster-password"] !== pw) return res.status(401).json({ error: "Wrong password" });
  if (!URL || !TOKEN) return res.status(500).json({ error: "Database not connected: add Upstash Redis in Vercel → Storage" });

  try {
    const raw = await redis(["GET", KEY]);
    const current = raw ? JSON.parse(raw) : empty();

    if (req.method === "GET") return res.status(200).json(current);

    if (req.method === "PUT") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      if (!body || !Array.isArray(body.employees) || !Array.isArray(body.shifts))
        return res.status(400).json({ error: "Bad roster data" });
      // Someone else saved since this client loaded: refuse so their changes aren't overwritten.
      if (body.version !== current.version) return res.status(409).json(current);
      const next = { version: current.version + 1, employees: body.employees, shifts: body.shifts };
      await redis(["SET", KEY, JSON.stringify(next)]);
      return res.status(200).json(next);
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).end();
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
