import { config } from "dotenv";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../src/db/schema";
import { ensureProductDetails } from "../src/db/product-details";

config({ path: [".env.local", ".env"] });

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const db = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
  try {
    await ensureProductDetails(drizzle(db, { schema }));
    console.log("Product detail fields are ready.");
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
