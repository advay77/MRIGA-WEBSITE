import type { ModelId } from "@/lib/specs";

// Accessories on the model pages. They live in the Accessory table and are run from the admin
// Accessories section: each one can show on any of MIRA, RIVA and VIRA and has up to 8 photos.

export const ACCESSORY_CATEGORIES = [
  { id: "bags", label: "Bags" },
  { id: "keychains", label: "Keychains and charms" },
  { id: "cases", label: "Vanity cases" },
  { id: "hair", label: "Bows" },
  { id: "riding", label: "Riding gear" },
] as const;
export type AccessoryCategory = (typeof ACCESSORY_CATEGORIES)[number]["id"];
export function isAccessoryCategory(value: unknown): value is AccessoryCategory {
  return typeof value === "string" && ACCESSORY_CATEGORIES.some((category) => category.id === value);
}
export function categoryLabel(id: string) {
  return ACCESSORY_CATEGORIES.find((category) => category.id === id)?.label ?? "Accessories";
}

export const ACCESSORY_LIMITS = { name: 40, note: 140, price: 30, photos: 8 } as const;

// What a model page gets: only accessories that are not hidden and have at least one photo.
export type AccessoryItem = { id: string; name: string; category: string; note: string; price: string; photos: string[]; models: ModelId[]; inStock: boolean };
export type AccessoriesByModel = Record<ModelId, AccessoryItem[]>;

// Upload slots for accessory photos, used by the shared photo upload (sign → commit → /media).
export const accessoryPhotoSlot = (id: string, n: number) => `acc-item-${id}-${n}`;
const SLOT = /^acc-item-([a-z0-9-]{1,40})-([1-8])$/;
export function parseAccessorySlot(slot: string) {
  const match = SLOT.exec(slot);
  return match ? { id: match[1], n: Number(match[2]) } : null;
}
// The photo address stored for an upload; ?v changes on every upload so browsers refetch.
export const uploadedPhoto = (slot: string) => `/media/${slot}?v=${Date.now()}`;
export const photoSlotOf = (photo: string) => (photo.startsWith("/media/") ? photo.slice(7).split("?")[0] : null);
export function nextPhotoSlot(id: string, photos: string[]) {
  if (photos.length >= ACCESSORY_LIMITS.photos) return null;
  const taken = new Set(photos.map(photoSlotOf));
  for (let n = 1; n <= ACCESSORY_LIMITS.photos; n += 1) {
    const slot = accessoryPhotoSlot(id, n);
    if (!taken.has(slot)) return slot;
  }
  return null;
}

// WhatsApp enquiries ("Ask on WhatsApp" on a card) are stored as page views of kind "ask".
export const ENQUIRY_KIND = "ask";
export const enquiryPath = (id: string) => `accessory:${id}`;
export const isAccessoryId = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9-]{1,40}$/.test(value);

// The rupee amount in a price the desk typed ("₹249" → 249), or null when there is no number.
export function priceRupees(price: string) {
  const digits = price.replace(/[^\d]/g, "");
  return digits ? Number(digits) : null;
}
