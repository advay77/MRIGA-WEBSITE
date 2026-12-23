import { getSession } from "@/lib/auth";
import { sameOrigin } from "@/lib/guards";
import { mediaSlot } from "@/lib/site-copy";
import { MAX_DIRECT_BYTES, newObjectPath, signUpload, storageEnabled } from "@/lib/storage";

export const dynamic = "force-dynamic";

const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

// Step 1 of a photo upload: an admin asks for a ticket, and gets a short-lived signed URL to
// put the file straight into the storage bucket. Step 2 is the browser's upload; step 3 is
// commitMedia, which checks the stored bytes before the photo goes live.
export async function POST(request: Request) {
  const json = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!(await sameOrigin())) return json(403, { error: "forbidden" });
  const session = await getSession();
  if (session?.user.role !== "ADMIN") return json(401, { error: "sign in again" });
  if (!storageEnabled()) return json(503, { error: "direct upload is off" });

  let input: { slot?: unknown; type?: unknown; size?: unknown };
  try {
    input = await request.json();
  } catch {
    return json(400, { error: "bad request" });
  }
  const slot = mediaSlot(String(input.slot ?? ""));
  const type = String(input.type ?? "");
  const size = Number(input.size);
  if (!slot) return json(400, { error: "unknown photo slot" });
  if (!TYPES.has(type)) return json(400, { error: "Use a JPG, PNG, or WEBP image." });
  if (!Number.isFinite(size) || size < 1 || size > MAX_DIRECT_BYTES) return json(400, { error: "That photo is too large." });

  const path = newObjectPath(slot.id, type);
  try {
    return json(200, { path, url: await signUpload(path) });
  } catch (error) {
    console.error("media sign failed", error);
    return json(502, { error: "Storage did not answer. Try again." });
  }
}
