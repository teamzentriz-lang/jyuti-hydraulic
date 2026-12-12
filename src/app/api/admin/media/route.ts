import { randomUUID } from "crypto";
import { desc, ilike, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { CmsError } from "@/db/errors";
import { media, mediaBlobs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/authorization";
import { revalidatePublicSite } from "@/lib/cms/revalidate-public";
import { deleteStoredObject, saveUpload, storedFilenameFromUpload } from "@/lib/storage";
import { assertStorageReadyForUploads } from "@/lib/storage/config";
import { assertUpload } from "@/lib/storage/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  if (!hasPermission(user, "media.manage")) return NextResponse.json({ error: "You do not have access to media." }, { status: 403 });

  const params = new URL(request.url).searchParams;
  const q = params.get("q")?.trim().replace(/[%_]/g, "") ?? "";
  const limitRaw = Number(params.get("limit") ?? "100");
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 200) : 100;
  const db = getDb();
  const rows = await db
    .select({
      id: media.id,
      url: media.url,
      filename: media.filename,
      originalName: media.originalName,
      alt: media.alt,
      mimeType: media.mimeType,
      storageDriver: media.storageDriver,
    })
    .from(media)
    .where(
      q
        ? or(
            ilike(media.filename, `%${q}%`),
            ilike(media.alt, `%${q}%`),
            ilike(media.originalName, `%${q}%`),
          )
        : undefined,
    )
    // Prefer R2-backed rows in the picker so missing local placeholders are not first.
    .orderBy(sql`case when ${media.storageDriver} = 'r2' then 0 else 1 end`, desc(media.createdAt))
    .limit(limit);

  return NextResponse.json({
    items: rows.map((row) => ({
      id: row.id,
      url: row.url,
      filename: row.filename,
      originalName: row.originalName,
      alt: row.alt,
      mimeType: row.mimeType,
      storageDriver: row.storageDriver,
    })),
  });
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Sign in again." }, { status: 401 });
    if (!hasPermission(user, "media.manage")) return NextResponse.json({ error: "You do not have access to media." }, { status: 403 });

    // Fail fast when R2 is selected but misconfigured — never write a local row by accident.
    const activeDriver = assertStorageReadyForUploads();

    const form = await request.formData();
    const files = form.getAll("files").filter((file): file is File => file instanceof File);
    if (!files.length) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
    if (files.length > 20) return NextResponse.json({ error: "Upload up to 20 files at a time." }, { status: 400 });

    const db = getDb();
    const prefix = form.get("prefix")?.toString().trim() || form.get("folder")?.toString().trim() || undefined;
    const items = [];
    for (const file of files) {
      const id = randomUUID();
      const useDatabaseStorage = Boolean(process.env.VERCEL) && activeDriver === "local";

      if (useDatabaseStorage) {
        assertUpload(file);
        const bytes = Buffer.from(await file.arrayBuffer());
        const filename = storedFilenameFromUpload(file.name);
        const [row] = await db.transaction(async (tx) => {
          const [created] = await tx
            .insert(media)
            .values({
              id,
              filename,
              originalName: file.name,
              alt: "",
              mimeType: file.type,
              size: bytes.length,
              storageDriver: "local",
              storageKey: `database/${id}/${filename}`,
              url: `/api/media/${id}`,
              folder: prefix ?? "",
              uploadedById: user.id,
            })
            .returning({
              id: media.id,
              url: media.url,
              filename: media.filename,
              alt: media.alt,
              mimeType: media.mimeType,
            });
          await tx.insert(mediaBlobs).values({
            mediaId: id,
            dataBase64: bytes.toString("base64"),
          });
          return [created];
        });
        if (row) items.push(row);
        continue;
      }

      const stored = await saveUpload(file, id, { prefix });

      try {
        const [row] = await db
          .insert(media)
          .values({
            id,
            filename: stored.filename,
            originalName: file.name,
            alt: "",
            mimeType: stored.mimeType,
            size: stored.size,
            storageDriver: stored.storageDriver,
            storageKey: stored.storageKey,
            url: stored.url,
            folder: prefix ?? "",
            uploadedById: user.id,
          })
          .returning({
            id: media.id,
            url: media.url,
            filename: media.filename,
            alt: media.alt,
            mimeType: media.mimeType,
          });
        if (row) items.push(row);
      } catch (error) {
        await deleteStoredObject(stored.storageDriver, stored.storageKey).catch((cleanupError) => {
          console.error("Upload rollback failed", cleanupError);
        });
        throw error;
      }
    }

    revalidatePublicSite();

    return NextResponse.json({ items });
  } catch (error) {
    const message =
      error instanceof CmsError
        ? error.message
        : error instanceof Error
          ? `Upload failed: ${error.message}`
          : "Upload failed.";
    if (!(error instanceof CmsError)) console.error(error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
