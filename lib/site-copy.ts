import { parseAccessorySlot } from "@/lib/accessories";

export const CONTENT_FIELDS = [
  { key: "phone", label: "Phone", fallback: "+91 73030 42004" },
  { key: "phoneHref", label: "Phone link (digits)", fallback: "+917303042004" },
  { key: "whatsapp", label: "WhatsApp number", fallback: "917303042004" },
  { key: "email", label: "Contact email", fallback: "" },
  { key: "onlinePhone", label: "MRIGA Online (Instagram) number", fallback: "+91 85888 88793" },
  { key: "servicePhone", label: "After-sales service number", fallback: "+91 85888 88647" },
  { key: "address", label: "Showroom address", fallback: "E-1/93, Sector-7, Rohini, New Delhi 110085, near M2K Rohini." },
  { key: "instagram", label: "Instagram URL", fallback: "https://www.instagram.com/ridemriga/" },
  { key: "heroLead", label: "Home introduction", fallback: "MIRA by MRIGA. Smart mobility. Sustainable future. See it in Barbie Blush, Honey Peach and Caramel Mocha at the Rohini showroom." },
  { key: "aboutLead", label: "About introduction", fallback: "MRIGA is an electric-scooter company from Rohini, New Delhi. MIRA is the first model." },
  { key: "aboutFounded", label: "Year MRIGA started (About page; leave empty to hide)", fallback: "" },
  { key: "aboutMission", label: "Our mission (About page)", fallback: "Make electric scooters that Indian families can afford, ride every day and get serviced close to home." },
  { key: "aboutVision", label: "Our vision (About page)", fallback: "Cleaner air in every Indian city, with an electric scooter in every home that needs one." },
  { key: "lithiumPrice", label: "MIRA lithium price", fallback: "₹75,000" },
  { key: "lithiumDetail", label: "MIRA lithium detail", fallback: "Up to 85 km on a single charge with the LiFePO4 battery. 3-year warranty on the motor, controller, battery and charger." },
  { key: "leadPrice", label: "MIRA lead-acid price", fallback: "₹62,000" },
  { key: "leadDetail", label: "MIRA lead-acid detail", fallback: "65–70 km on a single charge with the SLA battery. 1-year warranty on the motor, controller, battery and charger." },
  { key: "founder1", label: "Founder 1", fallback: "Pankaj Jain" },
  { key: "founder2", label: "Founder 2", fallback: "Ashish Jain" },
  { key: "founder3", label: "Founder 3", fallback: "Jiten Jain" },
  { key: "founder2Role", label: "Founder 2: one line on their role (leave empty to hide)", fallback: "" },
  { key: "founder3Role", label: "Founder 3: one line on their role (leave empty to hide)", fallback: "" },
] as const;

export type ContentKey = (typeof CONTENT_FIELDS)[number]["key"];
export type SiteContent = Record<ContentKey, string>;

export function contentDefaults(): SiteContent {
  return Object.fromEntries(CONTENT_FIELDS.map((field) => [field.key, field.fallback])) as SiteContent;
}

export const CONTENT_GROUPS = [
  { id: "showroom", title: "Showroom", note: "Phone, WhatsApp, the MRIGA Online and after-sales numbers, address, and Instagram. These appear in the footer, on Contact, and on the WhatsApp buttons.", keys: ["phone", "phoneHref", "whatsapp", "onlinePhone", "servicePhone", "email", "address", "instagram"] },
  { id: "pages", title: "Home and About", note: "The introduction on the home page, and the About page: introduction, year started, mission and vision.", keys: ["heroLead", "aboutLead", "aboutFounded", "aboutMission", "aboutVision"] },
  { id: "mira", title: "MIRA", note: "Prices and warranty lines on the home page, Explore, and the MIRA page.", keys: ["lithiumPrice", "lithiumDetail", "leadPrice", "leadDetail"] },
  { id: "founders", title: "Founders", note: "Names on About and Contact, and a line on each founder's role for the About page. Photos are changed in the Photos section.", keys: ["founder1", "founder2", "founder3", "founder2Role", "founder3Role"] },
] as const;

