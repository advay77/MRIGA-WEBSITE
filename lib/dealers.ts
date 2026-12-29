// What the Dealers page shows. Every photo and video appears once on the page: where a
// section would need to repeat one, it holds an empty frame (null) until a new video or
// photo is added here. Videos live in public/dealers (or public/), photos are media slots
// served by /media/<slot>, so the admin can replace them.

export type DealerVideo = { src: string; poster: string; label: string };
export type DealerPhoto = { slot: string; label: string };
export type RangeItem = ({ kind: "video" } & DealerVideo) | ({ kind: "photo" } & DealerPhoto) | null;

const video = (src: string, poster: string, label: string): DealerVideo => ({ src, poster, label });

export const DEALER_VIDEOS = {
  storeWalk: video("/dealers/store-walk.mp4", "/dealers/store-walk.webp", "Walk through the MRIGA flagship store in Rohini"),
  showroomTour: video("/dealers/showroom-tour.mp4", "/dealers/showroom-tour.webp", "The Rohini showroom from the street and inside"),
  miraDetails: video("/dealers/mira-details.mp4", "/dealers/mira-details.webp", "MIRA details and accessories up close"),
  ourStory: video("/dealers/our-story.mp4", "/dealers/our-story.webp", "How MRIGA started, told at an exhibition"),
  dealerFilm: video("/dealers.mp4", "/dealers/dealer-film.webp", "The MRIGA dealer film"),
  miraFilm: video("/mira.mp4", "/dealers/mira-film.webp", "MIRA on the road"),
};

// Hero reels, left to right.
export const HERO_REELS: DealerVideo[] = [DEALER_VIDEOS.miraFilm, DEALER_VIDEOS.storeWalk, DEALER_VIDEOS.dealerFilm];

export const SHOWROOM_PHOTOS: DealerPhoto[] = [
  { slot: "dealer-showroom-1", label: "From the street" },
  { slot: "dealer-showroom-2", label: "The entrance" },
  { slot: "dealer-showroom-3", label: "The floor" },
  { slot: "dealer-showroom-4", label: "MIRA corner" },
];

const photo = (slot: string, label: string): RangeItem => ({ kind: "photo", slot, label });

export const RANGE: Record<"MIRA" | "RIVA" | "VIRA", RangeItem[]> = {
  MIRA: [
    { kind: "video", ...DEALER_VIDEOS.miraDetails },
    photo("mira-view-2", "MIRA in Barbie Blush from the side"),
    photo("mira-life-3", "A rider with MIRA in Barbie Blush"),
    photo("mira-life-4", "MIRA in Honey Peach by the door"),
    photo("mira-view-5", "MIRA in Honey Peach from the side"),
  ],
  RIVA: [
    photo("riva", "RIVA in Sage Green"),
    photo("riva-2", "RIVA in Sage Green from the side"),
    photo("riva-15", "RIVA in Desert Sand from the front"),
    photo("riva-5", "A rider on RIVA in Titanium Silver"),
    photo("riva-4", "RIVA in Titanium Silver from the back"),
    null,
  ],
  VIRA: [
    photo("vira", "VIRA in Glacier Blue"),
    photo("vira-3", "VIRA in Racing White"),
    photo("vira-5", "VIRA in Lunar Silver"),
    photo("vira-2", "VIRA in Glacier Blue from the side"),
    photo("vira-4", "VIRA in Racing White from the side"),
    null,
  ],
};

// Videos not shown anywhere else on the page. Empty frames wait for new ones.
export const MORE_VIDEOS: (DealerVideo | null)[] = [null, null, null, null];

// Owner and rider feedback videos, with the question each one answers.
export const OWNER_VIDEOS: { video: DealerVideo | null; question: string }[] = [
  { video: null, question: "How did you find today's exhibition?" },
  { video: null, question: "Why did you pick MRIGA?" },
  { video: null, question: "How has the first month been?" },
  { video: null, question: "Would you tell a friend?" },
];

export const WALL_PHOTOS: DealerPhoto[] = [
  { slot: "dealer-showroom-5", label: "The MRIGA logo wall in the showroom" },
  { slot: "mira-life-1", label: "MIRA lineup at the door" },
  { slot: "riva-6", label: "RIVA side panel" },
  { slot: "mira-life-5", label: "Two riders on MIRA in Caramel Mocha" },
  { slot: "mira-view-8", label: "A rider on MIRA in Barbie Blush" },
  { slot: "riva-11", label: "RIVA in Desert Sand from the side" },
  { slot: "mira-life-6", label: "MIRA in Honey Peach in the city" },
  { slot: "mira-life-2", label: "MIRA in all three colours" },
  { slot: "riva-13", label: "RIVA wheel close-up" },
  { slot: "mira-view-9", label: "A rider on MIRA in Honey Peach" },
  { slot: "mira-life-7", label: "MIRA in Caramel Mocha from the side" },
  { slot: "mira-life-8", label: "A rider seated on MIRA in Barbie Blush" },
];

export const APPLY_PHOTOS: DealerPhoto[] = [
  { slot: "mira-life-9", label: "A rider on MIRA in Caramel Mocha, helmet on" },
  { slot: "mira-life-10", label: "MIRA in Barbie Blush and Caramel Mocha" },
];

export const JOURNEY = [
  { title: "You send an enquiry", body: "Four details on this page, or a message on WhatsApp.", who: "You" },
  { title: "We call you back", body: "We learn about your area, your showroom and the model you want.", who: "MRIGA team" },
  { title: "You visit Rohini", body: "Ride all three models and see how we sell and serve.", who: "You and the team" },
  { title: "You are approved", body: "Your application turns Approved and your retailer login opens.", who: "MRIGA team" },
  { title: "Your launch kit arrives", body: "Photos, videos and a PDF catalogue for each model.", who: "MRIGA team" },
  { title: "Riders are covered", body: "Warranty and one after-sales number for every customer.", who: "MRIGA after-sales" },
] as const;

// The tracker's four steps; a status lights up every step up to its own.
export const TRACK_STEPS = [
  { title: "Application sent", body: "We have your details and your reference." },
  { title: "Our team called you", body: "We talked through your area and your showroom." },
  { title: "Approved", body: "Welcome to MRIGA. Your retailer login is ready." },
  { title: "Stock and launch kit", body: "Scooters, photos, videos and catalogues for your floor." },
] as const;

export const TRACK_REACHED: Record<string, number> = { NEW: 0, CONTACTED: 1, APPROVED: 2, REJECTED: -1 };

// "How MRIGA started", told in order next to the founder's video.
export const STORY_STEPS = [
  { title: "The trip", text: "On a trip from Hong Kong into China, the roads were full of electric scooters." },
  { title: "The problem", text: "India faces big pollution problems, and not everyone can afford an EV." },
  { title: "The idea", text: "Launch EV scooters in India." },
  { title: "MRIGA", text: "That is how MRIGA started, in New Delhi." },
];
