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
      process.env.VERCEL || !process.env.DATABASE_URL ||
      process.env.SKIP_WP_REPAIR === "1") return;

  const { siteOrigin } = await import("./lib/paths");
  if (!/^https?:\/\/(www\.)?jyotihydraulic\.com$/i.test(siteOrigin())) return;
  try {
    const { getDb, withDatabaseRetry } = await import("./db");
    const { repairDecemberImport } = await import("./db/repair-december");
    const result = await withDatabaseRetry(() => repairDecemberImport(getDb()));
    console.info("[wp-dec22]", result);
  } catch (error) {
    // Keep the previous content available. No completion marker survives a rollback.
    const cause = (error as { cause?: { code?: string } }).cause;
    console.error("[wp-dec22] Repair failed; check database and restart.", cause?.code ?? (error as Error).name);
  }
}
