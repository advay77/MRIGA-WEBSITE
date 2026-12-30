"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { clearSession, getSession } from "@/lib/auth";
import { SITE_CONTENT_TAG } from "@/lib/content";
import { prisma } from "@/lib/db";
import { clearLimit, hit, sameOrigin } from "@/lib/guards";
import { ACCESSORY_LIMITS, ENQUIRY_KIND, enquiryPath, isAccessoryCategory, parseAccessorySlot, photoSlotOf, priceRupees, uploadedPhoto } from "@/lib/accessories";
import { MODEL_IDS } from "@/lib/specs";
import { randomInt } from "crypto";
import { Prisma } from "@prisma/client";
import { hashPassword, verifyPassword } from "@/lib/password";
import { normalizePhone } from "@/lib/validators";
import { CONTENT_FIELDS, CONTENT_GROUPS, mediaSlot } from "@/lib/site-copy";
import { fromIstInput, isOrderStatus, isStatus, NOTE_MAX, ORDER_BATTERIES, ORDER_MODELS, orderStatus, statusInfo, type LeadKind } from "@/lib/leads";
import { MAX_UPLOAD_BYTES, readUpload, safeFileName } from "@/lib/uploads";
import { MAX_DIRECT_BYTES, inspectObject, isObjectPathFor, removeObjects } from "@/lib/storage";
import { safeNext } from "@/lib/validators";
import { whatsappDigits } from "@/lib/whatsapp";
import { modelKey, modelOverrideSchema } from "@/lib/models";
import { isModelId, type ModelId } from "@/lib/specs";

async function adminSession() {
  if (!(await sameOrigin())) return null;
  const session = await getSession();
  return session?.user.role === "ADMIN" ? session : null;
}

// The signed-in desk user, or null. Every action that changes something records it with audit().
const requireAdmin = adminSession;
type Desk = NonNullable<Awaited<ReturnType<typeof adminSession>>>;

// The owner is the desk account from ADMIN_EMAIL. Only the owner adds or blocks staff logins.
function isOwner(desk: Desk) {
  const owner = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(owner && desk.user.email === owner);
}

// Never throws: a logging failure must not undo the change it describes.
async function audit(desk: Desk, action: string, target?: string | null) {
  try {
    await prisma.auditLog.create({ data: { actorId: desk.user.id, actorName: desk.user.name || desk.user.email || "Desk", action: action.slice(0, 200), target: target ? target.slice(0, 200) : null } });
  } catch {
    console.error("audit entry could not be saved");
  }
}

