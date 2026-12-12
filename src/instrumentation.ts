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
}
