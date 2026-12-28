import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env" });
config({ path: ".env.local", override: true });

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const db = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
  try {
    await db.begin(async (tx) => {
      await tx.unsafe(`
        SET LOCAL lock_timeout = '5s';
        ALTER TABLE products
          ADD COLUMN IF NOT EXISTS rating double precision,
          ADD COLUMN IF NOT EXISTS rating_count integer,
          ADD COLUMN IF NOT EXISTS shipping_area text;
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM pg_attribute
            WHERE attrelid = 'products'::regclass AND attname = 'rating'
              AND atttypid = 'integer'::regtype
          ) THEN
            ALTER TABLE products ALTER COLUMN rating TYPE double precision;
          END IF;
        END $$;
      `);
    });
    console.log("Product detail fields are ready.");
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