export async function saveSiteContent(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const rows = CONTENT_FIELDS.flatMap((field) => {
    if (!form.has(field.key)) return [];
    const raw = form.get(field.key);
    let value = typeof raw === "string" ? raw.replace(/[<>]/g, "").trim().slice(0, 600) : "";
    if (field.key === "phoneHref") value = value.replace(/[^\d+]/g, "").slice(0, 16);
    if (field.key === "whatsapp") value = whatsappDigits(value).slice(0, 15);
    if ((field.key === "onlinePhone" || field.key === "servicePhone") && value.replace(/\D/g, "").length < 10) value = "";
    if (field.key === "instagram" && value && !/^https:\/\/(www\.)?instagram\.com\//.test(value)) value = field.fallback;
    // A malformed address would produce a broken mailto: link on Contact; drop it instead.
    if (field.key === "email" && value && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(value)) value = "";
    return [{ key: field.key, value: value || field.fallback }];
  });
  if (rows.length > 0) {
    await prisma.$transaction(
      rows.map((row) =>
        prisma.siteSetting.upsert({
          where: { key: row.key },
          create: row,
          update: { value: row.value },
        }),
      ),
    );
    updateTag(SITE_CONTENT_TAG);
    const group = CONTENT_GROUPS.find((item) => item.id === form.get("block"));
    await audit(desk, "Saved website text", group?.title ?? (String(form.get("model") || "") || null));
  }
  const block = CONTENT_GROUPS.find((group) => group.id === form.get("block"))?.id;
  const model = String(form.get("model") || "");
  if (isModelId(model)) redirect(`/admin?section=models&model=${model}&saved=prices#prices`);
  redirect(block ? `/admin?section=website&saved=text&block=${block}#block-${block}` : "/admin?section=website&saved=text");
}

// Where the desk returns after a photo change: the model's page for model and accessory
// photos, the Photos section for the rest.
function slotHome(group: string, slotId = "") {
  const accessory = parseAccessorySlot(slotId);
  if (accessory) return `/admin?section=accessories&item=${accessory.id}`;
  return isModelId(group) ? `/admin?section=models&model=${group}` : "/admin?section=photos";
}

// After an accessory photo upload: put the photo on its accessory (same slot = same place in
// the list). If the accessory was deleted meanwhile, the stray upload is removed.
async function attachAccessoryPhoto(slotId: string) {
  const accessory = parseAccessorySlot(slotId);
  if (!accessory) return;
  const item = await prisma.accessory.findUnique({ where: { id: accessory.id }, select: { photos: true } });
  if (!item) {
    const stray = await prisma.mediaAsset.findUnique({ where: { slot: slotId }, select: { path: true } });
    await prisma.mediaAsset.deleteMany({ where: { slot: slotId } });
    if (stray?.path) await removeObjects([stray.path]);
    return;
  }
  const fresh = uploadedPhoto(slotId);
  const at = item.photos.findIndex((photo) => photoSlotOf(photo) === slotId);
  const photos = at >= 0 ? item.photos.map((photo, index) => (index === at ? fresh : photo)) : [...item.photos, fresh].slice(0, ACCESSORY_LIMITS.photos);
  await prisma.accessory.update({ where: { id: accessory.id }, data: { photos } });
}

export async function saveMedia(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const slot = mediaSlot(String(form.get("slot") || ""));
  const home = slot ? slotHome(slot.group, slot.id) : "/admin?section=photos";
  const failed = slot ? `${home}&saved=photo-error&slot=${slot.id}#photo-${slot.id}` : "/admin?section=photos&saved=photo-error";
  const file = form.get("file");
  if (!slot || !(file instanceof File) || file.size < 1 || file.size > MAX_UPLOAD_BYTES) {
    redirect(failed);
  }
  const { bytes, mime } = await readUpload(file);
  if (!mime) redirect(failed);
  const filename = safeFileName(file.name, "photo");
  const before = await prisma.mediaAsset.findUnique({ where: { slot: slot.id }, select: { path: true } });
  await prisma.mediaAsset.upsert({
    where: { slot: slot.id },
    create: { slot: slot.id, filename, mime, bytes, size: file.size },
    update: { filename, mime, bytes, size: file.size, path: null, width: null, height: null },
  });
  if (before?.path) await removeObjects([before.path]);
  await attachAccessoryPhoto(slot.id);
  updateTag(SITE_CONTENT_TAG);
  await audit(desk, "Uploaded a photo", slot.label);
  redirect(`${home}&saved=${slot.id}&t=${Date.now()}#photo-${slot.id}`);
}

// Step 3 of a direct upload (see app/api/admin/media/sign): the file is already in the bucket.
// Check its real bytes and size there, then point the slot at it and drop the old object.
export async function commitMedia(input: { slot: string; path: string; name: string; width?: number; height?: number }) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const slot = mediaSlot(String(input.slot || ""));
  if (!slot) redirect("/admin?section=photos&saved=photo-error");
  const home = slotHome(slot.group, slot.id);
  const failed = `${home}&saved=photo-error&slot=${slot.id}#photo-${slot.id}`;
  const path = String(input.path || "");
  if (!isObjectPathFor(slot.id, path)) redirect(failed);
  const stored = await inspectObject(path);
  if (!stored?.mime || stored.size < 1 || stored.size > MAX_DIRECT_BYTES) {
    await removeObjects([path]);
    redirect(failed);
  }
  const dimension = (value: unknown) => (Number.isInteger(value) && Number(value) > 0 && Number(value) < 20000 ? Number(value) : null);
  const filename = safeFileName(String(input.name || ""), "photo");
  const before = await prisma.mediaAsset.findUnique({ where: { slot: slot.id }, select: { path: true } });
  const data = { filename, mime: stored.mime, bytes: null, path, size: stored.size, width: dimension(input.width), height: dimension(input.height) };
  await prisma.mediaAsset.upsert({ where: { slot: slot.id }, create: { slot: slot.id, ...data }, update: data });
  if (before?.path && before.path !== path) await removeObjects([before.path]);
  await attachAccessoryPhoto(slot.id);
  updateTag(SITE_CONTENT_TAG);
  await audit(desk, "Uploaded a photo", slot.label);
  redirect(`${home}&saved=${slot.id}&t=${Date.now()}#photo-${slot.id}`);
}

