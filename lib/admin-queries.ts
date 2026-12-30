import type { Prisma } from "@prisma/client";

// Search filters shared by the admin lists and their CSV exports, so an export always
// contains exactly the rows the desk is looking at. Emails are stored lower-case and
// phones as digits, so the query is normalised to match.

export function userSearch(role: "MEMBER" | "RETAILER", q: string): Prisma.UserWhereInput {
  if (!q) return { role };
  const digits = q.replace(/\D/g, "");
  return {
    role,
    OR: [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q.toLowerCase() } },
      ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
    ],
  };
}

export function rideSearch(q: string, lead: string | null): Prisma.TestRideWhereInput {
  const status = lead ? { status: lead } : {};
  if (!q) return status;
  const digits = q.replace(/\D/g, "");
  return { ...status, OR: [{ name: { contains: q, mode: "insensitive" } }, { city: { contains: q, mode: "insensitive" } }, ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : [])] };
}

export function applicationSearch(q: string, lead: string | null): Prisma.DealerApplicationWhereInput {
  const status = lead ? { status: lead } : {};
  if (!q) return status;
  const digits = q.replace(/\D/g, "");
  return {
    ...status,
    OR: [
      { reference: { contains: q.toUpperCase() } },
      { name: { contains: q, mode: "insensitive" } },
      { location: { contains: q, mode: "insensitive" } },
      { model: { contains: q, mode: "insensitive" } },
      ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
    ],
  };
}

export function queryOf(value: string | null | undefined) {
  return typeof value === "string" ? value.trim().slice(0, 80) : "";
}

// A stored mobile ("9876543210") as a dialable link target ("+919876543210").
export function telHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `+91${digits}` : `+${digits}`;
}

export function orderSearch(q: string, status: string | null, kind: string | null = null): Prisma.OrderWhereInput {
  const base = { ...(status ? { status } : {}), ...(kind ? { kind } : {}) };
  if (!q) return base;
  const digits = q.replace(/\D/g, "");
  return {
    ...base,
    OR: [
      { reference: { contains: q.toUpperCase() } },
      { name: { contains: q, mode: "insensitive" } },
      { model: { contains: q.toUpperCase() } },
      ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
    ],
  };
}
