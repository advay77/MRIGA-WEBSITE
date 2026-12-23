import type { ModelId } from "@/lib/specs";

// The photo beside each specification group on a model page.
// MIRA has full side views, so its groups light up a spot on the scooter (x, y as % of a 4:5
// photo). RIVA and VIRA have close-ups instead, so each group shows its own photo.
// Groups are matched by title; a title the desk adds later falls back to the first photo.

export type StorySpot = { x: string; y: string };
export type StoryStep = { part: string; src?: string; spot?: StorySpot };
export type StoryView = { name: string; swatch: string; src: string; alt: string };

export const STORY_VIEWS: Partial<Record<ModelId, StoryView[]>> = {
  mira: [
    { name: "Barbie Blush", swatch: "#E7A0B8", src: "/media/mira-view-2", alt: "MIRA in Barbie Blush from the side" },
    { name: "Honey Peach", swatch: "#E36A2C", src: "/media/mira-view-5", alt: "MIRA in Honey Peach from the side" },
  ],
};

// Spots differ a little between the two MIRA side photos; index = STORY_VIEWS order.
export const MIRA_SPOTS: Record<string, StorySpot[]> = {
  Performance: [{ x: "21%", y: "81%" }, { x: "18%", y: "82%" }],
  "Battery & charging": [{ x: "50%", y: "74%" }, { x: "55%", y: "75%" }],
  "Ride & safety": [{ x: "88%", y: "81%" }, { x: "87%", y: "82%" }],
  "Rider convenience": [{ x: "62%", y: "41%" }, { x: "54%", y: "47%" }],
};

export const STORY_STEPS: Record<ModelId, Record<string, StoryStep>> = {
  mira: {
    Performance: { part: "Rear hub motor" },
    "Battery & charging": { part: "Battery under the floor" },
    "Ride & safety": { part: "Disc brakes and tubeless tyres" },
    "Rider convenience": { part: "Handlebar controls" },
  },
  riva: {
    Performance: { part: "Rear hub motor", src: "/media/riva-3" },
    "Battery & charging": { part: "Battery under the seat", src: "/media/riva-2" },
    "Ride & safety": { part: "Front disc brake", src: "/media/riva-14" },
    "Connectivity & control": { part: "LED tail light and keyless entry", src: "/media/riva-4" },
    "Rider convenience": { part: "On the road", src: "/media/riva-5" },
  },
  vira: {
    Performance: { part: "Glacier Blue", src: "/media/vira" },
    "Battery & charging": { part: "Lunar Silver", src: "/media/vira-5" },
    "Ride & safety": { part: "Racing White", src: "/media/vira-3" },
    "Connectivity & control": { part: "Details", src: "/media/vira-4" },
    "Rider convenience": { part: "Glacier Blue", src: "/media/vira-2" },
  },
};
