export const VIRA_COLOURS = [
  { id: "blue", name: "Glacier Blue", swatch: "#C5D4DE", wash: "#EEF3F6", shots: ["/media/vira", "/media/vira-2"] },
  { id: "white", name: "Racing White", swatch: "#F4F5F6", wash: "#F7F7F8", shots: ["/media/vira-3", "/media/vira-4"] },
  { id: "grey", name: "Lunar Silver", swatch: "#9AA0A6", wash: "#E8E9EB", shots: ["/media/vira-5"] },
] as const;

export const VIRA_COLOUR_LINE = "Glacier Blue, Racing White and Lunar Silver";

export type ViraColourId = (typeof VIRA_COLOURS)[number]["id"];
