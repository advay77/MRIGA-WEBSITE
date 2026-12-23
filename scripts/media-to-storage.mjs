// Moves photos that were uploaded before Supabase Storage was set up (kept as bytes in the
// MediaAsset table) into the storage bucket, then clears their bytes from Postgres.
// Safe to run more than once: rows that already have a storage path are skipped.
//   npm run media:to-storage
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucket = process.env.SUPABASE_MEDIA_BUCKET || "mriga-media";
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  process.exit(1);
}

const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const prisma = new PrismaClient();
let moved = 0;
try {
  const rows = await prisma.mediaAsset.findMany({ where: { path: null, NOT: { bytes: null } }, select: { slot: true, mime: true } });
  for (const { slot, mime } of rows) {
    const row = await prisma.mediaAsset.findUnique({ where: { slot }, select: { bytes: true, updatedAt: true } });
    if (!row?.bytes) continue;
    const path = `${slot}/${Date.now()}-${randomUUID().slice(0, 8)}.${EXT[mime] ?? "jpg"}`;
    const response = await fetch(`${url}/storage/v1/object/${bucket}/${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": mime, "Cache-Control": "max-age=31536000" },
      body: row.bytes,
    });
    if (!response.ok) {
      console.error(`${slot}: upload failed (${response.status}) ${await response.text()}`);
      continue;
    }
    // Only clear the bytes if nobody replaced the photo meanwhile.
    const { count } = await prisma.mediaAsset.updateMany({ where: { slot, updatedAt: row.updatedAt }, data: { path, bytes: null, size: row.bytes.length } });
    console.log(count ? `${slot}: moved (${Math.round(row.bytes.length / 1024)} KB)` : `${slot}: changed meanwhile, left as is`);
    moved += count;
  }
  console.log(`Done. ${moved} of ${rows.length} photo(s) moved to storage.`);
} finally {
  await prisma.$disconnect();
}