// Removes an uploaded photo: the slot goes back to its built-in photo, or disappears from the
// RIVA/VIRA gallery when it has none.
export async function removeMedia(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const slot = mediaSlot(String(form.get("slot") || ""));
  if (!slot) redirect("/admin?section=photos");
  const before = await prisma.mediaAsset.findUnique({ where: { slot: slot.id }, select: { path: true } });
  await prisma.mediaAsset.deleteMany({ where: { slot: slot.id } });
  if (before?.path) await removeObjects([before.path]);
  updateTag(SITE_CONTENT_TAG);
  await audit(desk, "Went back to the built-in photo", slot.label);
  const home = slotHome(slot.group, slot.id);
  redirect(`${home}&saved=removed-${slot.id}&t=${Date.now()}#photo-${slot.id}`);
}

const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F]/g;
const clean = (value: FormDataEntryValue | null) => (typeof value === "string" ? value.replace(CONTROL, "").replace(/[<>]/g, "").trim() : "");

// Reads the Models form: status and copy, up to 6 highlights, and spec groups written one
// "Label: value" per line. Empty highlight rows and groups are dropped, so clearing them deletes.
function readModelForm(form: FormData) {
  const highlights = Array.from({ length: 6 }, (_, index) => ({
    value: clean(form.get(`h${index}_value`)),
    unit: clean(form.get(`h${index}_unit`)),
    label: clean(form.get(`h${index}_label`)),
  })).filter((item) => item.value || item.label);
  const groups = Array.from({ length: 10 }, (_, index) => {
    const title = clean(form.get(`g${index}_title`));
    const rows = String(form.get(`g${index}_rows`) ?? "")
      .split(/\r?\n/)
      .map((line) => line.replace(CONTROL, "").trim())
      .filter(Boolean)
      .map((line): [string, string] => {
        const cut = line.indexOf(":");
        return cut > 0 ? [line.slice(0, cut).trim(), line.slice(cut + 1).trim() || "Yes"] : [line, "Yes"];
      });
    return { title, rows };
  }).filter((group) => group.title || group.rows.length > 0);
  return {
    status: clean(form.get("status")),
    tagline: clean(form.get("tagline")),
    summary: clean(form.get("summary")),
    app: form.get("app") === "on",
    highlights,
    groups,
  };
}

const MODEL_ERROR_FIELD: Record<string, string> = { status: "status", tagline: "tagline", summary: "summary", highlights: "highlights", groups: "specs" };

export async function saveModel(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const raw = String(form.get("model") || "");
  if (!isModelId(raw)) redirect("/admin?section=models");
  const id: ModelId = raw;
  const parsed = modelOverrideSchema.safeParse(readModelForm(form));
  if (!parsed.success) {
    const field = MODEL_ERROR_FIELD[String(parsed.error.issues[0]?.path[0] ?? "")] ?? "text";
    redirect(`/admin?section=models&model=${id}&saved=error&field=${field}#details`);
  }
  const value = JSON.stringify(parsed.data);
  await prisma.siteSetting.upsert({ where: { key: modelKey(id) }, create: { key: modelKey(id), value }, update: { value } });
  updateTag(SITE_CONTENT_TAG);
  await audit(desk, "Saved model text and specifications", id.toUpperCase());
  redirect(`/admin?section=models&model=${id}&saved=text#details`);
}

// Puts a model's text and specifications back to the original lib/specs.json values.
export async function resetModel(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const raw = String(form.get("model") || "");
  if (!isModelId(raw)) redirect("/admin?section=models");
  await prisma.siteSetting.deleteMany({ where: { key: modelKey(raw) } });
  updateTag(SITE_CONTENT_TAG);
  await audit(desk, "Reset model text to the original", raw.toUpperCase());
  redirect(`/admin?section=models&model=${raw}&saved=reset#details`);
}

