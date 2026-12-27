"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { clearSession, getSession } from "@/lib/auth";
import { SITE_CONTENT_TAG } from "@/lib/content";
import { prisma } from "@/lib/db";
import { clearLimit, hit, sameOrigin } from "@/lib/guards";
import { ACCESSORY_ICON_IDS, ACCESSORY_ROWS, accessoryKey, accessoryListSchema } from "@/lib/accessories";
import { randomInt } from "crypto";
import { Prisma } from "@prisma/client";
import { hashPassword, verifyPassword } from "@/lib/password";
import { normalizePhone } from "@/lib/validators";
import { CONTENT_FIELDS, CONTENT_GROUPS, mediaSlot } from "@/lib/site-copy";
import { isStatus, NOTE_MAX, type LeadKind } from "@/lib/leads";
import { MAX_UPLOAD_BYTES, readUpload, safeFileName } from "@/lib/uploads";
import { MAX_DIRECT_BYTES, inspectObject, isObjectPathFor, removeObjects } from "@/lib/storage";
import { safeNext } from "@/lib/validators";
import { whatsappDigits } from "@/lib/whatsapp";
import { modelKey, modelOverrideSchema } from "@/lib/models";
import { isModelId, type ModelId } from "@/lib/specs";

async function requireAdmin() {
  if (!(await sameOrigin())) return false;
  const session = await getSession();
  return session?.user.role === "ADMIN";
}

async function adminSession() {
  if (!(await sameOrigin())) return null;
  const session = await getSession();
  return session?.user.role === "ADMIN" ? session : null;
}

export async function saveSiteContent(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin/login");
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
  }
  const block = CONTENT_GROUPS.find((group) => group.id === form.get("block"))?.id;
  const model = String(form.get("model") || "");
  if (isModelId(model)) redirect(`/admin?section=models&model=${model}&saved=prices#prices`);
  redirect(block ? `/admin?section=website&saved=text&block=${block}#block-${block}` : "/admin?section=website&saved=text");
}

// Where the desk returns after a photo change: the model's page for model and accessory
// photos, the Photos section for the rest.
function slotHome(group: string) {
  const model = group.startsWith("acc-") ? group.slice(4) : group;
  return isModelId(model) ? `/admin?section=models&model=${model}` : "/admin?section=photos";
}

export async function saveMedia(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin/login");
  const slot = mediaSlot(String(form.get("slot") || ""));
  const home = slot ? slotHome(slot.group) : "/admin?section=photos";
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
  updateTag(SITE_CONTENT_TAG);
  redirect(`${home}&saved=${slot.id}&t=${Date.now()}#photo-${slot.id}`);
}

// Step 3 of a direct upload (see app/api/admin/media/sign): the file is already in the bucket.
// Check its real bytes and size there, then point the slot at it and drop the old object.
export async function commitMedia(input: { slot: string; path: string; name: string; width?: number; height?: number }) {
  if (!(await requireAdmin())) redirect("/admin/login");
  const slot = mediaSlot(String(input.slot || ""));
  if (!slot) redirect("/admin?section=photos&saved=photo-error");
  const home = slotHome(slot.group);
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
  updateTag(SITE_CONTENT_TAG);
  redirect(`${home}&saved=${slot.id}&t=${Date.now()}#photo-${slot.id}`);
}

// Removes an uploaded photo: the slot goes back to its built-in photo, or disappears from the
// RIVA/VIRA gallery when it has none.
export async function removeMedia(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin/login");
  const slot = mediaSlot(String(form.get("slot") || ""));
  if (!slot) redirect("/admin?section=photos");
  const before = await prisma.mediaAsset.findUnique({ where: { slot: slot.id }, select: { path: true } });
  await prisma.mediaAsset.deleteMany({ where: { slot: slot.id } });
  if (before?.path) await removeObjects([before.path]);
  updateTag(SITE_CONTENT_TAG);
  const home = slotHome(slot.group);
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
  if (!(await requireAdmin())) redirect("/admin/login");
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
  redirect(`/admin?section=models&model=${id}&saved=text#details`);
}

// Puts a model's text and specifications back to the original lib/specs.json values.
export async function resetModel(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin/login");
  const raw = String(form.get("model") || "");
  if (!isModelId(raw)) redirect("/admin?section=models");
  await prisma.siteSetting.deleteMany({ where: { key: modelKey(raw) } });
  updateTag(SITE_CONTENT_TAG);
  redirect(`/admin?section=models&model=${raw}&saved=reset#details`);
}

// Marks a test ride or dealer application as contacted, done, etc., with an optional note.
export async function updateLead(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin/login");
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
    ? await prisma.testRide.findUnique({ where, select: { status: true } })
    : await prisma.dealerApplication.findUnique({ where, select: { status: true } });
  if (!current) redirect(returnTo);
  const update = { ...data, ...(current.status !== status ? { statusAt: new Date() } : {}) };
  if (kind === "ride") await prisma.testRide.update({ where, data: update });
  else await prisma.dealerApplication.update({ where, data: update });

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
  if (!(await requireAdmin())) redirect("/admin/login");
  const kind: LeadKind = form.get("kind") === "dealer" ? "dealer" : "ride";
  const id = String(form.get("id") || "").slice(0, 40);
  const back = safeNext(String(form.get("back") || ""));
  const returnTo = back.startsWith("/admin?") ? back : `/admin?section=${kind === "ride" ? "rides" : "applications"}`;
  if (id) {
    if (kind === "ride") await prisma.testRide.deleteMany({ where: { id } });
    else await prisma.dealerApplication.deleteMany({ where: { id } });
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
    return form.get("mode") === "retailer" ? await createRetailerLogin(id) : await resetPassword(id);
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
  redirect(`/admin?section=settings&saved=others&n=${count}#sessions`);
}

// Saves a model's accessory list: up to 8 rows; a row without a name is left out (its photo
// slot is kept for when the row is filled again).
export async function saveAccessories(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin/login");
  const raw = String(form.get("model") || "");
  if (!isModelId(raw)) redirect("/admin?section=models");
  const id: ModelId = raw;
  const items = Array.from({ length: ACCESSORY_ROWS }, (_, index) => {
    const n = index + 1;
    const icon = String(form.get(`a${n}_icon`) || "");
    return {
      n,
      name: clean(form.get(`a${n}_name`)).slice(0, 40),
      note: clean(form.get(`a${n}_note`)).slice(0, 120),
      price: clean(form.get(`a${n}_price`)).slice(0, 30),
      icon: (ACCESSORY_ICON_IDS as string[]).includes(icon) ? icon : "bag",
    };
  }).filter((item) => item.name);
  const parsed = accessoryListSchema.safeParse(items);
  if (!parsed.success) redirect(`/admin?section=models&model=${id}&saved=acc-error#accessories`);
  const value = JSON.stringify(parsed.data);
  await prisma.siteSetting.upsert({ where: { key: accessoryKey(id) }, create: { key: accessoryKey(id), value }, update: { value } });
  updateTag(SITE_CONTENT_TAG);
  redirect(`/admin?section=models&model=${id}&saved=accessories#accessories`);
}

// Puts a model's accessories back to the built-in list.
export async function resetAccessories(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin/login");
  const raw = String(form.get("model") || "");
  if (!isModelId(raw)) redirect("/admin?section=models");
  await prisma.siteSetting.deleteMany({ where: { key: accessoryKey(raw) } });
  updateTag(SITE_CONTENT_TAG);
  redirect(`/admin?section=models&model=${raw}&saved=acc-reset#accessories`);
}
