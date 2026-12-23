import type { ModelId } from "@/lib/specs";

// The photos beside the specifications on each model page, and where each spec group sits on
// the scooter. Spots are x, y as % of the photo itself (not the frame), so they stay on the
// part at any screen size. A group with no spot on a view simply shows no dot there.
// Groups are matched by title; a title the desk adds later shows without a dot.

export type StorySpot = { x: number; y: number };
export type StoryView = { name: string; swatch: string; src: string; alt: string; ratio: number; spots: Record<string, StorySpot> };

const TALL = 682 / 1024; // RIVA and VIRA studio photos
const MIRA = 1200 / 1500; // MIRA studio views

export const STORY_VIEWS: Record<ModelId, StoryView[]> = {
  mira: [
    {
      name: "Barbie Blush", swatch: "#E7A0B8", src: "/media/mira-view-2", alt: "MIRA in Barbie Blush from the side", ratio: MIRA,
      spots: { Performance: { x: 21, y: 81 }, "Battery & charging": { x: 50, y: 74 }, "Ride & safety": { x: 88, y: 81 }, "Rider convenience": { x: 62, y: 41 } },
    },
    {
      name: "Honey Peach", swatch: "#E36A2C", src: "/media/mira-view-5", alt: "MIRA in Honey Peach from the side", ratio: MIRA,
      spots: { Performance: { x: 18, y: 82 }, "Battery & charging": { x: 55, y: 75 }, "Ride & safety": { x: 87, y: 82 }, "Rider convenience": { x: 54, y: 47 } },
    },
  ],
  riva: [
    {
      name: "Sage Green · front", swatch: "#9AA09A", src: "/media/riva", alt: "RIVA in Sage Green from the front", ratio: TALL,
      spots: { "Battery & charging": { x: 50, y: 55 }, "Ride & safety": { x: 50, y: 85 }, "Connectivity & control": { x: 72, y: 44 }, "Rider convenience": { x: 50, y: 39 } },
    },
    {
      name: "Titanium Silver · rear", swatch: "#C8CCD2", src: "/media/riva-4", alt: "RIVA in Titanium Silver from the back", ratio: TALL,
      spots: { Performance: { x: 50, y: 88 }, "Battery & charging": { x: 50, y: 37 }, "Ride & safety": { x: 64, y: 45 }, "Connectivity & control": { x: 79, y: 21 }, "Rider convenience": { x: 50, y: 25 } },
    },
  ],
  vira: [
    {
      name: "Racing White", swatch: "#F4F5F6", src: "/media/vira-3", alt: "VIRA in Racing White", ratio: TALL,
      spots: { Performance: { x: 17, y: 70 }, "Battery & charging": { x: 42, y: 60 }, "Ride & safety": { x: 75, y: 81 }, "Connectivity & control": { x: 58, y: 30 }, "Rider convenience": { x: 28, y: 43 } },
    },
    {
      name: "Glacier Blue", swatch: "#C5D4DE", src: "/media/vira", alt: "VIRA in Glacier Blue", ratio: TALL,
      spots: { "Battery & charging": { x: 30, y: 58 }, "Ride & safety": { x: 62, y: 80 }, "Connectivity & control": { x: 55, y: 40 }, "Rider convenience": { x: 36, y: 31 } },
    },
    {
      name: "Lunar Silver", swatch: "#9AA0A6", src: "/media/vira-5", alt: "VIRA in Lunar Silver", ratio: TALL,
      spots: { Performance: { x: 14, y: 62 }, "Battery & charging": { x: 55, y: 60 }, "Ride & safety": { x: 88, y: 80 }, "Connectivity & control": { x: 68, y: 30 }, "Rider convenience": { x: 40, y: 45 } },
    },
  ],
};

// The part each group points at, shown under its title and in the photo caption.
export const STORY_PARTS: Record<ModelId, Record<string, string>> = {
  mira: {
    Performance: "Rear hub motor",
    "Battery & charging": "Battery under the floor",
    "Ride & safety": "Disc brakes and tubeless tyres",
    "Rider convenience": "Handlebar controls",
  },
  riva: {
    Performance: "Rear hub motor",
    "Battery & charging": "Battery under the seat",
    "Ride & safety": "Disc brakes and LED lights",
    "Connectivity & control": "Keyless controls on the handlebar",
    "Rider convenience": "Reverse and parking modes",
  },
  vira: {
    Performance: "Rear hub motor",
    "Battery & charging": "Battery under the floor",
    "Ride & safety": "Disc brakes and LED lights",
    "Connectivity & control": "Keyless controls and app",
    "Rider convenience": "Reverse and parking modes",
  },
};
