import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { changeAdminPassword, deleteLead, deleteOrder, removeMedia, saveMedia, saveOrder, saveSiteContent, signOutAdmin, signOutOtherDesks, toggleBlock, updateLead } from "@/lib/admin-actions";
import { applicationSearch, orderSearch, queryOf, rideSearch, telHref, userSearch } from "@/lib/admin-queries";
import { deviceLabel } from "@/lib/audit";
import { ensureAdmin, requireSessionLookup } from "@/lib/auth";
import { getSiteContent } from "@/lib/content";
import { isOrderStatus, isStatus, NOTE_MAX, ORDER_BATTERIES, ORDER_MODELS, ORDER_STATUSES, orderStatus, statusesFor, statusInfo, toIstInput, type LeadKind } from "@/lib/leads";
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { CONTENT_FIELDS, CONTENT_GROUPS, MEDIA_SLOTS, PHOTO_GROUPS, type ContentKey } from "@/lib/site-copy";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from "@/lib/uploads";
import { MAX_DIRECT_BYTES, MAX_DIRECT_LABEL, storageEnabled } from "@/lib/storage";
import { whatsappLink } from "@/lib/whatsapp";
import "./admin.css";
import { ConfirmSubmit, IssueLogin, PhotoPicker, StaffForm, SubmitButton } from "@/components/admin-controls";
import { ModelsPanel } from "./models-panel";
import { AccessoriesPanel } from "./accessories-panel";
import { AccessorySaleForm } from "./accessory-sale-form";

export const metadata: Metadata = { title: "MRIGA — Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const SECTIONS = ["overview", "logins", "customers", "retailers", "rides", "applications", "orders", "models", "accessories", "website", "photos", "settings"] as const;
type Section = (typeof SECTIONS)[number];

const COPY: Record<Section, { kicker: string; title: string; note: string }> = {
  overview: { kicker: "Desk", title: "Overview", note: "Who has signed in, and which pages people open." },
  logins: { kicker: "People", title: "Login history", note: "Every sign-in and sign-up by customers, retailers, and the desk, with failed attempts. Kept for a year." },
  customers: { kicker: "People", title: "Customers", note: "Accounts created on the customer login." },
  retailers: { kicker: "People", title: "Retailers", note: "Accounts created on the retailer login. Separate from customers." },
  rides: { kicker: "Forms", title: "Test rides", note: "Reservations sent from the booking form." },
  applications: { kicker: "Forms", title: "Dealer enquiries", note: "People who want to sell MRIGA: name, location, phone, and the model they want." },
  orders: { kicker: "Sales", title: "Orders", note: "Scooters booked or handed over at the showroom. An order whose phone matches a customer account shows on their My account page." },
  models: { kicker: "Content", title: "Models", note: "Photos, text, highlights and specifications for MIRA, RIVA and VIRA. Every save shows on the site and in the PDF catalogue at once." },
  accessories: { kicker: "Content", title: "Accessories", note: "Bags, keychains and more on the MIRA, RIVA and VIRA pages. Add, edit, reorder, hide or delete them, and change their photos." },
  website: { kicker: "Content", title: "Website text", note: "Showroom details and page introductions. Each block saves on its own. Model text and prices are in Models." },
  photos: { kicker: "Content", title: "Photos", note: "Logo, founder portraits, MIRA moments and MIRA every-angle photos. Model colour photos are in Models." },
  settings: { kicker: "Desk", title: "Desk and staff", note: "Your desk password, staff logins, where the desk is signed in, and a log of every change made on the desk." },
};

const PATH_LABELS: Record<string, string> = {
  "/": "Home",
  "/about": "About Us",
  "/dealers": "Dealers",
  "/collection": "Explore",
  "/contact": "Contact",
  "/mira": "MIRA",
  "/riva": "RIVA",
  "/vira": "VIRA",
  "/login": "Customer login",
  "/retailer": "Retailer login",
  "/account": "My account",
};

const LONG_FIELDS = new Set(["address", "heroLead", "aboutLead", "lithiumDetail", "leadDetail"]);

function sectionOf(value: string | undefined): Section {
  return SECTIONS.includes(value as Section) ? (value as Section) : "overview";
}

async function loadActivity(section: Section, monthAgo: Date): Promise<ActivityRow[]> {
  if (section !== "overview" && section !== "customers" && section !== "retailers") return [];
  if (section === "overview") {
    const [members, retailers] = await Promise.all([
      prisma.pageView.groupBy({
        by: ["path", "kind"],
        where: { createdAt: { gte: monthAgo }, kind: { in: ["time", "click"] }, user: { role: "MEMBER" } },
        _sum: { seconds: true },
        _count: { id: true },
      }),
      prisma.pageView.groupBy({
        by: ["path", "kind"],
        where: { createdAt: { gte: monthAgo }, kind: { in: ["time", "click"] }, user: { role: "RETAILER" } },
        _sum: { seconds: true },
        _count: { id: true },
      }),
    ]);
    const asRows = (rows: typeof members, role: "MEMBER" | "RETAILER"): ActivityRow[] => rows.map((row) => ({
      userId: null,
      path: row.path,
      kind: row.kind,
      seconds: row._sum.seconds ?? 0,
      clicks: row.kind === "click" ? row._count.id : 0,
      user: { name: "", role, email: null, phone: null },
    }));
    return [...asRows(members, "MEMBER"), ...asRows(retailers, "RETAILER")];
  }
  const role = section === "customers" ? "MEMBER" : "RETAILER";
  const [timeRows, clickRows] = await Promise.all([
    prisma.pageView.groupBy({
      by: ["userId", "path"],
      where: { createdAt: { gte: monthAgo }, kind: "time", user: { role } },
      _sum: { seconds: true },
      orderBy: { _sum: { seconds: "desc" } },
      take: 200,
    }),
    prisma.pageView.groupBy({
      by: ["userId", "path"],
      where: { createdAt: { gte: monthAgo }, kind: "click", user: { role } },
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
      take: 200,
    }),
  ]);
  const ids = [...new Set([...timeRows, ...clickRows].flatMap((row) => (row.userId ? [row.userId] : [])))];
  const people = ids.length === 0 ? [] : await prisma.user.findMany({
    where: { id: { in: ids }, role },
    select: { id: true, name: true, role: true, email: true, phone: true },
  });
  const byId = new Map(people.map((person) => [person.id, person]));
  const rows: ActivityRow[] = [];
  for (const row of timeRows) {
    if (!row.userId) continue;
    const person = byId.get(row.userId);
    if (!person) continue;
    rows.push({ userId: row.userId, path: row.path, kind: "time", seconds: row._sum.seconds ?? 0, clicks: 0, user: person });
  }
  for (const row of clickRows) {
    if (!row.userId) continue;
    const person = byId.get(row.userId);
    if (!person) continue;
    rows.push({ userId: row.userId, path: row.path, kind: "click", seconds: 0, clicks: row._count.id, user: person });
  }
  return rows;
}

const PAGE_SIZE = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

type Params = { section?: string; saved?: string; page?: string; q?: string; who?: string; status?: string; sort?: string; block?: string; slot?: string; t?: string; lead?: string; updated?: string; deleted?: string; model?: string; field?: string; n?: string; linked?: string; item?: string; show?: string; kind?: string; walkin?: string };

function pageOf(value: string | undefined) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 && page < 100000 ? page : 1;
}

function since(days: number) {
  return new Date(Date.now() - days * DAY_MS);
}

function when(date: Date) {
  return date.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
}

