import { assertSafeStorageKey } from "./keys";

// These imports were copied under their original keys to this public bucket.
// Some installations still have the pre-migration media rows.
const migrationOrigin = "https://pub-90435c255e76480fa0f8d1cef7fcd7d3.r2.dev";

export async function findMigratedObject(key: string, mimeType: string) {
  if (!key.startsWith("wordpress/") && !key.startsWith("library/")) return null;
  try {
    assertSafeStorageKey(key);
    const url = migrationOrigin + "/" + key.split("/").map(encodeURIComponent).join("/");
    const result = await fetch(url, {
      method: "HEAD",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    const type = result.headers.get("content-type")?.split(";")[0].trim();
    return result.ok && type === mimeType ? url : null;
  } catch {
    return null;
  }
}