// Marks a test ride or dealer application as contacted, done, etc., with an optional note.
export async function updateLead(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const kind: LeadKind = form.get("kind") === "dealer" ? "dealer" : "ride";
  const id = String(form.get("id") || "").slice(0, 40);
  const status = form.get("status");
  const rawNote = form.get("note");
  const note = typeof rawNote === "string" ? rawNote.replace(/[\u0000-\u0008\u000B-\u001F\u007F<>]/g, "").trim().slice(0, NOTE_MAX) : "";
  const back = safeNext(String(form.get("back") || ""));
  const returnTo = back.startsWith("/admin?") ? back : `/admin?section=${kind === "ride" ? "rides" : "applications"}`;
  if (!id || !isStatus(kind, status)) redirect(returnTo);

  const data = { status, adminNote: note || null };
  const where = { id };
  const current = kind === "ride"
    ? await prisma.testRide.findUnique({ where, select: { status: true, name: true } })
    : await prisma.dealerApplication.findUnique({ where, select: { status: true, name: true } });
  if (!current) redirect(returnTo);
  const update = { ...data, ...(current.status !== status ? { statusAt: new Date() } : {}) };
  if (kind === "ride") {
    // The ride time the desk fixed on the call; empty clears it.
    const confirmedAt = fromIstInput(form.get("confirmed"));
    await prisma.testRide.update({ where, data: { ...update, confirmedAt } });
    await audit(desk, `Updated a test ride: ${statusInfo("ride", status).label}${confirmedAt ? ", ride time set" : ""}`, current.name);
  } else {
    await prisma.dealerApplication.update({ where, data: update });
    await audit(desk, `Updated a dealer enquiry: ${statusInfo("dealer", status).label}`, current.name);
  }

  const url = new URL(returnTo, "http://desk.local");
  url.searchParams.set("updated", id);
  redirect(`${url.pathname}${url.search}#lead-${id}`);
}

export async function signOutAdmin() {
  if (!(await sameOrigin())) redirect("/admin/login");
  await clearSession();
  redirect("/admin/login");
}

// Deletes a spam or test lead for good. The desk confirms in the browser first.
export async function deleteLead(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const kind: LeadKind = form.get("kind") === "dealer" ? "dealer" : "ride";
  const id = String(form.get("id") || "").slice(0, 40);
  const back = safeNext(String(form.get("back") || ""));
  const returnTo = back.startsWith("/admin?") ? back : `/admin?section=${kind === "ride" ? "rides" : "applications"}`;
  if (id) {
    const { count } = kind === "ride" ? await prisma.testRide.deleteMany({ where: { id } }) : await prisma.dealerApplication.deleteMany({ where: { id } });
    if (count) await audit(desk, kind === "ride" ? "Deleted a test ride" : "Deleted a dealer enquiry", id);
  }
  const url = new URL(returnTo, "http://desk.local");
  url.searchParams.delete("updated");
  url.searchParams.set("deleted", "1");
  redirect(`${url.pathname}${url.search}`);
}

// The desk changes its own password: needs the current one, then signs out every other
// desk session so an old or leaked password stops working everywhere.
export async function changeAdminPassword(form: FormData) {
  const session = await adminSession();
  if (!session) redirect("/admin/login");
  const fail: (code: string) => never = (code) => redirect(`/admin?section=settings&saved=pw-${code}#password`);
  if (!(await hit(`desk-pw:${session.user.id}`, 5, 60 * 60 * 1000))) fail("limit");
  const current = String(form.get("current") || "");
  const next = String(form.get("next") || "");
  const confirm = String(form.get("confirm") || "");
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { passwordHash: true } });
  if (!user?.passwordHash || !(await verifyPassword(current, user.passwordHash))) fail("current");
  if (next.length < 12 || next.length > 128 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) fail("weak");
  if (next !== confirm) fail("match");
  if (next === current) fail("same");
  const passwordHash = await hashPassword(next);
  const [, others] = await prisma.$transaction([
    prisma.user.update({ where: { id: session.user.id }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId: session.user.id, id: { not: session.id } } }),
  ]);
  await audit(session, "Changed own desk password");
  redirect(`/admin?section=settings&saved=pw-ok&n=${others.count}#password`);
}

export type IssuedLogin = { ok: true; password: string; login: string; note: string } | { ok: false; error: string };

// No look-alike characters (0/O, 1/l/I), so it can be read out over the phone or WhatsApp.
const TEMP_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function temporaryPassword() {
  for (;;) {
    const value = Array.from({ length: 12 }, () => TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)]).join("");
    if (/[A-Za-z]/.test(value) && /\d/.test(value)) return value;
  }
}

// Lets a person who is locked out by too many tries sign in with the new password at once.
async function clearSignInLimits(user: { email: string | null; phone: string | null }) {
  const ids = [user.email, user.phone].filter((value): value is string => Boolean(value));
  await Promise.all(ids.flatMap((id) => ["member", "retailer"].map((desk) => clearLimit(`acct:${desk}:${id}`))));
}

// Gives a customer or retailer a new temporary password, shown to the desk once, and signs
// them out everywhere. This is how "Forgot password?" is answered: the desk sends it on
// WhatsApp and the person changes it on My account. Never touches the desk's own account.
async function resetPassword(userId: string): Promise<IssuedLogin> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, email: true, phone: true } });
  if (!user || (user.role !== "MEMBER" && user.role !== "RETAILER")) return { ok: false, error: "That account was not found." };
  const password = temporaryPassword();
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
  ]);
  await clearSignInLimits(user);
  return { ok: true, password, login: user.phone || user.email || "", note: "Old password and every signed-in device are now logged out." };
}