// "5 min ago" for recent rows, a short date for older ones. The full time is in the tooltip.
function relative(date: Date, now = Date.now()) {
  const seconds = Math.round((now - date.getTime()) / 1000);
  if (seconds < -60) {
    // A time still to come, such as when a session ends.
    const ahead = Math.round(-seconds / 60);
    return ahead < 60 ? `in ${ahead} min` : ahead < 24 * 60 ? `in ${Math.round(ahead / 60)} h` : `in ${Math.round(ahead / 1440)} days`;
  }
  if (seconds < 60) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  const sameYear = new Date(now).getFullYear() === date.getFullYear();
  return date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

function Ago({ date }: { date: Date }) {
  return <time dateTime={date.toISOString()} title={when(date)}>{relative(date)}</time>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="desk-empty">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 13h4l2 3h4l2-3h4" /><path d="M5.5 6.5 4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5l-1.5-6.5A2 2 0 0 0 16.6 5H7.4a2 2 0 0 0-1.9 1.5z" /></svg>
      <p>{children}</p>
    </div>
  );
}

const LOGIN_ROLES = ["all", "MEMBER", "RETAILER", "ADMIN"] as const;
type LoginRole = (typeof LOGIN_ROLES)[number];

function loginSearch(role: LoginRole, failed: boolean, q: string): Prisma.LoginEventWhereInput {
  const where: Prisma.LoginEventWhereInput = {};
  if (role !== "all") where.role = role;
  if (failed) where.success = false;
  if (q) {
    const digits = q.replace(/\D/g, "");
    where.OR = [
      { identifier: { contains: q.toLowerCase() } },
      ...(digits.length >= 3 ? [{ identifier: { contains: digits } }] : []),
      { user: { name: { contains: q, mode: "insensitive" } } },
      { ip: { contains: q, mode: "insensitive" } },
    ];
  }
  return where;
}

