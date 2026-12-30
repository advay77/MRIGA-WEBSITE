import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountWhatsApp } from "@/components/account-whatsapp";
import { PasswordForm, ProfileForm, SignOutButton } from "@/components/account-forms";
import { SiteFrame } from "@/components/site-frame";
import { requireSessionLookup } from "@/lib/auth";
import { initials } from "@/lib/initials";
import { prisma } from "@/lib/db";
import { orderStatus } from "@/lib/leads";

export const metadata: Metadata = { title: "MRIGA — My account", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// What a customer sees for each follow-up status the desk sets (lib/leads.ts).
const RIDE_STEPS = [
  { label: "Requested", note: "We have your booking" },
  { label: "In touch", note: "We call you to fix a time" },
  { label: "Ride done", note: "At the Rohini showroom" },
];
const RIDE_REACHED: Record<string, number> = { NEW: 0, CONTACTED: 1, COMPLETED: 2 };

// The sections in the side menu. Each is its own link (?tab=), so it works without script.
type Tab = "overview" | "rides" | "orders" | "enquiries" | "profile" | "password";

const RIDE_STATUS: Record<string, { label: string; tone: string; note: string }> = {
  NEW: { label: "Requested", tone: "new", note: "We will call you to fix a time." },
  CONTACTED: { label: "In touch", tone: "wait", note: "Our team has contacted you." },
  COMPLETED: { label: "Ride done", tone: "ok", note: "Thanks for riding MIRA." },
  CANCELLED: { label: "Cancelled", tone: "off", note: "Book again any time." },
};
const DEALER_STATUS: Record<string, { label: string; tone: string }> = {
  NEW: { label: "Received", tone: "new" },
  CONTACTED: { label: "In discussion", tone: "wait" },
  APPROVED: { label: "Approved", tone: "ok" },
  REJECTED: { label: "Not taken forward", tone: "off" },
};

function when(date: Date) {
  return date.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function day(date: Date) {
  return date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });
}

function Tracker({ status }: { status: string }) {
  const reached = RIDE_REACHED[status];
  if (reached === undefined) return null;
  return (
    <ol className="acct-steps" aria-label="Test ride progress">
      {RIDE_STEPS.map((step, index) => (
        <li key={step.label} className={index <= reached ? "done" : undefined} aria-current={index === reached ? "step" : undefined}>
          <i aria-hidden="true" />
          <b>{step.label}</b>
          <span>{step.note}</span>
        </li>
      ))}
    </ol>
  );
}

