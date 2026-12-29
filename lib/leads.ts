// Follow-up states for the two kinds of lead. Stored as plain strings in the database;
// this file is the only list of allowed values.

export const RIDE_STATUSES = [
  { id: "NEW", label: "New", tone: "new" },
  { id: "CONTACTED", label: "Contacted", tone: "wait" },
  { id: "COMPLETED", label: "Ride done", tone: "ok" },
  { id: "CANCELLED", label: "Cancelled", tone: "off" },
] as const;

export const DEALER_STATUSES = [
  { id: "NEW", label: "New", tone: "new" },
  { id: "CONTACTED", label: "Contacted", tone: "wait" },
  { id: "APPROVED", label: "Approved", tone: "ok" },
  { id: "REJECTED", label: "Rejected", tone: "off" },
] as const;

export const ORDER_STATUSES = [
  { id: "BOOKED", label: "Booked", tone: "new" },
  { id: "DELIVERED", label: "Delivered", tone: "ok" },
  { id: "CANCELLED", label: "Cancelled", tone: "off" },
] as const;

export function isOrderStatus(id: unknown): id is string {
  return typeof id === "string" && ORDER_STATUSES.some((status) => status.id === id);
}

export function orderStatus(id: string) {
  return ORDER_STATUSES.find((status) => status.id === id) ?? ORDER_STATUSES[0];
}

export const ORDER_MODELS = ["MIRA", "RIVA", "VIRA"] as const;
export const ORDER_BATTERIES = ["Lithium", "Lead-acid"] as const;

// India time for the desk's ride-time box (datetime-local has no time zone).
const IST_MS = 5.5 * 60 * 60 * 1000;
export function toIstInput(date: Date | null) {
  return date ? new Date(date.getTime() + IST_MS).toISOString().slice(0, 16) : "";
}
export function fromIstInput(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+05:30`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export type LeadKind = "ride" | "dealer";
type Status = { readonly id: string; readonly label: string; readonly tone: string };

export function statusesFor(kind: LeadKind): readonly Status[] {
  return kind === "ride" ? RIDE_STATUSES : DEALER_STATUSES;
}

export function statusInfo(kind: LeadKind, id: string): Status {
  return statusesFor(kind).find((status) => status.id === id) ?? statusesFor(kind)[0];
}

export function isStatus(kind: LeadKind, id: unknown): id is string {
  return typeof id === "string" && statusesFor(kind).some((status) => status.id === id);
}

export const NOTE_MAX = 500;
