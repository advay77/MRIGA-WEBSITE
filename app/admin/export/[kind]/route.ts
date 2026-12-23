import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { applicationSearch, queryOf, rideSearch, userSearch } from "@/lib/admin-queries";
import { sameOrigin } from "@/lib/guards";
import { isStatus, statusInfo } from "@/lib/leads";

export const dynamic = "force-dynamic";

// One download is capped so a huge table cannot exhaust the function's memory or time.
const MAX_ROWS = 10_000;
const KINDS = ["rides", "applications", "customers", "retailers"] as const;
type Kind = (typeof KINDS)[number];

function stamp(date: Date | null) {
  return date ? date.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }) : "";
}

// Quotes every cell, and stops spreadsheet apps from running a cell that starts like a formula.
function cell(value: unknown) {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function csv(header: string[], rows: unknown[][]) {
  // The BOM makes Excel read the file as UTF-8 (₹, names in Hindi).
  return "\uFEFF" + [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

async function build(kind: Kind, q: string, lead: string | null): Promise<string> {
  if (kind === "rides") {
    const rows = await prisma.testRide.findMany({
      where: rideSearch(q, lead), orderBy: { createdAt: "desc" }, take: MAX_ROWS,
      select: { createdAt: true, name: true, phone: true, city: true, model: true, date: true, status: true, adminNote: true, statusAt: true, user: { select: { email: true } } },
    });
    return csv(
      ["Received", "Name", "Phone", "City", "Model", "Preferred date", "Status", "Note", "Status changed", "Account email"],
      rows.map((r) => [stamp(r.createdAt), r.name, r.phone, r.city, r.model, r.date, statusInfo("ride", r.status).label, r.adminNote, stamp(r.statusAt), r.user?.email]),
    );
  }
  if (kind === "applications") {
    const rows = await prisma.dealerApplication.findMany({
      where: applicationSearch(q, lead), orderBy: { createdAt: "desc" }, take: MAX_ROWS,
      select: { createdAt: true, reference: true, name: true, phone: true, location: true, model: true, status: true, adminNote: true, statusAt: true, user: { select: { email: true } } },
    });
    return csv(
      ["Received", "Reference", "Name", "Phone", "Location", "Model", "Status", "Note", "Status changed", "Account email"],
      rows.map((r) => [stamp(r.createdAt), r.reference, r.name, r.phone, r.location, r.model, statusInfo("dealer", r.status).label, r.adminNote, stamp(r.statusAt), r.user?.email]),
    );
  }
  const rows = await prisma.user.findMany({
    where: userSearch(kind === "customers" ? "MEMBER" : "RETAILER", q), orderBy: { createdAt: "desc" }, take: MAX_ROWS,
    select: { createdAt: true, lastLoginAt: true, name: true, email: true, phone: true, city: true, preferredModel: true, updatesOptIn: true, googleId: true, passwordHash: true },
  });
  return csv(
    ["Joined", "Name", "Email", "Phone", "City", "Likes", "Wants updates", "Sign-in", "Last login"],
    rows.map((r) => [stamp(r.createdAt), r.name, r.email, r.phone, r.city, r.preferredModel, r.updatesOptIn ? "Yes" : "No", [r.passwordHash ? "Password" : "", r.googleId ? "Google" : ""].filter(Boolean).join(" + "), stamp(r.lastLoginAt)]),
  );
}

export async function GET(request: Request, context: { params: Promise<{ kind: string }> }) {
  const noStore = { "Cache-Control": "private, no-store" };
  if (!(await sameOrigin())) return new Response("Forbidden", { status: 403, headers: noStore });
  const session = await getSession();
  if (session?.user.role !== "ADMIN") return new Response("Forbidden", { status: 403, headers: noStore });
  const { kind: raw } = await context.params;
  if (!KINDS.includes(raw as Kind)) return new Response("Not found", { status: 404, headers: noStore });
  const kind = raw as Kind;

  const url = new URL(request.url);
  const q = queryOf(url.searchParams.get("q"));
  const leadKind = kind === "rides" ? "ride" : kind === "applications" ? "dealer" : null;
  const leadParam = url.searchParams.get("lead");
  const lead = leadKind && isStatus(leadKind, leadParam) ? leadParam : null;

  const body = await build(kind, q, lead);
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return new Response(body, {
    headers: {
      ...noStore,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mriga-${kind}-${day}.csv"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