export const MEDIA_SLOTS = [
  { id: "logo", label: "Logo", group: "brand", fallback: "logo.png" },
  { id: "founder-pankaj", label: "Pankaj Jain", group: "founders", fallback: "founders/pankaj.jpg" },
  { id: "founder-ashish", label: "Ashish Jain", group: "founders", fallback: "founders/ashish.jpg" },
  { id: "founder-jiten", label: "Jiten Jain", group: "founders", fallback: "founders/jiten.jpg" },
  { id: "mira-pink", label: "Barbie Blush · 1", group: "mira", fallback: "mira/pink.png" },
  { id: "mira-pink-2", label: "Barbie Blush · 2", group: "mira", fallback: "mira/pink-2.png" },
  { id: "mira-pink-3", label: "Barbie Blush · 3", group: "mira", fallback: "mira/pink-3.png" },
  { id: "mira-orange", label: "Honey Peach", group: "mira", fallback: "mira/orange.png" },
  { id: "mira-beige", label: "Caramel Mocha · 1", group: "mira", fallback: "mira/beige.png" },
  { id: "mira-beige-2", label: "Caramel Mocha · 2", group: "mira", fallback: "mira/beige-2.png" },
  // MIRA lifestyle photos (riders with the scooter): Explore gallery and the Home MIRA card.
  { id: "mira-view-1", label: "1 · Barbie Blush · front", group: "mira-views", fallback: "mira/views/01.webp" },
  { id: "mira-view-2", label: "2 · Barbie Blush · side", group: "mira-views", fallback: "mira/views/02.webp" },
  { id: "mira-view-3", label: "3 · Barbie Blush · wheel close-up", group: "mira-views", fallback: "mira/views/03.webp" },
  { id: "mira-view-4", label: "4 · Honey Peach · front", group: "mira-views", fallback: "mira/views/04.webp" },
  { id: "mira-view-5", label: "5 · Honey Peach · side", group: "mira-views", fallback: "mira/views/05.webp" },
  { id: "mira-view-6", label: "6 · Decal close-up", group: "mira-views", fallback: "mira/views/06.webp" },
  { id: "mira-view-7", label: "7 · Decal close-up (yellow)", group: "mira-views", fallback: "mira/views/07.webp" },
  { id: "mira-view-8", label: "8 · Barbie Blush · rider", group: "mira-views", fallback: "mira/views/08.webp" },
  { id: "mira-view-9", label: "9 · Honey Peach · rider", group: "mira-views", fallback: "mira/views/09.webp" },
  { id: "mira-life-1", label: "1 · Lineup at the door", group: "mira-life", fallback: "mira/life/01.webp" },
  { id: "mira-life-2", label: "2 · Available in 3 colours", group: "mira-life", fallback: "mira/life/02.webp" },
  { id: "mira-life-3", label: "3 · Barbie Blush · Mira moment", group: "mira-life", fallback: "mira/life/03.webp" },
  { id: "mira-life-4", label: "4 · Honey Peach · by the door", group: "mira-life", fallback: "mira/life/04.webp" },
  { id: "mira-life-5", label: "5 · Caramel Mocha · two riders", group: "mira-life", fallback: "mira/life/05.webp" },
  { id: "mira-life-6", label: "6 · Honey Peach · in the city", group: "mira-life", fallback: "mira/life/06.webp" },
  { id: "mira-life-7", label: "7 · Caramel Mocha · side view", group: "mira-life", fallback: "mira/life/07.webp" },
  { id: "mira-life-8", label: "8 · Barbie Blush · seated", group: "mira-life", fallback: "mira/life/08.webp" },
  { id: "mira-life-9", label: "9 · Caramel Mocha · helmet on", group: "mira-life", fallback: "mira/life/09.webp" },
  { id: "mira-life-10", label: "10 · Barbie Blush and Caramel Mocha", group: "mira-life", fallback: "mira/life/10.webp" },
  // RIVA and VIRA galleries: photo 1 is the cover (Home, Explore, PDF catalogue). A slot whose
  // fallback is the logo stays hidden on the site until a photo is uploaded into it.
  { id: "riva", label: "Sage Green · 1 · cover", group: "riva", fallback: "riva/grey-front.jpg" },
  { id: "riva-2", label: "Sage Green · 2", group: "riva", fallback: "riva/grey-side.jpg" },
  { id: "riva-3", label: "Sage Green · 3", group: "riva", fallback: "riva/grey-2.jpg" },
  { id: "riva-4", label: "Titanium Silver · 1", group: "riva", fallback: "riva/silver-rear.jpg" },
  { id: "riva-5", label: "Titanium Silver · 2", group: "riva", fallback: "riva/ride.jpg" },
  { id: "riva-6", label: "Titanium Silver · 3", group: "riva", fallback: "riva/panel.jpg" },
  { id: "riva-7", label: "Titanium Silver · 4", group: "riva", fallback: "logo.png" },
  { id: "riva-10", label: "Desert Sand · 1", group: "riva", fallback: "riva/cream-rear.jpg" },
  { id: "riva-11", label: "Desert Sand · 2", group: "riva", fallback: "riva/cream-side.jpg" },
  { id: "riva-12", label: "Desert Sand · 3", group: "riva", fallback: "riva/cream-wheel.jpg" },
  { id: "riva-13", label: "Desert Sand · 4", group: "riva", fallback: "riva/cream-wheel-2.jpg" },
  { id: "riva-14", label: "Desert Sand · 5", group: "riva", fallback: "riva/cream.jpg" },
  { id: "riva-15", label: "Desert Sand · 6", group: "riva", fallback: "riva/cream-front.jpg" },
  { id: "vira", label: "Glacier Blue · 1", group: "vira", fallback: "vira/blue.jpg" },
  { id: "vira-2", label: "Glacier Blue · 2", group: "vira", fallback: "vira/blue-2.jpg" },
  { id: "vira-3", label: "Racing White · 1", group: "vira", fallback: "vira/white.jpg" },
  { id: "vira-4", label: "Racing White · 2", group: "vira", fallback: "vira/white-2.jpg" },
  { id: "vira-5", label: "Lunar Silver", group: "vira", fallback: "vira/grey.jpg" },
  // Rohini showroom photos on the Dealers page, taken from the showroom videos.
  { id: "dealer-showroom-1", label: "From the street", group: "dealers", fallback: "dealers/showroom-1.webp" },
  { id: "dealer-showroom-2", label: "The entrance", group: "dealers", fallback: "dealers/showroom-2.webp" },
  { id: "dealer-showroom-3", label: "The floor", group: "dealers", fallback: "dealers/showroom-3.webp" },
  { id: "dealer-showroom-4", label: "MIRA corner", group: "dealers", fallback: "dealers/showroom-4.webp" },
  { id: "dealer-showroom-5", label: "Logo wall", group: "dealers", fallback: "dealers/showroom-5.webp" },
] as const;