// Creates the retailer login for an approved dealer enquiry, on the number they applied with.
// Retailer accounts are only made here, never by sign-up, so only approved dealers get one.
async function createRetailerLogin(applicationId: string): Promise<IssuedLogin> {
  const application = await prisma.dealerApplication.findUnique({ where: { id: applicationId }, select: { id: true, name: true, phone: true, status: true, userId: true } });
  if (!application) return { ok: false, error: "That enquiry was not found." };
  if (application.status !== "APPROVED") return { ok: false, error: "Mark the enquiry Approved first." };
  const phone = normalizePhone(application.phone);
  if (phone.length < 10 || phone.length > 15) return { ok: false, error: "The enquiry's phone number is not valid, so no login was made." };
  const existing = await prisma.user.findUnique({ where: { phone }, select: { role: true } });
  if (existing) {
    return { ok: false, error: existing.role === "RETAILER" ? "This number already has a retailer login. Use Reset password in Retailers." : "This number already has a customer account, so a retailer login cannot use it." };
  }
  const password = temporaryPassword();
  try {
    const user = await prisma.user.create({ data: { name: application.name, phone, passwordHash: await hashPassword(password), role: "RETAILER" } });
    await prisma.dealerApplication.update({ where: { id: application.id }, data: { userId: user.id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { ok: false, error: "This number already has an account." };
    throw error;
  }
  return { ok: true, password, login: phone, note: "They sign in on the Login page, Retailer side, then change the password on My account." };
}

export async function issueLogin(_previous: IssuedLogin | null, form: FormData): Promise<IssuedLogin> {
  const session = await adminSession();
  if (!session) redirect("/admin/login");
  if (!(await hit(`desk-issue:${session.user.id}`, 30, 60 * 60 * 1000))) return { ok: false, error: "Too many in an hour. Try again later." };
  const id = String(form.get("id") || "");
  if (!id || id.length > 64) return { ok: false, error: "Nothing was selected." };
  try {
    const retailer = form.get("mode") === "retailer";
    const result = retailer ? await createRetailerLogin(id) : await resetPassword(id);
    if (result.ok) await audit(session, retailer ? "Created a retailer login" : "Reset a password", result.login);
    return result;
  } catch {
    console.error("issue login failed");
    return { ok: false, error: "Could not save. Try again." };
  }
}

// Signs the desk out on every other browser, keeping this one.
export async function signOutOtherDesks() {
  const session = await adminSession();
  if (!session) redirect("/admin/login");
  const { count } = await prisma.session.deleteMany({ where: { userId: session.user.id, id: { not: session.id } } });
  await audit(session, "Signed the desk out on other browsers", String(count));
  redirect(`/admin?section=settings&saved=others&n=${count}#sessions`);
}

// ---------- Accessories (admin: Accessories) ----------

const ACC_HOME = "/admin?section=accessories";

function readAccessoryForm(form: FormData) {
  const models = MODEL_IDS.filter((id) => form.get(`m_${id}`) === "on");
  return {
    name: clean(form.get("name")).slice(0, ACCESSORY_LIMITS.name),
    category: String(form.get("category") || ""),
    note: clean(form.get("note")).slice(0, ACCESSORY_LIMITS.note),
    price: clean(form.get("price")).slice(0, ACCESSORY_LIMITS.price),
    models,
    hidden: form.get("hidden") === "on",
  };
}

// Adds an accessory (no id) at the end of the list, or saves one (id). Photos are added after.
export async function saveAccessory(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const id = String(form.get("id") || "");
  const data = readAccessoryForm(form);
  const back = (code: string, item?: string) => redirect(`${ACC_HOME}&saved=${code}${item ? `&item=${item}#acc-${item}` : "#new-accessory"}`);
  if (data.name.length < 2) back("acc-name", id || undefined);
  if (!isAccessoryCategory(data.category)) back("acc-error", id || undefined);
  if (data.models.length === 0) back("acc-models", id || undefined);
  if (id) {
    const found = await prisma.accessory.findUnique({ where: { id }, select: { id: true } });
    if (!found) redirect(`${ACC_HOME}&saved=acc-missing`);
    await prisma.accessory.update({ where: { id }, data });
    updateTag(SITE_CONTENT_TAG);
    await audit(desk, "Saved an accessory", data.name);
    redirect(`${ACC_HOME}&saved=acc-saved&item=${id}#acc-${id}`);
  }
  const last = await prisma.accessory.aggregate({ _max: { position: true } });
  const created = await prisma.accessory.create({ data: { ...data, hidden: false, photos: [], position: (last._max.position ?? 0) + 1 } });
  updateTag(SITE_CONTENT_TAG);
  await audit(desk, "Added an accessory", data.name);
  redirect(`${ACC_HOME}&saved=acc-new&item=${created.id}#acc-${created.id}`);
}

// Deletes an accessory and every photo uploaded for it. Built-in photo files stay in the site.
export async function deleteAccessory(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const id = String(form.get("id") || "");
  const item = await prisma.accessory.findUnique({ where: { id }, select: { name: true } });
  if (!item) redirect(`${ACC_HOME}&saved=acc-missing`);
  const prefix = `acc-item-${id}-`;
  const uploads = await prisma.mediaAsset.findMany({ where: { slot: { startsWith: prefix } }, select: { path: true } });
  await prisma.$transaction([
    prisma.mediaAsset.deleteMany({ where: { slot: { startsWith: prefix } } }),
    prisma.pageView.deleteMany({ where: { kind: ENQUIRY_KIND, path: enquiryPath(id) } }),
    prisma.accessory.delete({ where: { id } }),
  ]);
  const paths = uploads.map((upload) => upload.path).filter((path): path is string => Boolean(path));
  if (paths.length) await removeObjects(paths);
  updateTag(SITE_CONTENT_TAG);
  await audit(desk, "Deleted an accessory", item.name);
  redirect(`${ACC_HOME}&saved=acc-deleted`);
}

// Marks an accessory sold out (it stays on the site with a Sold out tag) or back in stock.
export async function toggleAccessoryStock(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const id = String(form.get("id") || "");
  const item = await prisma.accessory.findUnique({ where: { id }, select: { name: true, inStock: true } });
  if (!item) redirect(`${ACC_HOME}&saved=acc-missing`);
  await prisma.accessory.update({ where: { id }, data: { inStock: !item.inStock } });
  updateTag(SITE_CONTENT_TAG);
  await audit(desk, item.inStock ? "Marked an accessory sold out" : "Marked an accessory back in stock", item.name);
  redirect(`${ACC_HOME}&saved=${item.inStock ? "acc-sold" : "acc-stock"}&item=${id}#acc-${id}`);
}

// Moves an accessory one place up or down in the list the model pages show.
export async function moveAccessory(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const id = String(form.get("id") || "");
  const up = form.get("dir") === "up";
  const all = await prisma.accessory.findMany({ orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true, name: true } });
  const from = all.findIndex((item) => item.id === id);
  const to = from + (up ? -1 : 1);
  if (from < 0 || to < 0 || to >= all.length) redirect(`${ACC_HOME}&item=${id}#acc-${id}`);
  [all[from], all[to]] = [all[to], all[from]];
  await prisma.$transaction(all.map((item, index) => prisma.accessory.update({ where: { id: item.id }, data: { position: index + 1 } })));
  updateTag(SITE_CONTENT_TAG);
  await audit(desk, up ? "Moved an accessory up" : "Moved an accessory down", all[to].name);
  redirect(`${ACC_HOME}&saved=acc-moved&item=${id}#acc-${id}`);
}

// Photo tools on an accessory: make one the cover (first), or remove it. Removing an upload
// also deletes the file; removing a built-in photo only takes it off this accessory.
export async function accessoryPhoto(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const id = String(form.get("id") || "");
  const photo = String(form.get("photo") || "");
  const action = String(form.get("do") || "");
  const item = await prisma.accessory.findUnique({ where: { id }, select: { name: true, photos: true } });
  if (!item || !item.photos.includes(photo)) redirect(`${ACC_HOME}&item=${id}#acc-${id}`);
  if (action === "cover") {
    await prisma.accessory.update({ where: { id }, data: { photos: [photo, ...item.photos.filter((entry) => entry !== photo)] } });
    updateTag(SITE_CONTENT_TAG);
    await audit(desk, "Changed an accessory's cover photo", item.name);
    redirect(`${ACC_HOME}&saved=acc-cover&item=${id}#acc-${id}`);
  }
  if (action !== "remove") redirect(`${ACC_HOME}&item=${id}#acc-${id}`);
  await prisma.accessory.update({ where: { id }, data: { photos: item.photos.filter((entry) => entry !== photo) } });
  const slot = photoSlotOf(photo);
  if (slot && parseAccessorySlot(slot)?.id === id) {
    const before = await prisma.mediaAsset.findUnique({ where: { slot }, select: { path: true } });
    await prisma.mediaAsset.deleteMany({ where: { slot } });
    if (before?.path) await removeObjects([before.path]);
  }
  updateTag(SITE_CONTENT_TAG);
  await audit(desk, "Removed an accessory photo", item.name);
  redirect(`${ACC_HOME}&saved=acc-photo-removed&item=${id}#acc-${id}`);
}

// Blocks or unblocks an account. Customers and retailers: any desk user. Staff logins: only the
// owner, and never the owner's own account. Blocking ends every session at once.
export async function toggleBlock(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const id = String(form.get("id") || "").slice(0, 40);
  const back = safeNext(String(form.get("back") || ""));
  const returnTo = back.startsWith("/admin?") ? back : "/admin?section=customers";
  const user = id ? await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, role: true, email: true, disabledAt: true } }) : null;
  const staff = user?.role === "ADMIN";
  const allowed = user && user.id !== desk.user.id && (!staff || (isOwner(desk) && user.email !== process.env.ADMIN_EMAIL?.trim().toLowerCase()));
  if (!user || !allowed) redirect(returnTo);
  const block = !user.disabledAt;
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { disabledAt: block ? new Date() : null } }),
    ...(block ? [prisma.session.deleteMany({ where: { userId: user.id } })] : []),
  ]);
  await audit(desk, `${block ? "Blocked" : "Unblocked"} ${staff ? "a staff login" : user.role === "RETAILER" ? "a retailer" : "a customer"}`, user.name);
  const url = new URL(returnTo, "http://desk.local");
  url.searchParams.set("saved", block ? "blocked" : "unblocked");
  redirect(`${url.pathname}${url.search}`);
}

