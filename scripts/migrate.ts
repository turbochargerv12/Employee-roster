// Applies database migrations. Runs automatically on Vercel before each build (see "vercel-build").
import { migratePostgres } from "../src/server/db/connect";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.log("DATABASE_URL not set: skipping migrations (local dev migrates its embedded database on startup).");
    return;
  }
  await migratePostgres(url);
  console.log("Migrations applied.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
