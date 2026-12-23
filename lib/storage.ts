import { randomUUID } from "crypto";
import { sniff } from "@/lib/uploads";

// Supabase Storage, spoken to over its REST API with the service-role key (server only).
// Uploaded photos go straight from the admin's browser into a public bucket through a
// short-lived signed URL, so they never pass through a Vercel function and its 4.5 MB body
// limit. When the two env vars are missing the site falls back to keeping photos in Postgres.

const BUCKET = process.env.SUPABASE_MEDIA_BUCKET || "mriga-media";
// The bucket's own file_size_limit should match this (see DEPLOY.md).
export const MAX_DIRECT_BYTES = 25 * 1024 * 1024;
export const MAX_DIRECT_LABEL = "25MB";

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

export function storageEnabled() {
  return config() !== null;
}

function headers(key: string, extra?: Record<string, string>) {
  return { Authorization: `Bearer ${key}`, apikey: key, ...extra };
}

function encodePath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}

// Each upload gets a fresh, unguessable name under its slot's folder, so a public URL never
// changes content and can be cached for a year.
export function newObjectPath(slot: string, mime: string) {
  return `${slot}/${Date.now()}-${randomUUID().slice(0, 8)}.${EXT[mime] ?? "bin"}`;
}

// Only names this site could have handed out for that slot are accepted back.
export function isObjectPathFor(slot: string, path: string) {
  return new RegExp(`^${slot.replace(/[^\w-]/g, "")}/\\d{10,16}-[0-9a-f]{8}\\.(jpg|png|webp)$`).test(path);
}

export function publicUrl(path: string) {
  const c = config();
  return c ? `${c.url}/storage/v1/object/public/${BUCKET}/${encodePath(path)}` : null;
}

export async function signUpload(path: string) {
  const c = config();
  if (!c) throw new Error("storage not configured");
  const response = await fetch(`${c.url}/storage/v1/object/upload/sign/${BUCKET}/${encodePath(path)}`, {
    method: "POST",
    headers: headers(c.key, { "Content-Type": "application/json" }),
    body: "{}",
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`sign failed: ${response.status}`);
  const data = (await response.json()) as { url?: string };
  if (!data.url) throw new Error("sign failed: no url");
  return `${c.url}/storage/v1${data.url}`;
}

// Reads the first bytes of an uploaded object to check what it really is, and its size.
export async function inspectObject(path: string) {
  const c = config();
  if (!c) return null;
  const response = await fetch(`${c.url}/storage/v1/object/authenticated/${BUCKET}/${encodePath(path)}`, {
    headers: headers(c.key, { Range: "bytes=0-15" }),
    cache: "no-store",
  });
  if (!response.ok) return null;
  const head = new Uint8Array(await response.arrayBuffer()).slice(0, 16);
  const total = response.headers.get("content-range")?.split("/")[1];
  const size = total && /^\d+$/.test(total) ? Number(total) : Number(response.headers.get("content-length") || 0);
  return { mime: sniff(head), size };
}

export async function removeObjects(paths: string[]) {
  const c = config();
  const list = paths.filter(Boolean);
  if (!c || list.length === 0) return;
  const response = await fetch(`${c.url}/storage/v1/object/${BUCKET}`, {
    method: "DELETE",
    headers: headers(c.key, { "Content-Type": "application/json" }),
    body: JSON.stringify({ prefixes: list }),
    cache: "no-store",
  });
  if (!response.ok) console.error(`storage delete failed: ${response.status}`);
}
