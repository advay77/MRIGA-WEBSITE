import { z } from "zod";
import type { ModelId } from "@/lib/specs";

// Accessories shown on each model page, edited in the admin (Models → Accessories).
// Stored as JSON in SiteSetting under "accessories:<model>". Each item keeps its row number
// (1–8), which is also its photo slot, so a photo stays with its row when others are cleared.

export const ACCESSORY_ROWS = 8;

export const ACCESSORY_ICONS = {
  helmet: { label: "Helmet", path: "M4 14a8 8 0 0 1 16 0v2H4zM4 16h16M9 16v3h6v-3" },
  seat: { label: "Seat or seat cover", path: "M4 14c0-3 3-5 8-5s8 2 8 5v2H4zM6 16v3M18 16v3" },
  cover: { label: "Body cover", path: "M3 17l3-8h12l3 8zM8 9l1-3h6l1 3" },
  phone: { label: "Phone holder", path: "M8 3h8v18H8zM11 18h2" },
  mat: { label: "Foot mat", path: "M4 8h16v8H4zM7 11h10M7 13h10" },
  cushion: { label: "Backrest or cushion", path: "M7 4h10v9H7zM9 13v5M15 13v5M6 18h12" },
  charger: { label: "Charger or battery", path: "M7 7h10v12H7zM10 4h4v3M12 10l-2 3h4l-2 3" },
  lock: { label: "Lock or security", path: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3M12 15v2" },
  bag: { label: "Bag or storage", path: "M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2" },
  guard: { label: "Guard or protection", path: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" },
} as const;
export type AccessoryIcon = keyof typeof ACCESSORY_ICONS;
export const ACCESSORY_ICON_IDS = Object.keys(ACCESSORY_ICONS) as AccessoryIcon[];

const text = (max: number) => z.string().trim().max(max);
export const accessorySchema = z.object({
  n: z.number().int().min(1).max(ACCESSORY_ROWS),
  name: text(40).min(1),
  note: text(120),
  price: text(30),
  icon: z.enum(ACCESSORY_ICON_IDS as [AccessoryIcon, ...AccessoryIcon[]]),
});
export const accessoryListSchema = z.array(accessorySchema).max(ACCESSORY_ROWS);
export type Accessory = z.infer<typeof accessorySchema>;
// What a page gets: the item plus its photo address when one was uploaded.
export type AccessoryItem = Accessory & { photo: string | null };

export const accessoryKey = (id: ModelId) => `accessories:${id}`;
export const accessorySlotId = (id: ModelId, n: number) => `acc-${id}-${n}`;

// Shown until the desk saves its own list. Prices stay empty ("Ask for price") on purpose.
export const DEFAULT_ACCESSORIES: Accessory[] = [
  { n: 1, name: "Helmet", note: "ISI-marked, in colours that suit your scooter.", price: "", icon: "helmet" },
  { n: 2, name: "Seat cover", note: "Water-resistant cover that keeps the seat cool and clean.", price: "", icon: "seat" },
  { n: 3, name: "Body cover", note: "Keeps dust and rain off when parked outside.", price: "", icon: "cover" },
  { n: 4, name: "Phone holder", note: "Fits the handlebar, for maps on the go.", price: "", icon: "phone" },
  { n: 5, name: "Foot mat", note: "Rubber mat for the floorboard, easy to wash.", price: "", icon: "mat" },
  { n: 6, name: "Backrest cushion", note: "Extra comfort for the pillion rider.", price: "", icon: "cushion" },
];
