
export const MIRA_COLOURS = [
  // Each colour: its colour shots first, then the studio views (front, side, details) of that colour.
  { id: "pink", name: "Barbie Blush", swatch: "#E7A0B8", wash: "#F8E8EF", shots: ["/media/mira-pink", "/media/mira-view-1", "/media/mira-view-2", "/media/mira-pink-2", "/media/mira-pink-3", "/media/mira-view-3"] },
  { id: "orange", name: "Honey Peach", swatch: "#E36A2C", wash: "#FBE4D4", shots: ["/media/mira-orange", "/media/mira-view-4", "/media/mira-view-5", "/media/mira-view-6"] },
  { id: "beige", name: "Caramel Mocha", swatch: "#C4A484", wash: "#F6EBDD", shots: ["/media/mira-beige", "/media/mira-beige-2", "/media/mira-view-7"] },
] as const;

export const MIRA_COLOUR_LINE = "Barbie Blush, Honey Peach and Caramel Mocha";

export type MiraColourId = (typeof MIRA_COLOURS)[number]["id"];

// Rider photos (admin: Photos → MIRA moments). Explore shows all; Home rotates the first four.
export const MIRA_MOMENTS = [
  { src: "/media/mira-life-1", alt: "Three MIRA scooters in Barbie Blush, Caramel Mocha and Honey Peach outside a green door" },
  { src: "/media/mira-life-2", alt: "MIRA by MRIGA in its three colours, parked together" },
  { src: "/media/mira-life-3", alt: "A rider on a Barbie Blush MIRA outside a pink door" },
  { src: "/media/mira-life-4", alt: "A rider leaning on a Honey Peach MIRA" },
  { src: "/media/mira-life-5", alt: "Two riders with a Caramel Mocha MIRA" },
  { src: "/media/mira-life-6", alt: "A rider on a Honey Peach MIRA on a city street" },
  { src: "/media/mira-life-7", alt: "A rider in a helmet beside a Caramel Mocha MIRA" },
  { src: "/media/mira-life-8", alt: "A rider on a Barbie Blush MIRA" },
  { src: "/media/mira-life-9", alt: "A rider in a helmet on a Caramel Mocha MIRA" },
  { src: "/media/mira-life-10", alt: "Two riders with Barbie Blush and Caramel Mocha MIRA scooters" },
] as const;