const ACCOUNT_SORTS = [
  { id: "new", label: "Newest" },
  { id: "active", label: "Recently active" },
  { id: "name", label: "Name A–Z" },
] as const;
type AccountSort = (typeof ACCOUNT_SORTS)[number]["id"];
const ACCOUNT_ORDER: Record<AccountSort, Prisma.UserOrderByWithRelationInput[]> = {
  new: [{ createdAt: "desc" }],
  active: [{ lastLoginAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
  name: [{ name: "asc" }, { createdAt: "desc" }],
};

// Field limits match what saveSiteContent stores, so nothing is silently cut off.
function fieldMax(key: string) {
  return key === "phoneHref" || key === "whatsapp" ? 16 : 600;
}
const FIELD_HINTS: Record<string, string> = {
  phoneHref: "Digits and + only, e.g. +917303042004. Used for the tap-to-call link.",
  instagram: "Must start with https://www.instagram.com/",
  whatsapp: "Country code + number, digits only, e.g. 917303042004. Used by every WhatsApp button on the site.",
};

const accountSelect = { id: true, createdAt: true, lastLoginAt: true, disabledAt: true, name: true, email: true, phone: true, _count: { select: { logins: { where: { success: true } } } } } as const;
const loginSelect = { id: true, createdAt: true, role: true, method: true, success: true, identifier: true, ip: true, userAgent: true, user: { select: { name: true } } } as const;

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  // Photos go straight to Supabase Storage when it is configured (no 4MB limit).
  const direct = storageEnabled();
  await ensureAdmin();
  const session = await requireSessionLookup();
  if (!session || session.user.role !== "ADMIN") redirect("/admin/login");
  const params = await searchParams;
  const section = sectionOf(params.section);
  const page = pageOf(params.page);
  const q = queryOf(params.q);
  const skip = (page - 1) * PAGE_SIZE;
  const dayAgo = since(1);
  const weekAgo = since(7);
  const monthAgo = since(30);
  const copy = COPY[section];
  const people = section === "customers" ? "MEMBER" : section === "retailers" ? "RETAILER" : null;
  const loginRole: LoginRole = LOGIN_ROLES.includes(params.who as LoginRole) ? (params.who as LoginRole) : "all";
  const failedOnly = params.status === "failed";
  const leadKind: LeadKind | null = section === "rides" ? "ride" : section === "applications" ? "dealer" : null;
  const lead = leadKind && isStatus(leadKind, params.lead) ? params.lead : section === "orders" && isOrderStatus(params.lead) ? params.lead : null;
  // Where a lead form sends the admin back to after saving: the same list, filter, and page.
  const listUrl = `/admin?${new URLSearchParams({ section, ...(q ? { q } : {}), ...(lead ? { lead } : {}), ...(page > 1 ? { page: String(page) } : {}) })}`;
  const accountSort: AccountSort = ACCOUNT_SORTS.some((option) => option.id === params.sort) ? (params.sort as AccountSort) : "new";
  const sortFilter: Record<string, string> = accountSort !== "new" ? { sort: accountSort } : {};

  const accessoryCount = await prisma.accessory.count();
  // Orders: what an accessory sale can be, and the Scooters / Accessories filter.
  const orderKind = params.kind === "ACCESSORY" || params.kind === "SCOOTER" ? params.kind : null;
  const kindGroups = section === "orders" && orderKind ? await prisma.order.groupBy({ by: ["status"], where: { kind: orderKind }, _count: { _all: true } }) : null;
  const saleItems = section === "orders" ? await prisma.accessory.findMany({ orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true, name: true, price: true, inStock: true } }) : [];
  const photoSlots = MEDIA_SLOTS.filter((slot) => PHOTO_GROUPS.some((group) => group.id === slot.group)).map((slot) => slot.id);
  const now = new Date();
  const ownerEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;
  const owner = Boolean(ownerEmail && session.user.email === ownerEmail);
  const [userGroups, freshUserGroups, rideGroups, applicationGroups, orderGroups, orders, overview, logins, accounts, rides, applications, content, activity, photoAssets, desk] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.user.groupBy({ by: ["role"], where: { createdAt: { gte: dayAgo } }, _count: { _all: true } }),
    prisma.testRide.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.dealerApplication.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    section === "orders"
      ? prisma.$transaction([
          prisma.order.count({ where: orderSearch(q, lead, orderKind) }),
          prisma.order.findMany({ where: orderSearch(q, lead, orderKind), orderBy: { createdAt: "desc" }, skip, take: PAGE_SIZE, include: { user: { select: { name: true, role: true } } } }),
        ])
      : null,
    section === "overview"
      ? Promise.all([
          prisma.user.count({ where: { role: { not: "ADMIN" }, sessions: { some: { expiresAt: { gt: now } } } } }),
          prisma.loginEvent.count({ where: { success: true, createdAt: { gte: dayAgo }, role: { not: "ADMIN" } } }),
          prisma.loginEvent.count({ where: { success: true, createdAt: { gte: weekAgo }, role: { not: "ADMIN" } } }),
          prisma.loginEvent.count({ where: { success: false, createdAt: { gte: dayAgo } } }),
          prisma.pageView.groupBy({
            by: ["path"],
            where: { kind: "view", createdAt: { gte: monthAgo } },
            _count: { path: true },
            orderBy: { _count: { path: "desc" } },
            take: 20,
          }),
          prisma.loginEvent.findMany({ orderBy: { createdAt: "desc" }, take: 12, select: loginSelect }),
          prisma.testRide.count({ where: { createdAt: { gte: dayAgo } } }),
          prisma.dealerApplication.count({ where: { createdAt: { gte: dayAgo } } }),
        ]).then(([signedIn, loginsToday, loginsWeek, failedToday, visits, recent, ridesToday, dealersToday]) => ({ signedIn, loginsToday, loginsWeek, failedToday, visits, recent, ridesToday, dealersToday }))
      : null,
    section === "logins"
      ? prisma.$transaction([
          prisma.loginEvent.count({ where: loginSearch(loginRole, failedOnly, q) }),
          prisma.loginEvent.findMany({ where: loginSearch(loginRole, failedOnly, q), orderBy: { createdAt: "desc" }, skip, take: PAGE_SIZE, select: loginSelect }),
        ])
      : null,
    people
      ? prisma.$transaction([
          prisma.user.count({ where: userSearch(people, q) }),
          prisma.user.findMany({ where: userSearch(people, q), orderBy: ACCOUNT_ORDER[accountSort], skip, take: PAGE_SIZE, select: accountSelect }),
        ])
      : null,
    section === "rides"
      ? prisma.$transaction([
          prisma.testRide.count({ where: rideSearch(q, lead) }),
          prisma.testRide.findMany({
            where: rideSearch(q, lead),
            orderBy: { createdAt: "desc" },
            skip,
            take: PAGE_SIZE,
            include: { user: { select: { name: true, email: true, phone: true, role: true } } },
          }),
        ])
      : null,
    section === "applications"
      ? prisma.$transaction([
          prisma.dealerApplication.count({ where: applicationSearch(q, lead) }),
          prisma.dealerApplication.findMany({
            where: applicationSearch(q, lead),
            orderBy: { createdAt: "desc" },
            skip,
            take: PAGE_SIZE,
            include: { user: { select: { name: true, role: true } } },
          }),
        ])
      : null,
    section === "website" ? getSiteContent() : null,
    loadActivity(section, monthAgo),
    section === "photos" ? prisma.mediaAsset.findMany({ where: { slot: { in: photoSlots } }, select: { slot: true, updatedAt: true } }) : null,
    section === "settings"
      ? Promise.all([
          prisma.session.findMany({ where: { userId: session.user.id, expiresAt: { gt: now } }, orderBy: { createdAt: "desc" }, select: { id: true, createdAt: true, expiresAt: true } }),
          prisma.loginEvent.findMany({ where: { role: "ADMIN" }, orderBy: { createdAt: "desc" }, take: 10, select: loginSelect }),
          prisma.user.findMany({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, lastLoginAt: true, disabledAt: true, createdAt: true } }),
          prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
        ])
      : null,
  ]);
  const byRole = (groups: { role: string; _count: { _all: number } }[], role: string) => groups.find((group) => group.role === role)?._count._all ?? 0;
  const customers = byRole(userGroups, "MEMBER");
  const retailers = byRole(userGroups, "RETAILER");
  const newCustomers = byRole(freshUserGroups, "MEMBER");
  const newRetailers = byRole(freshUserGroups, "RETAILER");
  const uploadedPhotos = new Map((photoAssets ?? []).map((row) => [row.slot, row.updatedAt]));
  const rideByStatus = countByStatus(rideGroups);
  const applicationByStatus = countByStatus(applicationGroups);
  const orderByStatus = countByStatus(orderGroups);
  // Status chip counts follow the Scooters / Accessories filter; the menu count stays all orders.
  const chipByStatus = kindGroups ? countByStatus(kindGroups) : orderByStatus;
  const rideCount = rideByStatus.all;
  const applicationCount = applicationByStatus.all;
  const newLeads = (rideByStatus.NEW ?? 0) + (applicationByStatus.NEW ?? 0);
  const visits = overview?.visits ?? [];
  const visitMax = visits[0]?._count.path || 1;
  const nav = [
    { label: "Desk", items: [{ id: "overview" as const, label: "Overview", count: undefined }] },
    { label: "People", items: [{ id: "logins" as const, label: "Login history", count: undefined }, { id: "customers" as const, label: "Customers", count: customers, fresh: newCustomers, freshLabel: "joined in the last 24 hours" }, { id: "retailers" as const, label: "Retailers", count: retailers, fresh: newRetailers, freshLabel: "joined in the last 24 hours" }] },
    { label: "Forms", items: [{ id: "rides" as const, label: "Test rides", count: rideCount, fresh: rideByStatus.NEW ?? 0, freshLabel: "new, not contacted yet" }, { id: "applications" as const, label: "Dealer enquiries", count: applicationCount, fresh: applicationByStatus.NEW ?? 0, freshLabel: "new, not contacted yet" }] },
    { label: "Sales", items: [{ id: "orders" as const, label: "Orders", count: orderByStatus.all, fresh: orderByStatus.BOOKED ?? 0, freshLabel: "booked, not delivered yet", freshTag: "booked" }] },
    { label: "Content", items: [{ id: "models" as const, label: "Models", count: 3 }, { id: "accessories" as const, label: "Accessories", count: accessoryCount }, { id: "website" as const, label: "Website text", count: undefined }, { id: "photos" as const, label: "Photos", count: photoSlots.length }] },
    { label: "Account", items: [{ id: "settings" as const, label: "Desk and staff", count: undefined }] },
  ];
  const matching = q ? ` matching "${q}"` : "";
  const loginFilters = { ...(loginRole !== "all" ? { who: loginRole } : {}), ...(failedOnly ? { status: "failed" } : {}) };

  return (
    <div className="desk theme-heritage">
      <aside className="desk-side">
        <Link className="desk-brand" href="/admin">
          <img src="/media/logo" alt="" />
          <span><b>MRIGA</b><small>Desk</small></span>
        </Link>
        {/* Phone/tablet: the checkbox opens and closes the menu with CSS only, no script. */}
        <input type="checkbox" id="desk-menu" className="desk-menu-toggle" aria-label="Show menu" />
        <label htmlFor="desk-menu" className="desk-menu-btn" aria-hidden="true">
          <span>{copy.title}</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </label>
        <nav aria-label="Desk">
          {nav.map((group) => (
            <div className="desk-group" key={group.label}>
              <p>{group.label}</p>
              {group.items.map((item) => (
                <Link key={item.id} href={`/admin?section=${item.id}`} className={section === item.id ? "on" : undefined} aria-current={section === item.id ? "page" : undefined}>
                  {item.label}
                  {"fresh" in item && (item.fresh ?? 0) > 0
                    ? <em className="hot" title={`${item.fresh} ${item.freshLabel} · ${item.count} total`}><span className="sr-only">{item.fresh} {item.freshLabel}, </span>{item.fresh} {"freshTag" in item ? item.freshTag : "new"}</em>
                    : item.count !== undefined ? <em>{item.count}</em> : null}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="desk-foot">
          <div className="desk-me">
            <span>Signed in as</span>
            <b>{session.user.email}</b>
          </div>
          <Link href="/" target="_blank" rel="noopener">View website ↗</Link>
          <form action={signOutAdmin}><SubmitButton className="desk-signout" pending="Signing out…">Sign out</SubmitButton></form>
        </div>
      </aside>
      <main className="desk-main">
        <header className="desk-head">
          <div>
            <span>{copy.kicker}</span>
            <h1>{copy.title}</h1>
            <p>{copy.note}</p>
          </div>
        </header>
        {overview ? (
          <div className="desk-stack">
            <div className="stat-grid eight">
              <article className="stat-card"><b>{customers}</b><span>Customers</span></article>
              <article className="stat-card"><b>{retailers}</b><span>Retailers</span></article>
              <article className="stat-card"><b>{overview.loginsToday}</b><span>Customer and retailer logins, last 24 hours · {overview.loginsWeek} this week</span></article>
              <article className="stat-card"><b>{overview.signedIn}</b><span>Customers and retailers signed in now</span></article>
              <article className="stat-card"><b>{overview.failedToday}</b><span>Failed login attempts, last 24 hours</span></article>
              <article className={newLeads > 0 ? "stat-card hot" : "stat-card"}><Link href={(rideByStatus.NEW ?? 0) > 0 ? "/admin?section=rides&lead=NEW" : "/admin?section=applications&lead=NEW"}><b>{newLeads}</b><span>New leads waiting for a call · {rideCount} rides, {applicationCount} dealer in total</span></Link></article>
              <article className="stat-card"><b>{overview.ridesToday}</b><span>Test rides booked, last 24 hours</span></article>
              <article className="stat-card"><b>{overview.dealersToday}</b><span>Dealer enquiries, last 24 hours</span></article>
            </div>
            <section className="desk-panel">
              <h2>Latest logins</h2>
              <p>Customers, retailers, and the desk. <Link href="/admin?section=logins">See the full history</Link>.</p>
              <LoginTable rows={overview.recent} empty="No logins yet." />
            </section>
            <section className="desk-panel">
              <h2>Pages people open</h2>
              <p>Last 30 days. One count per page per browser session, so a refresh does not inflate the number.</p>
              {visits.length === 0 ? <Empty>No visits yet. Open the public site, then come back.</Empty> : (
                <ol className="desk-bars">
                  {visits.map((row) => (
                    <li key={row.path}>
                      <span>{PATH_LABELS[row.path] || row.path}</span>
                      <div className="desk-bar-track" aria-hidden="true"><div style={{ width: `${Math.max(4, (row._count.path / visitMax) * 100)}%` }} /></div>
                      <b>{row._count.path.toLocaleString("en-IN")}</b>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <section className="desk-panel">
              <h2>Where customers spend time</h2>
              <SectionTotals rows={activity} role="MEMBER" />
            </section>
            <section className="desk-panel">
              <h2>Where retailers spend time</h2>
              <SectionTotals rows={activity} role="RETAILER" />
            </section>
          </div>
        ) : null}

        {logins ? (
          <section className="desk-panel">
            <h2>{logins[0]} {failedOnly ? "failed " : ""}{logins[0] === 1 ? "login" : "logins"}{matching}</h2>
            <div className="desk-chips">
              {LOGIN_ROLES.map((role) => (
                <Link key={role} className={loginRole === role ? "on" : undefined} href={`/admin?${new URLSearchParams({ section: "logins", ...(role !== "all" ? { who: role } : {}), ...(failedOnly ? { status: "failed" } : {}) })}`}>
                  {role === "all" ? "Everyone" : ROLE_LABEL[role]}
                </Link>
              ))}
              <Link className={failedOnly ? "on" : undefined} href={`/admin?${new URLSearchParams({ section: "logins", ...(loginRole !== "all" ? { who: loginRole } : {}), ...(failedOnly ? {} : { status: "failed" }) })}`}>
                Failed only
              </Link>
            </div>
            <SearchBar section={section} q={q} placeholder="Email, phone, name, or IP" extra={loginFilters} />
            <LoginTable rows={logins[1]} empty={q || failedOnly || loginRole !== "all" ? "No logins match these filters." : "No logins yet."} />
            <Pager section={section} q={q} page={page} total={logins[0]} extra={loginFilters} />
          </section>
        ) : null}

        {people && accounts ? (
          <section className="desk-panel">
            <h2>{accounts[0]} {people === "MEMBER" ? "customer" : "retailer"} {accounts[0] === 1 ? "account" : "accounts"}{matching}</h2>
            <div className="desk-chips" aria-label="Sort">
              {ACCOUNT_SORTS.map((option) => (
                <Link key={option.id} className={accountSort === option.id ? "on" : undefined} aria-current={accountSort === option.id ? "true" : undefined} href={`/admin?${new URLSearchParams({ section, ...(q ? { q } : {}), ...(option.id !== "new" ? { sort: option.id } : {}) })}`}>
                  {option.label}
                </Link>
              ))}
            </div>
            <SearchBar section={section} q={q} placeholder="Name, email, or phone" extra={sortFilter} />
            <ExportLink kind={section === "customers" ? "customers" : "retailers"} q={q} total={accounts[0]} />
            {params.saved === "blocked" ? <p className="desk-note" role="status">Account blocked. It was signed out everywhere and cannot sign in until unblocked.</p> : params.saved === "unblocked" ? <p className="desk-note" role="status">Account unblocked. It can sign in again.</p> : null}
            <AccountTable back={listUrl} freshSince={dayAgo} rows={accounts[1]} empty={q ? "No accounts match that search." : people === "MEMBER" ? "No customer accounts yet." : "No retailer accounts yet. Create one from an approved enquiry in Dealer enquiries."} />
            <Pager section={section} q={q} page={page} total={accounts[0]} extra={sortFilter} />
            <h3 className="desk-sub">Time and clicks · last 30 days</h3>
            <ActivityTable rows={activity} role={people} />
          </section>
        ) : null}

        {rides ? (
          <section className="desk-panel">
            <h2>{rides[0]} test {rides[0] === 1 ? "ride" : "rides"}{matching}</h2>
            <StatusChips kind="ride" section={section} q={q} active={lead} counts={rideByStatus} />
            <SearchBar section={section} q={q} placeholder="Name, phone, or city" extra={lead ? { lead } : {}} />
            {params.deleted ? <p className="desk-note" role="status">Deleted.</p> : null}
            <ExportLink kind="rides" q={q} lead={lead} total={rides[0]} />
            {rides[1].length === 0 ? <Empty>{q ? "No reservations match that search." : "No reservations yet. They appear here as soon as someone books from the site."}</Empty> : (
              <div className="desk-table">
                <table className="admin-table cards">
                  <thead><tr><th>Received</th><th>Name</th><th>Phone</th><th>City</th><th>Model</th><th>Preferred date</th><th>Account</th><th>Follow-up</th></tr></thead>
                  <tbody>
                    {rides[1].map((ride) => (
                      <tr key={ride.id} id={`lead-${ride.id}`} className={[ride.status === "NEW" ? "is-new" : "", params.updated === ride.id ? "just-saved" : ""].join(" ").trim() || undefined}>
                        <td data-label="Received"><Ago date={ride.createdAt} />{ride.status === "NEW" ? <><br /><StatusPill kind="ride" status="NEW" /></> : null}</td>
                        <td data-label="Name"><b>{ride.name}</b></td>
                        <td data-label="Phone"><PhoneLinks phone={ride.phone} message={`Hi ${ride.name.split(" ")[0]}, this is MRIGA about your ${ride.model} test ride.`} /></td>
                        <td data-label="City">{ride.city}</td>
                        <td data-label="Model">{ride.model}</td>
                        <td data-label="Preferred date">{ride.date || "—"}</td>
                        <td data-label="Account">{ride.user ? <>{ride.user.name}<br /><small>{ROLE_LABEL[ride.user.role] ?? ride.user.role} · {ride.user.email || ride.user.phone}</small></> : "Guest"}</td>
                        <td data-label="Follow-up"><LeadForm kind="ride" id={ride.id} status={ride.status} note={ride.adminNote} statusAt={ride.statusAt} confirmedAt={ride.confirmedAt} back={listUrl} saved={params.updated === ride.id} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pager section={section} q={q} page={page} total={rides[0]} />
          </section>
        ) : null}

        {applications ? (
          <section className="desk-panel">
            <h2>{applications[0]} dealer {applications[0] === 1 ? "enquiry" : "enquiries"}{matching}</h2>
            <StatusChips kind="dealer" section={section} q={q} active={lead} counts={applicationByStatus} />
            <SearchBar section={section} q={q} placeholder="Reference, name, location, phone, or model" extra={lead ? { lead } : {}} />
            {params.deleted ? <p className="desk-note" role="status">Deleted.</p> : null}
            <ExportLink kind="applications" q={q} lead={lead} total={applications[0]} />
            {applications[1].length === 0 ? <Empty>{q ? "No enquiries match that search." : "No dealer enquiries yet. They appear here when someone sends the form on the Dealers page."}</Empty> : (
              <div className="desk-table">
                <table className="admin-table cards">
                  <thead><tr><th>Received</th><th>Name</th><th>Phone</th><th>Location</th><th>Model</th><th>Account</th><th>Follow-up</th></tr></thead>
                  <tbody>
                    {applications[1].map((item) => (
                      <tr key={item.id} id={`lead-${item.id}`} className={[item.status === "NEW" ? "is-new" : "", params.updated === item.id ? "just-saved" : ""].join(" ").trim() || undefined}>
                        <td data-label="Received"><Ago date={item.createdAt} /><br /><small>{item.reference}</small>{item.status === "NEW" ? <><br /><StatusPill kind="dealer" status="NEW" /></> : null}</td>
                        <td data-label="Name"><b>{item.name}</b></td>
                        <td data-label="Phone"><PhoneLinks phone={item.phone} message={`Hi ${item.name.split(" ")[0]}, this is MRIGA about your dealer enquiry ${item.reference}.`} /></td>
                        <td data-label="Location">{item.location}</td>
                        <td data-label="Model">{item.model}</td>
                        <td data-label="Account">{item.user ? <>{item.user.name}<br /><small>{ROLE_LABEL[item.user.role] ?? item.user.role}</small></> : "Guest"}</td>
                        <td data-label="Follow-up">
                          <LeadForm kind="dealer" id={item.id} status={item.status} note={item.adminNote} statusAt={item.statusAt} back={listUrl} saved={params.updated === item.id} />
                          {item.status === "APPROVED" && item.user?.role !== "RETAILER" ? <IssueLogin id={item.id} mode="retailer" label="Create retailer login" confirm={`Create a retailer login for ${item.name} on ${item.phone}?`} /> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pager section={section} q={q} page={page} total={applications[0]} />
          </section>
        ) : null}

        {content ? (
          <div className="desk-stack">
            {CONTENT_GROUPS.filter((group) => group.id !== "mira").map((group) => (
              <section className="desk-panel" key={group.id} id={`block-${group.id}`}>
                <h2>{group.title}</h2>
                <p>{group.note}</p>
                {params.saved === "text" && params.block === group.id ? <p className="desk-note" role="status">Saved. The public site shows this text now.</p> : null}
                <form className="form" action={saveSiteContent}>
                  <input type="hidden" name="block" value={group.id} />
                  <div className="field-grid">
                    {group.keys.map((key) => {
                      const field = CONTENT_FIELDS.find((item) => item.key === key);
                      if (!field) return null;
                      const long = LONG_FIELDS.has(field.key);
                      const max = fieldMax(field.key);
                      return (
                        <div className={long ? "fld wide" : "fld"} key={field.key}>
                          <label htmlFor={field.key}>{field.label}</label>
                          {long ? (
                            <textarea id={field.key} name={field.key} className="plain-in" rows={4} maxLength={max} defaultValue={content[field.key as ContentKey]} aria-describedby={`${field.key}-hint`} />
                          ) : (
                            <input id={field.key} name={field.key} className="plain-in" maxLength={max} defaultValue={content[field.key as ContentKey]} aria-describedby={`${field.key}-hint`} />
                          )}
                          <small className="fld-hint" id={`${field.key}-hint`}>{FIELD_HINTS[field.key] ?? `Up to ${max} characters.`}</small>
                        </div>
                      );
                    })}
                  </div>
                  <SubmitButton className="btn btn-p" pending="Saving…">Save {group.title}</SubmitButton>
                </form>
              </section>
            ))}
          </div>
        ) : null}

        {orders ? (
          <div className="desk-stack">
            <section className="desk-panel" id="new-order">
              <h2>Record a sale</h2>
              <p>Add it when a scooter is booked or handed over at the showroom. If the mobile number matches a customer account, the order shows on their My account page.</p>
              {params.saved && ORDER_NOTES[params.saved] ? (
                <p className={ORDER_NOTES[params.saved].bad ? "desk-note bad" : "desk-note"} role={ORDER_NOTES[params.saved].bad ? "alert" : "status"}>
                  {ORDER_NOTES[params.saved].text}{params.saved === "order-new" ? (params.linked ? " Linked to their account." : params.walkin ? " Saved as a walk-in sale." : " No account has this number, so it is kept on the desk only.") : ""}
                </p>
              ) : null}
              <form className="form" action={saveOrder}>
                <div className="field-grid order-grid">
                  <div className="fld"><label htmlFor="o-name">Customer name</label><input id="o-name" name="name" className="plain-in" required minLength={2} maxLength={80} autoComplete="off" /></div>
                  <div className="fld"><label htmlFor="o-phone">Mobile</label><input id="o-phone" name="phone" className="plain-in" required inputMode="tel" maxLength={16} autoComplete="off" /></div>
                  <div className="fld"><label htmlFor="o-model">Model</label><select id="o-model" name="model" className="plain-in" defaultValue="MIRA">{ORDER_MODELS.map((model) => <option key={model} value={model}>{model}</option>)}</select></div>
                  <div className="fld"><label htmlFor="o-colour">Colour</label><input id="o-colour" name="colour" className="plain-in" maxLength={40} placeholder="e.g. Barbie Blush" /></div>
                  <div className="fld"><label htmlFor="o-battery">Battery</label><select id="o-battery" name="battery" className="plain-in" defaultValue="Lithium">{ORDER_BATTERIES.map((battery) => <option key={battery} value={battery}>{battery}</option>)}</select></div>
                  <div className="fld"><label htmlFor="o-amount">Price (₹)</label><input id="o-amount" name="amount" className="plain-in" inputMode="numeric" maxLength={9} placeholder="75000" /></div>
                  <div className="fld"><label htmlFor="o-status">Status</label><select id="o-status" name="status" className="plain-in" defaultValue="BOOKED">{ORDER_STATUSES.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}</select></div>
                  <div className="fld wide"><label htmlFor="o-note">Note</label><input id="o-note" name="note" className="plain-in" maxLength={NOTE_MAX} placeholder="e.g. delivery on Saturday, paid in full" /></div>
                </div>
                <SubmitButton className="btn btn-p" pending="Saving…">Save sale</SubmitButton>
              </form>
            </section>
            <AccessorySaleForm items={saleItems} />
            <section className="desk-panel">
              <h2>{orders[0]} {orders[0] === 1 ? "order" : "orders"}{matching}</h2>
              <div className="desk-chips" aria-label="Filter by what was sold">
                {([[null, "Everything"], ["SCOOTER", "Scooters"], ["ACCESSORY", "Accessories"]] as const).map(([id, label]) => (
                  <Link key={label} className={orderKind === id ? "on" : undefined} aria-current={orderKind === id ? "true" : undefined} href={`/admin?${new URLSearchParams({ section, ...(q ? { q } : {}), ...(lead ? { lead } : {}), ...(id ? { kind: id } : {}) })}`}>{label}</Link>
                ))}
              </div>
              <div className="desk-chips" aria-label="Filter by status">
                <Link className={lead ? undefined : "on"} aria-current={lead ? undefined : "true"} href={`/admin?${new URLSearchParams({ section, ...(q ? { q } : {}), ...(orderKind ? { kind: orderKind } : {}) })}`}>All <span>{chipByStatus.all}</span></Link>
                {ORDER_STATUSES.map((status) => (
                  <Link key={status.id} className={lead === status.id ? "on" : undefined} aria-current={lead === status.id ? "true" : undefined} href={`/admin?${new URLSearchParams({ section, ...(q ? { q } : {}), lead: status.id, ...(orderKind ? { kind: orderKind } : {}) })}`}>{status.label} <span>{chipByStatus[status.id] ?? 0}</span></Link>
                ))}
              </div>
              <SearchBar section={section} q={q} placeholder="Reference, name, phone, model or accessory" extra={{ ...(lead ? { lead } : {}), ...(orderKind ? { kind: orderKind } : {}) }} />
              {params.deleted ? <p className="desk-note" role="status">Order deleted.</p> : null}
              {orders[1].length === 0 ? <Empty>{q ? "No orders match that search." : "No orders yet. Record the first sale above."}</Empty> : (
                <div className="desk-table">
                  <table className="admin-table cards">
                    <thead><tr><th>Booked</th><th>Customer</th><th>Item</th><th>Price</th><th>Account</th><th>Status</th></tr></thead>
                    <tbody>
                      {orders[1].map((order) => (
                        <tr key={order.id} id={`order-${order.id}`} className={params.updated === order.id ? "just-saved" : undefined}>
                          <td data-label="Booked"><Ago date={order.createdAt} /><br /><small>{order.reference}</small></td>
                          <td data-label="Customer"><b>{order.name}</b><br /><PhoneLinks phone={order.phone} message={`Hi ${order.name.split(" ")[0]}, this is MRIGA about your ${order.model} (${order.reference}).`} /></td>
                          <td data-label="Item">
                            {order.kind === "ACCESSORY" ? (
                              <><b>{order.model}{order.quantity > 1 ? ` × ${order.quantity}` : ""}</b><br /><small>{["Accessory", order.colour].filter(Boolean).join(" · ")}</small></>
                            ) : (
                              <><b>{order.model}</b><br /><small>{[order.colour, order.battery].filter(Boolean).join(" · ") || "—"}</small></>
                            )}
                          </td>
                          <td data-label="Price">{rupees(order.amount)}</td>
                          <td data-label="Account">{order.user ? <>{order.user.name}<br /><small>{ROLE_LABEL[order.user.role] ?? order.user.role}</small></> : <small>No account</small>}</td>
                          <td data-label="Status">
                            <form className="lead-form" action={saveOrder}>
                              <input type="hidden" name="id" value={order.id} />
                              <label className="sr-only" htmlFor={`ostatus-${order.id}`}>Order status</label>
                              <select id={`ostatus-${order.id}`} name="status" className="plain-in" defaultValue={order.status}>
                                {ORDER_STATUSES.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}
                              </select>
                              <label className="sr-only" htmlFor={`onote-${order.id}`}>Note</label>
                              <textarea id={`onote-${order.id}`} name="note" className="plain-in" rows={2} maxLength={NOTE_MAX} defaultValue={order.adminNote ?? ""} placeholder="Note" />
                              <div className="lead-form-foot">
                                <SubmitButton className="btn btn-g btn-sm" pending="Saving…">Save</SubmitButton>
                                {params.updated === order.id ? <span className="lead-saved" role="status">Saved</span> : order.deliveredAt ? <small>Delivered <Ago date={order.deliveredAt} /></small> : <small><span className={`desk-pill ${orderStatus(order.status).tone}`}>{orderStatus(order.status).label}</span></small>}
                                <ConfirmSubmit className="lead-delete" formAction={deleteOrder} pending="Deleting…" message={`Delete order ${order.reference}? Use this only for a mistake. It cannot be undone.`}>Delete</ConfirmSubmit>
                              </div>
                            </form>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <Pager section={section} q={q} page={page} total={orders[0]} extra={{ ...(lead ? { lead } : {}), ...(orderKind ? { kind: orderKind } : {}) }} />
            </section>
          </div>
        ) : null}

        {section === "models" ? <ModelsPanel query={params} /> : null}
        {section === "accessories" ? <AccessoriesPanel query={params} /> : null}

        {desk ? (
          <div className="desk-stack">
            <section className="desk-panel" id="password">
              <h2>Change desk password</h2>
              <p>At least 12 characters with a letter and a number. Saving signs the desk out on every other browser.</p>
              {params.saved?.startsWith("pw-") ? (
                <p className={params.saved === "pw-ok" ? "desk-note" : "desk-note bad"} role={params.saved === "pw-ok" ? "status" : "alert"}>{PASSWORD_NOTES[params.saved] ?? PASSWORD_NOTES["pw-weak"]}{params.saved === "pw-ok" && Number(params.n) > 0 ? ` Signed out ${params.n} other ${params.n === "1" ? "browser" : "browsers"}.` : ""}</p>
              ) : null}
              <form className="form desk-pw" action={changeAdminPassword}>
                <input type="text" name="username" autoComplete="username" defaultValue={session.user.email ?? ""} hidden readOnly />
                <div className="field-grid">
                  <div className="fld wide"><label htmlFor="pw-current">Current password</label><input id="pw-current" name="current" type="password" className="plain-in" autoComplete="current-password" required maxLength={128} /></div>
                  <div className="fld"><label htmlFor="pw-next">New password</label><input id="pw-next" name="next" type="password" className="plain-in" autoComplete="new-password" required minLength={12} maxLength={128} /></div>
                  <div className="fld"><label htmlFor="pw-confirm">New password again</label><input id="pw-confirm" name="confirm" type="password" className="plain-in" autoComplete="new-password" required minLength={12} maxLength={128} /></div>
                </div>
                <SubmitButton className="btn btn-p" pending="Saving…">Change password</SubmitButton>
              </form>
            </section>
            <section className="desk-panel" id="sessions">
              <h2>Where the desk is signed in</h2>
              <p>{desk[0].length} active desk {desk[0].length === 1 ? "session" : "sessions"}. Each lasts 12 hours.</p>
              {params.saved === "others" ? <p className="desk-note" role="status">Signed out {params.n ?? "0"} other {params.n === "1" ? "browser" : "browsers"}.</p> : null}
              <ul className="desk-sessions">
                {desk[0].map((row) => (
                  <li key={row.id}><b>{row.id === session.id ? "This browser" : "Another browser"}</b><span>Signed in <Ago date={row.createdAt} /> · ends <Ago date={row.expiresAt} /></span></li>
                ))}
              </ul>
              {desk[0].length > 1 ? (
                <form action={signOutOtherDesks}><SubmitButton className="btn btn-g btn-sm" pending="Signing out…">Sign out everywhere else</SubmitButton></form>
              ) : null}
              <h3 className="desk-sub">Recent desk sign-ins</h3>
              <LoginTable rows={desk[1]} empty="No desk sign-ins recorded yet." />
            </section>
            <section className="desk-panel" id="staff">
              <h2>Staff logins</h2>
              <p>Everyone who works on the desk gets their own login, so the activity log below shows who changed what. {owner ? "Only you, the owner, can add or block staff." : "Only the owner's account can add or block staff."}</p>
              {params.saved === "blocked" ? <p className="desk-note" role="status">Staff login blocked and signed out everywhere.</p> : params.saved === "unblocked" ? <p className="desk-note" role="status">Staff login unblocked.</p> : null}
              <ul className="desk-sessions">
                {desk[2].map((person) => {
                  const isOwnerRow = Boolean(ownerEmail && person.email === ownerEmail);
                  return (
                    <li key={person.id} className="staff-row">
                      <b>{person.name}</b>
                      <span>{person.email}</span>
                      <span>{person.lastLoginAt ? <>Last sign-in <Ago date={person.lastLoginAt} /></> : "Never signed in"}</span>
                      {isOwnerRow ? <span className="desk-pill ok">Owner</span> : person.disabledAt ? <span className="desk-pill off">Blocked</span> : <span className="desk-pill wait">Staff</span>}
                      {owner && !isOwnerRow ? <BlockButton id={person.id} name={person.name} blocked={Boolean(person.disabledAt)} back="/admin?section=settings#staff" /> : null}
                    </li>
                  );
                })}
              </ul>
              {owner ? (<><h3 className="desk-sub">Add a staff login</h3><StaffForm /></>) : null}
            </section>
            <section className="desk-panel" id="activity">
              <h2>Desk activity</h2>
              <p>The last 100 changes made on the desk: lead updates, sales, photos, text, logins given out and accounts blocked.</p>
              {desk[3].length === 0 ? <Empty>No changes recorded yet. They appear here from now on.</Empty> : (
                <div className="desk-table">
                  <table className="admin-table cards">
                    <thead><tr><th>When</th><th>Who</th><th>What</th><th>On</th></tr></thead>
                    <tbody>
                      {desk[3].map((row) => (
                        <tr key={row.id}>
                          <td data-label="When"><Ago date={row.createdAt} /></td>
                          <td data-label="Who"><b>{row.actorName}</b></td>
                          <td data-label="What">{row.action}</td>
                          <td data-label="On">{row.target || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        ) : null}

        {section === "photos" ? (
          <div className="desk-stack">
            {PHOTO_GROUPS.map((group) => (
              <section className="desk-panel" key={group.id}>
                <h2>{group.title}</h2>
                <p>{group.note}</p>
                <div className="photo-grid">
                  {MEDIA_SLOTS.filter((slot) => slot.group === group.id).map((slot) => {
                    const uploadedAt = uploadedPhotos.get(slot.id);
                    // Changes whenever the photo does, so the browser never shows a stale copy.
                    const version = (params.saved === slot.id || params.saved === `removed-${slot.id}`) && params.t ? params.t : uploadedAt?.getTime() ?? "built-in";
                    return (
                      <div key={slot.id} id={`photo-${slot.id}`} className="photo-card">
                        <b>{slot.label}{uploadedAt ? <em className="slot-tag on">Uploaded</em> : <em className="slot-tag">Built-in</em>}</b>
                        <form action={saveMedia} className="photo-form">
                          <input type="hidden" name="slot" value={slot.id} />
                          <PhotoPicker current={`/media/${slot.id}?v=${version}`} slot={slot.id} direct={direct} maxBytes={direct ? MAX_DIRECT_BYTES : MAX_UPLOAD_BYTES} maxLabel={direct ? MAX_DIRECT_LABEL : MAX_UPLOAD_LABEL} />
                        </form>
                        {uploadedAt ? (
                          <form action={removeMedia}>
                            <input type="hidden" name="slot" value={slot.id} />
                            <SubmitButton className="btn btn-l btn-sm photo-remove" pending="Removing…">Use built-in photo</SubmitButton>
                          </form>
                        ) : null}
                        {params.saved === slot.id ? <p className="desk-note" role="status">Photo saved. It is live now.</p> : null}
                        {params.saved === `removed-${slot.id}` ? <p className="desk-note" role="status">Back to the built-in photo.</p> : null}
                        {params.saved === "photo-error" && params.slot === slot.id ? <p className="desk-note bad" role="alert">Use a JPG, PNG, or WEBP under {direct ? MAX_DIRECT_LABEL : MAX_UPLOAD_LABEL}.</p> : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : null}
      </main>
    </div>
  );
}

type ActivityRow = {
  userId: string | null;
  path: string;
  kind: string;
  seconds: number;
  clicks: number;
  user: { name: string; role: string; email: string | null; phone: string | null } | null;
};

function clock(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes < 1) return `${rest}s`;
  return `${minutes}m ${rest}s`;
}

function SectionTotals({ rows, role }: { rows: ActivityRow[]; role: "MEMBER" | "RETAILER" }) {
  const totals = new Map<string, { seconds: number; clicks: number }>();
  for (const row of rows) {
    if (row.user?.role !== role) continue;
    const spot = totals.get(row.path) ?? { seconds: 0, clicks: 0 };
    if (row.kind === "time") spot.seconds += row.seconds;
    if (row.kind === "click") spot.clicks += row.clicks;
    totals.set(row.path, spot);
  }
  const list = [...totals.entries()].sort((a, b) => b[1].seconds - a[1].seconds || b[1].clicks - a[1].clicks);
  if (list.length === 0) return <Empty>No time recorded yet. It starts after a customer or retailer signs in and moves around the site.</Empty>;
  return (
    <div className="desk-table">
      <table className="admin-table cards">
        <thead><tr><th>Section</th><th>Time spent</th><th>Clicks</th></tr></thead>
        <tbody>
          {list.map(([path, spot]) => (
            <tr key={path}><td data-label="Section"><b>{PATH_LABELS[path] || path}</b></td><td data-label="Time spent">{clock(spot.seconds)}</td><td data-label="Clicks">{spot.clicks}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ActivityTable({ rows, role }: { rows: ActivityRow[]; role: "MEMBER" | "RETAILER" }) {
  const people = new Map<string, { name: string; contact: string; seconds: number; clicks: number; paths: Map<string, { seconds: number; clicks: number }> }>();
  for (const row of rows) {
    if (!row.userId || row.user?.role !== role) continue;
    const person = people.get(row.userId) ?? { name: row.user.name, contact: row.user.email || row.user.phone || "—", seconds: 0, clicks: 0, paths: new Map() };
    const spot = person.paths.get(row.path) ?? { seconds: 0, clicks: 0 };
    if (row.kind === "time") {
      person.seconds += row.seconds;
      spot.seconds += row.seconds;
    }
    if (row.kind === "click") {
      person.clicks += row.clicks;
      spot.clicks += row.clicks;
    }
    person.paths.set(row.path, spot);
    people.set(row.userId, person);
  }
  const list = [...people.values()].sort((a, b) => b.seconds - a.seconds || b.clicks - a.clicks);
  if (list.length === 0) return <Empty>Nothing recorded for this group yet.</Empty>;
  return (
    <div className="desk-table">
      <table className="admin-table cards">
        <thead><tr><th>Name</th><th>Time on site</th><th>Most time</th><th>Clicks</th><th>Sections opened</th></tr></thead>
        <tbody>
          {list.map((person) => {
            const ranked = [...person.paths.entries()].sort((a, b) => b[1].seconds - a[1].seconds || b[1].clicks - a[1].clicks);
            const top = ranked[0];
            return (
              <tr key={person.contact + person.name}>
                <td data-label="Name"><b>{person.name}</b><br /><small>{person.contact}</small></td>
                <td data-label="Time on site">{clock(person.seconds)}</td>
                <td data-label="Most time">{top ? `${PATH_LABELS[top[0]] || top[0]} · ${clock(top[1].seconds)}` : "—"}</td>
                <td data-label="Clicks">{person.clicks}</td>
                <td data-label="Sections opened">{ranked.map(([path, spot]) => `${PATH_LABELS[path] || path} (${spot.clicks})`).join(", ")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const ROLE_LABEL: Record<string, string> = { MEMBER: "Customer", RETAILER: "Retailer", ADMIN: "Desk" };
const METHOD_LABEL: Record<string, string> = { password: "Password", google: "Google", signup: "New account" };

type LoginRow = {
  id: string;
  createdAt: Date;
  role: string;
  method: string;
  success: boolean;
  identifier: string;
  ip: string | null;
  userAgent: string | null;
  user: { name: string } | null;
};

function LoginTable({ rows, empty }: { rows: LoginRow[]; empty: string }) {
  if (rows.length === 0) return <Empty>{empty}</Empty>;
  return (
    <div className="desk-table">
      <table className="admin-table cards">
        <thead><tr><th>When</th><th>Who</th><th>Type</th><th>How</th><th>Result</th><th>IP</th><th>Device</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td data-label="When"><Ago date={row.createdAt} /></td>
              <td data-label="Who"><b>{row.user?.name ?? "—"}</b><br /><small>{row.identifier}</small></td>
              <td data-label="Type">{ROLE_LABEL[row.role] ?? row.role}</td>
              <td data-label="How">{METHOD_LABEL[row.method] ?? row.method}</td>
              <td data-label="Result"><span className={row.success ? "desk-pill ok" : "desk-pill bad"}>{row.success ? "Signed in" : "Failed"}</span></td>
              <td data-label="IP">{row.ip ?? "—"}</td>
              <td data-label="Device">{deviceLabel(row.userAgent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AccountTable({ rows, empty, freshSince, back }: { back: string; freshSince: Date; rows: { id: string; createdAt: Date; lastLoginAt: Date | null; disabledAt: Date | null; name: string; email: string | null; phone: string | null; _count: { logins: number } }[]; empty: string }) {
  if (rows.length === 0) return <Empty>{empty}</Empty>;
  return (
    <div className="desk-table">
      <table className="admin-table cards">
        <thead><tr><th>Joined</th><th>Name</th><th>Email</th><th>Phone</th><th>Last login</th><th>Logins</th><th>Password</th><th>Access</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={row.disabledAt ? "is-blocked" : undefined}>
              <td data-label="Joined"><Ago date={row.createdAt} />{row.createdAt >= freshSince ? <><br /><span className="desk-pill new">New</span></> : null}</td>
              <td data-label="Name"><b>{row.name}</b>{row.disabledAt ? <><br /><span className="desk-pill off">Blocked</span></> : null}</td>
              <td data-label="Email">{row.email || "—"}</td>
              <td data-label="Phone">{row.phone || "—"}</td>
              <td data-label="Last login">{row.lastLoginAt ? <Ago date={row.lastLoginAt} /> : "Never"}</td>
              <td data-label="Logins">{row._count.logins}</td>
              <td data-label="Password"><IssueLogin id={row.id} mode="reset" label="Reset password" confirm={`Give ${row.name} a new temporary password? Their current password stops working and they are signed out everywhere.`} /></td>
              <td data-label="Access"><BlockButton id={row.id} name={row.name} blocked={Boolean(row.disabledAt)} back={back} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SearchBar({ section, q, placeholder, extra = {} }: { section: Section; q: string; placeholder: string; extra?: Record<string, string> }) {
  const clear = `/admin?${new URLSearchParams({ section, ...extra })}`;
  return (
    <form className="desk-tools" action="/admin" method="get" role="search">
      <input type="hidden" name="section" value={section} />
      {Object.entries(extra).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
      <input className="plain-in" type="search" name="q" defaultValue={q} placeholder={placeholder} maxLength={80} aria-label="Search" />
      <button className="btn btn-g btn-sm" type="submit">Search</button>
      {q ? <Link className="btn btn-g btn-sm" href={clear}>Clear</Link> : null}
    </form>
  );
}

function Pager({ section, q, page, total, extra = {} }: { section: Section; q: string; page: number; total: number; extra?: Record<string, string> }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  const href = (target: number) => `/admin?${new URLSearchParams({ section, ...extra, ...(q ? { q } : {}), page: String(target) })}`;
  return (
    <nav className="desk-pager" aria-label="Pages">
      <span>Page {Math.min(page, pages)} of {pages}</span>
      <div>
        {page > 1 ? <Link href={href(page - 1)}>Previous</Link> : <span className="off">Previous</span>}
        {page < pages ? <Link href={href(page + 1)}>Next</Link> : <span className="off">Next</span>}
      </div>
    </nav>
  );
}

function countByStatus(groups: { status: string; _count: { _all: number } }[]) {
  const counts: Record<string, number> & { all: number } = { all: 0 };
  for (const group of groups) {
    counts[group.status] = group._count._all;
    counts.all += group._count._all;
  }
  return counts;
}

function StatusPill({ kind, status }: { kind: LeadKind; status: string }) {
  const info = statusInfo(kind, status);
  return <span className={`desk-pill ${info.tone}`}>{info.label}</span>;
}

function StatusChips({ kind, section, q, active, counts }: { kind: LeadKind; section: Section; q: string; active: string | null; counts: Record<string, number> & { all: number } }) {
  const href = (status: string | null) => `/admin?${new URLSearchParams({ section, ...(q ? { q } : {}), ...(status ? { lead: status } : {}) })}`;
  return (
    <div className="desk-chips" aria-label="Filter by follow-up">
      <Link className={active ? undefined : "on"} aria-current={active ? undefined : "true"} href={href(null)}>All <span>{counts.all}</span></Link>
      {statusesFor(kind).map((status) => (
        <Link key={status.id} className={active === status.id ? "on" : undefined} aria-current={active === status.id ? "true" : undefined} href={href(status.id)}>
          {status.label} <span>{counts[status.id] ?? 0}</span>
        </Link>
      ))}
    </div>
  );
}

function LeadForm({ kind, id, status, note, statusAt, confirmedAt = null, back, saved }: { kind: LeadKind; id: string; status: string; note: string | null; statusAt: Date | null; confirmedAt?: Date | null; back: string; saved: boolean }) {
  return (
    <form className="lead-form" action={updateLead}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <label className="sr-only" htmlFor={`status-${id}`}>Follow-up status</label>
      <select id={`status-${id}`} name="status" className="plain-in" defaultValue={status}>
        {statusesFor(kind).map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
      {kind === "ride" ? (
        <div className="lead-time">
          <label htmlFor={`time-${id}`}>Ride time fixed with the customer</label>
          <input id={`time-${id}`} name="confirmed" type="datetime-local" className="plain-in" defaultValue={toIstInput(confirmedAt)} />
          <small>India time. Shows on their My account page.</small>
        </div>
      ) : null}
      <label className="sr-only" htmlFor={`note-${id}`}>Note</label>
      <textarea id={`note-${id}`} name="note" className="plain-in" rows={2} maxLength={NOTE_MAX} defaultValue={note ?? ""} placeholder="Note, e.g. call back Monday" />
      <div className="lead-form-foot">
        <SubmitButton className="btn btn-g btn-sm" pending="Saving…">Save</SubmitButton>
        {saved ? <span className="lead-saved" role="status">Saved</span> : statusAt ? <small>Updated <Ago date={statusAt} /></small> : null}
        <ConfirmSubmit className="lead-delete" formAction={deleteLead} pending="Deleting…" message="Delete this lead for good? Use this only for spam or test entries. It cannot be undone.">Delete</ConfirmSubmit>
      </div>
    </form>
  );
}

// Call and WhatsApp links for a lead's number, so the desk can reply straight from the list.
function PhoneLinks({ phone, message }: { phone: string; message: string }) {
  if (!phone) return <small>No mobile</small>;
  const chat = whatsappLink(phone, message);
  return (
    <span className="phone-links">
      <a href={`tel:${telHref(phone)}`}>{phone}</a>
      {chat ? <a className="wa-link" href={chat} target="_blank" rel="noopener">WhatsApp</a> : null}
    </span>
  );
}

const PASSWORD_NOTES: Record<string, string> = {
  "pw-ok": "Password changed.",
  "pw-current": "The current password is not correct. Nothing was changed.",
  "pw-weak": "Use at least 12 characters with a letter and a number.",
  "pw-match": "The two new passwords do not match.",
  "pw-same": "The new password must be different from the current one.",
  "pw-limit": "Too many attempts. Try again in an hour.",
};

// Downloads the rows the list shows (same search and filter) as a CSV for Excel or Google Sheets.
function ExportLink({ kind, q, lead, total }: { kind: "rides" | "applications" | "customers" | "retailers"; q: string; lead?: string | null; total: number }) {
  if (total === 0) return null;
  const query = new URLSearchParams({ ...(q ? { q } : {}), ...(lead ? { lead } : {}) }).toString();
  return (
    <div className="desk-export">
      <a className="btn btn-g btn-sm" href={`/admin/export/${kind}${query ? `?${query}` : ""}`} download>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
        Download {total.toLocaleString("en-IN")} as CSV
      </a>
    </div>
  );
}

// Blocks or unblocks an account (toggleBlock). Blocking asks first, unblocking does not.
function BlockButton({ id, name, blocked, back }: { id: string; name: string; blocked: boolean; back: string }) {
  return (
    <form action={toggleBlock}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      {blocked
        ? <SubmitButton className="btn btn-g btn-sm" pending="Unblocking…">Unblock</SubmitButton>
        : <ConfirmSubmit className="btn btn-l btn-sm block-btn" pending="Blocking…" message={`Block ${name}? They are signed out everywhere and cannot sign in until you unblock them.`}>Block</ConfirmSubmit>}
    </form>
  );
}

function rupees(amount: number | null) {
  return amount === null ? "—" : `₹${amount.toLocaleString("en-IN")}`;
}

const ORDER_NOTES: Record<string, { text: string; bad?: boolean }> = {
  "order-new": { text: "Sale saved." },
  "order-name": { text: "Enter the customer's name.", bad: true },
  "order-phone": { text: "Enter a 10-digit mobile number.", bad: true },
  "order-item": { text: "Choose the accessory that was sold.", bad: true },
  "order-error": { text: "Could not save. Check the details and try again.", bad: true },
};
