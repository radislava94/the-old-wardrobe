import { closeDb, getDb } from "../lib/db/client";
import { seedBlogFromFiles } from "../lib/journal/seed";
import "./load-env";

async function main() {
  if (!process.env.DATABASE_URL?.trim()) {
    console.error("DATABASE_URL is not set. Blog seed did not run.");
    process.exit(1);
  }
  const result = await seedBlogFromFiles(getDb());
  console.log(result === "seeded" ? "Blog articles copied from files." : "Blog articles already stored.");
  await closeDb();
}

main().catch(async () => {
  console.error("Blog seed failed.");
  await closeDb();
  process.exit(1);
});