const ORDERS_EMPTY = "No orders yet. MRIGA scooters are sold at the Rohini showroom. Your scooter shows here after you buy one.";

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const session = await requireSessionLookup();
  if (!session) redirect("/login?next=/account");
  if (session.user.role === "ADMIN") redirect("/admin");
  const userId = session.user.id;
  const asked = (await searchParams).tab;

  const [user, rides, enquiries, orders] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, phone: true, role: true, createdAt: true, lastLoginAt: true, passwordHash: true, city: true, preferredModel: true, updatesOptIn: true },
    }),
    prisma.testRide.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, model: true, city: true, date: true, status: true, createdAt: true, confirmedAt: true } }),
    prisma.dealerApplication.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, reference: true, model: true, location: true, status: true, createdAt: true } }),
    prisma.order.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, reference: true, model: true, quantity: true, colour: true, battery: true, amount: true, status: true, createdAt: true, deliveredAt: true } }),
  ]);
  if (!user) redirect("/login");
  const retailer = user.role === "RETAILER";
  const first = user.name.split(/\s+/)[0];
  const showEnquiries = retailer || enquiries.length > 0;
  const hasPassword = Boolean(user.passwordHash);

  const menu: { id: Tab; label: string; count?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "rides", label: "Test rides", count: rides.length },
    { id: "orders", label: "Orders", count: orders.length },
    ...(showEnquiries ? [{ id: "enquiries" as const, label: "Dealer enquiries", count: enquiries.length }] : []),
    { id: "profile", label: "Profile" },
    ...(hasPassword ? [{ id: "password" as const, label: "Password" }] : []),
  ];
  const tab: Tab = menu.some((item) => item.id === asked) ? (asked as Tab) : "overview";
  const latest = rides[0];

  const orderList = (
    <ul className="acct-list">
      {orders.map((order) => {
        const status = orderStatus(order.status);
        return (
          <li key={order.id}>
            <div>
              <b>{order.model}{order.quantity > 1 ? ` × ${order.quantity}` : ""}</b>{order.colour ? ` · ${order.colour}` : ""}{order.battery ? ` · ${order.battery}` : ""}
              <small>{order.reference} · booked {when(order.createdAt)}{order.amount !== null ? ` · ₹${order.amount.toLocaleString("en-IN")}` : ""}</small>
              {order.deliveredAt ? <small>Delivered {when(order.deliveredAt)}</small> : null}
            </div>
            <span className={`acct-pill ${status.tone === "ok" ? "ok" : status.tone === "off" ? "off" : "wait"}`}>{status.label}</span>
          </li>
        );
      })}
    </ul>
  );

  const rideList = (
    <ul className="acct-list">
      {rides.map((ride) => {
        const status = RIDE_STATUS[ride.status] ?? RIDE_STATUS.NEW;
        return (
          <li key={ride.id}>
            <div>
              <b>{ride.model}</b> · {ride.city}
              <small>{ride.date ? `Preferred ${ride.date} · ` : ""}booked {when(ride.createdAt)}</small>
              {ride.confirmedAt && ride.status !== "CANCELLED" ? <small className="acct-confirmed">Ride time: {when(ride.confirmedAt)}</small> : <small>{status.note}</small>}
            </div>
            <span className={`acct-pill ${status.tone}`}>{status.label}</span>
          </li>
        );
      })}
    </ul>
  );

  return (
    <SiteFrame>
      <main className="page acct">
        <section className="sec acct-sec">
          <div className="wrap acct-dash">
            <aside className="acct-side">
              <div className="acct-head">
                <span className="acct-avatar lg" aria-hidden="true">{initials(user.name)}</span>
                <div>
                  <b>{user.name}</b>
                  <p>{retailer ? "Retailer" : "Customer"} since {day(user.createdAt)}</p>
                </div>
              </div>
              <nav className="acct-nav" aria-label="My account">
                {menu.map((item) => (
                  <Link key={item.id} href={item.id === "overview" ? "/account" : `/account?tab=${item.id}`} scroll={false} className={tab === item.id ? "on" : undefined} aria-current={tab === item.id ? "page" : undefined}>
                    {item.label}
                    {item.count ? <em>{item.count}</em> : null}
                  </Link>
                ))}
              </nav>
              <div className="acct-side-acts">
                <AccountWhatsApp name={user.name} />
                <SignOutButton />
              </div>
            </aside>

            <div className="acct-main">
              {tab === "overview" ? (
                <>
                  <div className="acct-hello">
                    <div>
                      <h1 className="acct-h1">Hello, {first}.</h1>
                      <p className="acct-note">Your details and bookings in one place.</p>
                    </div>
                    <a href="#book" className="btn btn-p">Book a test ride</a>
                  </div>
                  {latest ? (
                    <article className="card acct-card">
                      <div className="acct-card-h">
                        <div>
                          <p className="acct-k">Your test ride</p>
                          <h2>{latest.model} · {latest.city}</h2>
                          <p className="acct-note">{latest.date ? `Preferred ${latest.date} · ` : ""}booked {when(latest.createdAt)}</p>
                        </div>
                        <span className={`acct-pill ${(RIDE_STATUS[latest.status] ?? RIDE_STATUS.NEW).tone}`}>{(RIDE_STATUS[latest.status] ?? RIDE_STATUS.NEW).label}</span>
                      </div>
                      {latest.confirmedAt && latest.status !== "CANCELLED" ? <p className="acct-confirmed">Ride time fixed: {when(latest.confirmedAt)} at the Rohini showroom.</p> : null}
                      <Tracker status={latest.status} />
                      {rides.length > 1 ? <Link href="/account?tab=rides" scroll={false} className="acct-more">See all {rides.length} test rides</Link> : null}
                    </article>
                  ) : (
                    <article className="card acct-card">
                      <p className="acct-k">Your test ride</p>
                      <p className="acct-empty">No test rides yet. Book one and it will show here with its progress. Rides booked while signed out are not linked to your account.</p>
                    </article>
                  )}
                  <div className="acct-facts">
                    <div className="card"><span className="acct-k">Mobile</span><b>{user.phone || "—"}</b></div>
                    <div className="card"><span className="acct-k">City</span><b>{user.city || "—"}</b></div>
                    <div className="card"><span className="acct-k">Model you like</span><b>{user.preferredModel || "Not decided"}</b></div>
                  </div>
                  <article className="card acct-card">
                    <div className="acct-card-h"><h2>Orders</h2><Link href="/account?tab=profile" scroll={false} className="acct-more">Edit profile</Link></div>
                    {orders.length === 0 ? <p className="acct-empty">{ORDERS_EMPTY}</p> : orderList}
                  </article>
                </>
              ) : null}

              {tab === "rides" ? (
                <article className="card acct-card">
                  <div className="acct-card-h">
                    <h2>Test rides</h2>
                    <a href="#book" className="btn btn-p btn-sm">Book a test ride</a>
                  </div>
                  {rides.length === 0 ? <p className="acct-empty">No test rides yet. Book one and it will appear here with its status. Rides booked while signed out are not linked to your account.</p> : rideList}
                </article>
              ) : null}

              {tab === "orders" ? (
                <article className="card acct-card">
                  <div className="acct-card-h"><h2>Orders</h2></div>
                  {orders.length === 0 ? <p className="acct-empty">{ORDERS_EMPTY} Book a test ride or message us on WhatsApp to buy one.</p> : orderList}
                </article>
              ) : null}

              {tab === "enquiries" ? (
                <article className="card acct-card">
                  <div className="acct-card-h">
                    <h2>Dealer enquiries</h2>
                    <Link href="/dealers#apply" className="btn btn-g btn-sm">New enquiry</Link>
                  </div>
                  {enquiries.length === 0 ? (
                    <p className="acct-empty">No dealer enquiries from this account yet.</p>
                  ) : (
                    <ul className="acct-list">
                      {enquiries.map((item) => {
                        const status = DEALER_STATUS[item.status] ?? DEALER_STATUS.NEW;
                        return (
                          <li key={item.id}>
                            <div>
                              <b>{item.model}</b> · {item.location}
                              <small>{item.reference} · sent {when(item.createdAt)}</small>
                            </div>
                            <span className={`acct-pill ${status.tone}`}>{status.label}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </article>
              ) : null}

              {tab === "profile" ? (
                <>
                  <article className="card acct-card">
                    <div className="acct-card-h"><h2>Your details</h2></div>
                    <dl className="acct-dl">
                      <dt>Email</dt><dd>{user.email || "—"}</dd>
                      <dt>Mobile</dt><dd>{user.phone || "—"}</dd>
                      <dt>Sign-in</dt><dd>{hasPassword ? "Password" : "No password yet. Ask us on WhatsApp for one."}</dd>
                      <dt>Last sign-in</dt><dd>{user.lastLoginAt ? when(user.lastLoginAt) : "—"}</dd>
                    </dl>
                  </article>
                  <article className="card acct-card">
                    <div className="acct-card-h"><h2>Edit profile</h2></div>
                    <ProfileForm profile={{ name: user.name, email: user.email, phone: user.phone, city: user.city, preferredModel: user.preferredModel, updatesOptIn: user.updatesOptIn, hasPassword }} />
                  </article>
                </>
              ) : null}

              {tab === "password" ? (
                <article className="card acct-card acct-narrow">
                  <div className="acct-card-h"><h2>Password</h2></div>
                  <p className="acct-note">Changing it signs you out on every other device.</p>
                  <PasswordForm />
                </article>
              ) : null}
            </div>
          </div>
        </section>
      </main>
    </SiteFrame>
  );
}