export type StaffResult = IssuedLogin;

// The owner adds a staff login for the desk: same desk, own email and password, so the log
// shows who did what. The temporary password is shown once.
export async function createStaff(_previous: StaffResult | null, form: FormData): Promise<StaffResult> {
  const desk = await adminSession();
  if (!desk) redirect("/admin/login");
  if (!isOwner(desk)) return { ok: false, error: "Only the owner's desk account can add staff." };
  if (!(await hit(`desk-staff:${desk.user.id}`, 10, 60 * 60 * 1000))) return { ok: false, error: "Too many in an hour. Try again later." };
  const name = clean(form.get("name")).slice(0, 60);
  const email = clean(form.get("email")).toLowerCase().slice(0, 120);
  if (name.length < 2) return { ok: false, error: "Enter the staff member's name." };
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return { ok: false, error: "Enter a valid email." };
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) return { ok: false, error: "That email already has an account." };
  const password = temporaryPassword();
  try {
    await prisma.user.create({ data: { name, email, passwordHash: await hashPassword(password), role: "ADMIN" } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { ok: false, error: "That email already has an account." };
    console.error("staff login failed");
    return { ok: false, error: "Could not save. Try again." };
  }
  await audit(desk, "Added a staff login", `${name} (${email})`);
  return { ok: true, password, login: email, note: "They sign in at /admin/login, then change the password under Desk account." };
}

const ORDER_NOTE_MAX = NOTE_MAX;

function orderReference() {
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return `MRG-${Array.from({ length: 6 }, () => letters[randomInt(letters.length)]).join("")}`;
}

// Records a sale (no id) or updates one (with id). The phone links it to a customer or retailer
// account with the same number, so it shows on their My account page.
export async function saveOrder(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const id = String(form.get("id") || "").slice(0, 40);
  const status = form.get("status");
  const note = clean(form.get("note")).slice(0, ORDER_NOTE_MAX);
  const fail: (code: string) => never = (code) => redirect(`/admin?section=orders&saved=order-${code}${id ? `#order-${id}` : "#new-order"}`);
  if (!isOrderStatus(status)) fail("error");

  if (id) {
    const current = await prisma.order.findUnique({ where: { id }, select: { status: true, deliveredAt: true, reference: true } });
    if (!current) fail("error");
    await prisma.order.update({
      where: { id },
      data: { status, adminNote: note || null, ...(status === "DELIVERED" && !current.deliveredAt ? { deliveredAt: new Date() } : {}) },
    });
    await audit(desk, `Updated an order: ${orderStatus(status).label}`, current.reference);
    redirect(`/admin?section=orders&updated=${id}#order-${id}`);
  }

  if (form.get("kind") === "ACCESSORY") return saveAccessorySale(desk, form, status, note);

  const name = clean(form.get("name")).slice(0, 80);
  const phone = normalizePhone(String(form.get("phone") || ""));
  const model = String(form.get("model") || "");
  const colour = clean(form.get("colour")).slice(0, 40) || null;
  const batteryRaw = String(form.get("battery") || "");
  const battery = (ORDER_BATTERIES as readonly string[]).includes(batteryRaw) ? batteryRaw : null;
  const amountRaw = String(form.get("amount") || "").replace(/[^\d]/g, "");
  const amount = amountRaw ? Math.min(Number(amountRaw), 10_000_000) : null;
  if (name.length < 2) fail("name");
  if (phone.length < 10 || phone.length > 15) fail("phone");
  if (!(ORDER_MODELS as readonly string[]).includes(model)) fail("error");
  const account = await prisma.user.findUnique({ where: { phone }, select: { id: true, role: true } });
  const userId = account && account.role !== "ADMIN" ? account.id : null;
  let created: { id: string; reference: string } | null = null;
  for (let attempt = 0; attempt < 3 && !created; attempt += 1) {
    try {
      created = await prisma.order.create({
        data: { reference: orderReference(), name, phone, model, colour, battery, amount, status, adminNote: note || null, userId, ...(status === "DELIVERED" ? { deliveredAt: new Date() } : {}) },
        select: { id: true, reference: true },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
    }
  }
  if (!created) fail("error");
  await audit(desk, `Recorded a sale: ${model}`, `${created.reference} · ${name}`);
  redirect(`/admin?section=orders&saved=order-new&updated=${created.id}${userId ? "&linked=1" : ""}#order-${created.id}`);
}

// An accessory sold at the showroom. Name and mobile are optional for a walk-in customer; the
// amount defaults to the accessory's price times the quantity.
async function saveAccessorySale(desk: Desk, form: FormData, status: string, note: string) {
  const fail: (code: string) => never = (code) => redirect(`/admin?section=orders&saved=order-${code}#new-accessory-sale`);
  const accessoryId = String(form.get("accessoryId") || "").slice(0, 40);
  const accessory = accessoryId ? await prisma.accessory.findUnique({ where: { id: accessoryId }, select: { id: true, name: true, price: true } }) : null;
  if (!accessory) fail("item");
  const quantity = Math.min(Math.max(Number.parseInt(String(form.get("quantity") || "1"), 10) || 1, 1), 99);
  const name = clean(form.get("name")).slice(0, 80) || "Walk-in customer";
  const phoneRaw = String(form.get("phone") || "").trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : "";
  if (phoneRaw && (phone.length < 10 || phone.length > 15)) fail("phone");
  const colour = clean(form.get("colour")).slice(0, 40) || null;
  const amountRaw = String(form.get("amount") || "").replace(/[^\d]/g, "");
  const unit = priceRupees(accessory.price);
  const amount = amountRaw ? Math.min(Number(amountRaw), 10_000_000) : unit !== null ? unit * quantity : null;
  const account = phone ? await prisma.user.findUnique({ where: { phone }, select: { id: true, role: true } }) : null;
  const userId = account && account.role !== "ADMIN" ? account.id : null;
  let created: { id: string; reference: string } | null = null;
  for (let attempt = 0; attempt < 3 && !created; attempt += 1) {
    try {
      created = await prisma.order.create({
        data: { reference: orderReference(), kind: "ACCESSORY", accessoryId: accessory.id, model: accessory.name, quantity, name, phone, colour, amount, status, adminNote: note || null, userId, ...(status === "DELIVERED" ? { deliveredAt: new Date() } : {}) },
        select: { id: true, reference: true },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
    }
  }
  if (!created) fail("error");
  await audit(desk, `Recorded an accessory sale: ${accessory.name} × ${quantity}`, `${created.reference} · ${name}`);
  redirect(`/admin?section=orders&saved=order-new&updated=${created.id}${userId ? "&linked=1" : phone ? "" : "&walkin=1"}#order-${created.id}`);
}

// Deletes an order entered by mistake. The desk confirms in the browser first.
export async function deleteOrder(form: FormData) {
  const desk = await requireAdmin();
  if (!desk) redirect("/admin/login");
  const id = String(form.get("id") || "").slice(0, 40);
  const order = id ? await prisma.order.findUnique({ where: { id }, select: { reference: true } }) : null;
  if (order) {
    await prisma.order.delete({ where: { id } });
    await audit(desk, "Deleted an order", order.reference);
  }
  redirect("/admin?section=orders&deleted=1");
}
