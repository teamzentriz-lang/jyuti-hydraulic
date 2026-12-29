export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { assertProductionStorageConfig } = await import("@/lib/storage/config");
  try {
    assertProductionStorageConfig();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid storage configuration.";
    // Never log credential values — CmsError messages name env keys only.
    console.error(`[storage] Production storage configuration error: ${message}`);
    throw error;
  }

  if (process.env.NODE_ENV !== "production" ||
      process.env.NEXT_PHASE === "phase-production-build" ||
      process.env.VERCEL || !process.env.DATABASE_URL) return;

  const { siteOrigin } = await import("./lib/paths");
  if (!/^https?:\/\/(www\.)?jyotihydraulic\.com$/i.test(siteOrigin())) return;
  const { getDb, withDatabaseRetry } = await import("./db");
  try {
    const { ensureProductDetails } = await import("./db/product-details");
    await withDatabaseRetry(() => ensureProductDetails(getDb()));
    const { applyVerifiedRatings } = await import("./db/verified-ratings");
    console.info("[product-ratings]", await withDatabaseRetry(() => applyVerifiedRatings(getDb())));
  } catch (error) {
    const cause = (error as { cause?: { code?: string } }).cause;
    console.error("[product-details] Run npm run db:migrate-product-details", cause?.code ?? (error as Error).name);
  }
  if (process.env.SKIP_WP_REPAIR === "1") return;
  try {
    const { repairDecemberImport } = await import("./db/repair-december");
    const result = await withDatabaseRetry(() => repairDecemberImport(getDb()));
    console.info("[wp-dec22]", result);
  } catch (error) {
    // Keep the previous content available. No completion marker survives a rollback.
    const cause = (error as { cause?: { code?: string } }).cause;
    console.error("[wp-dec22] Repair failed; check database and restart.", cause?.code ?? (error as Error).name);
  }
}