// Groups shown in the admin Photos section. Model galleries (mira, riva, vira) live in Models.
export const PHOTO_GROUPS = [
  { id: "brand", title: "Brand", note: "The mark in the navigation and footer." },
  { id: "founders", title: "Founders", note: "Passport-style portraits on the About page. Upload a tall photo (about 2:3) to replace one." },
  { id: "mira-views", title: "MIRA every angle", note: "Scooter views on the MIRA page, between the photos and the specifications, in this order. Upload a tall photo (about 4:5)." },
  { id: "dealers", title: "Dealers page showroom", note: "Photos of the Rohini showroom on the Dealers page, in this order. Upload a tall photo (about 9:16)." },
  { id: "mira-life", title: "MIRA moments", note: "Rider photos in the MIRA gallery on Explore, in this order. The first four also rotate on the Home MIRA card. Upload a tall photo (about 3:4)." },
] as const;

export type MediaSlot = { id: string; label: string; group: string; fallback: string };

// A fixed slot above, or an accessory photo slot (admin: Accessories), which is made per item.
export function mediaSlot(id: string): MediaSlot | null {
  const fixed = MEDIA_SLOTS.find((slot) => slot.id === id);
  if (fixed) return fixed;
  const accessory = parseAccessorySlot(id);
  return accessory ? { id, label: `Accessory photo ${accessory.n}`, group: "accessory", fallback: "logo.png" } : null;
}
