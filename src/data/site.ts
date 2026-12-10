export type Photo = { src: string; alt: string };
export type GalleryPhoto = Photo & { caption: string; wide?: boolean };
export type NavLink = { label: string; href: string };
export type Reel = {
  code: string;
  kind: "reel" | "p";
  title: string;
  brand?: string;
  caption: string;
  meta?: string;
  photo: Photo;
};
export type Stat = { value: number; decimals?: number; suffix?: string; label: string };
export type ProcessStep = {
  step: string;
  title: string;
  timing: string;
  description: string;
};
export type Brand = {
  name: string;
  type: string;
  results: string[];
  url: string;
  photo: Photo;
  slug?: string;
};
export type Package = {
  name: string;
  price: string;
  priceNote: string;
  features: string[];
  highlight?: boolean;
  cta: string;
};

const email = "collab@priyankainberlin.com";
const instagram = "https://www.instagram.com/priyankainberlin";

export const mailto = (subject: string, body?: string) => {
  const params = [`subject=${encodeURIComponent(subject)}`];
  if (body) {
    params.push(`body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`);
  }
  return `mailto:${email}?${params.join("&")}`;
};

export const igUrl = (kind: Reel["kind"], code: string) =>
  `https://www.instagram.com/${kind}/${code}/`;

export const photos = {
  pyramids: {
    src: "/images/photo-01.jpg",
    alt: "Priyanka on a camel in front of the Great Pyramid of Giza",
  },
  boat: { src: "/images/photo-02.jpg", alt: "Priyanka cheering on a boat above turquoise water" },
  petra: { src: "/images/photo-04.jpg", alt: "Priyanka in an orange dress in the Siq at Petra" },
  amman: {
    src: "/images/photo-05.jpg",
    alt: "Priyanka sitting among wildflowers at the Temple of Hercules, Amman",
  },
  wadiRum: {
    src: "/images/photo-06.jpg",
    alt: "Priyanka watching the sunset over the Wadi Rum desert",
  },
  tossakan: { src: "/images/photo-07.jpg", alt: "A spread of Thai dishes at Tossakan Berlin" },
  districtMot: {
    src: "/images/photo-08.jpg",
    alt: "Priyanka at the entrance of District Mot in Berlin",
  },
  upperGrill: {
    src: "/images/photo-09.jpg",
    alt: "Thin-crust pizzas and spritzes at Upper Grill Bar",
  },
} satisfies Record<string, Photo>;

export const site = {
  meta: {
    url: "https://priyankainberlin.com",
    siteName: "Priyanka Pal",
    title: "Priyanka Pal — Travel & Lifestyle Content Creator in Berlin",
    titleTemplate: "%s · Priyanka Pal",
    description:
      "Berlin-based travel, food & lifestyle UGC creator. Reels, stories and UGC for restaurants, hotels and travel brands. 195K+ monthly reach.",
    keywords: [
      "Priyanka Pal",
      "content creator Berlin",
      "UGC creator",
      "travel content creator",
      "food influencer Berlin",
      "lifestyle reels",
      "Instagram reels",
      "hotel content creator",
    ],
    author: "Priyanka Pal",
    jobTitle: "Travel & Lifestyle Content Creator",
    locale: "en_GB",
    ogImage: {
      src: "/og-image.jpg",
      width: 1200,
      height: 630,
      alt: "Priyanka Pal in Petra, Jordan",
    },
    themeColor: "#faf2e6",
  },
  name: { first: "Priyanka", last: "Pal" },
  email,
  instagram,
  instagramHandle: "@priyankainberlin",

  nav: {
    links: [
      { label: "About", href: "#about" },
      { label: "Gallery", href: "#gallery" },
      { label: "Reels", href: "#reels" },
      { label: "Stats", href: "#stats" },
      { label: "Packages", href: "#packages" },
      { label: "Contact", href: "#contact" },
    ] satisfies NavLink[],
    cta: { label: "Work with me", href: "#contact" },
  },

  hero: {
    eyebrow: "Berlin · Travel & Lifestyle UGC",
    headline: "Content creator & storyteller — travelling the non-influencer way.",
    supporting:
      "Real places, honest stories and scroll-stopping reels for restaurants, hotels and travel brands across Europe.",
    primaryCta: { label: "Work with me", href: "#contact" },
    secondaryCta: { label: "Watch reels", href: "#reels" },
    badge: { value: "195K+", label: "monthly reach" },
    badgeSecondary: { value: "77%", label: "Berlin audience" },
    photos: [photos.petra, photos.wadiRum, photos.pyramids],
  },

  marquee: [
    "Berlin",
    "Lake Como",
    "Santorini",
    "Paros",
    "Montenegro",
    "Dubrovnik",
    "Petra",
    "Reels",
    "UGC",
    "Hotels",
    "Food",
  ],

  about: {
    eyebrow: "About me",
    title: "Hi, I'm Priyanka 👋",
    paragraphs: [
      "I'm a Berlin-based content creator who travels the non-influencer way — skipping the three blue domes for the spots nobody's posting yet.",
      "A couple of years ago I started over: a new city, a new career, and a camera roll that kept filling up. Since then I've explored 8 countries in a single year, fallen hard for Montenegro's mountains and Lake Como's mornings, and eaten my way through Berlin's best tables.",
      "I make honest, relatable content — reels, stories and UGC — that feels like a recommendation from a friend, not an ad. Let's create something memorable together.",
    ],
    quote: "Stop loaning someone else's vacation.",
    facts: [
      "📍 Berlin",
      "✈️ 8 countries in a year",
      "🎥 Reels · UGC · Stories",
      "🍜 Food · Travel · Lifestyle",
    ],
    photo: photos.amman,
    photoSecondary: photos.boat,
  },

  reels: {
    eyebrow: "Work",
    title: "Reels & recent work",
    description:
      "A few recent collaborations and favourites — open any card to watch on Instagram.",
    items: [
      {
        code: "DNqd3moI7ve",
        kind: "reel",
        title: "Tossakan Berlin",
        brand: "Thai restaurant",
        meta: "Reel · 574 saves",
        caption:
          "A Thai feast that got saved 574 times — bold curries, sharing plates, and a warm date-night pick.",
        photo: photos.tossakan,
      },
      {
        code: "DNdsZqSsUb6",
        kind: "reel",
        title: "District Mot",
        brand: "Street food event",
        meta: "Reel · 11.3K reach",
        caption:
          "Vietnamese street food night in Berlin with @berlineatinerary — lantern light and table energy.",
        photo: photos.districtMot,
      },
      {
        code: "DN3Z9A12FiE",
        kind: "p",
        title: "Upper Grill Bar",
        brand: "Pizza & drinks",
        meta: "Post · 7.7K reach",
        caption:
          "Thin-crust pizza and golden-hour summer spritzes — an easy Berlin weekend table worth saving.",
        photo: photos.upperGrill,
      },
      {
        code: "Dfe8ZiSsPFS",
        kind: "reel",
        title: "Diwali fit check",
        brand: "Lifestyle",
        meta: "Reel · Lifestyle",
        caption:
          "A festive transition reel — dressing up for Diwali and bringing colour and personal style to the feed.",
        photo: photos.petra,
      },
    ] satisfies Reel[],
    more: { label: "See more on Instagram", href: instagram },
  },

  gallery: {
    eyebrow: "Gallery",
    title: "Through my lens",
    description: "A few favourite frames from the road and the table.",
    items: [
      { ...photos.petra, caption: "Petra, Jordan", wide: false },
      { ...photos.wadiRum, caption: "Wadi Rum, Jordan", wide: true },
      { ...photos.pyramids, caption: "Giza, Egypt", wide: false },
      { ...photos.amman, caption: "Amman, Jordan", wide: false },
      { ...photos.boat, caption: "Out on the water", wide: true },
      { ...photos.tossakan, caption: "Tossakan, Berlin", wide: false },
      { ...photos.districtMot, caption: "District Mot, Berlin", wide: false },
      { ...photos.upperGrill, caption: "Upper Grill Bar, Berlin", wide: true },
    ] satisfies GalleryPhoto[],
    prevLabel: "Previous photo",
    nextLabel: "Next photo",
    closeLabel: "Close photo",
  },

  stats: {
    eyebrow: "Monthly stats",
    title: "Small account, big reach.",
    description:
      "My content travels far beyond my follower count — most of it reaches people who are actively planning where to eat, stay and go next.",
    items: [
      { value: 195, suffix: "K+", label: "Monthly reach" },
      { value: 6.2, decimals: 1, suffix: "K", label: "Monthly interactions" },
      { value: 77, suffix: "%", label: "German audience (Berlin)" },
      { value: 490, label: "Followers" },
    ] satisfies Stat[],
    note: "Monthly averages · updated 2025",
  },

  process: {
    eyebrow: "Process",
    title: "How we work",
    titleAccent: "together",
    description:
      "A simple, collaborative workflow designed for restaurants, boutique hotels and travel brands — zero agency bloat, honest storytelling.",
    highlights: ["48–72h delivery", "Berlin & EU travel", "Optional raw UGC"],
    cta: { label: "Start a brief", href: "#contact" },
    steps: [
      {
        step: "01",
        title: "Brief & creative direction",
        timing: "Day 1",
        description:
          "We align on your goals, audience, key talking points, and visual vibe — I put together a focused shot list and hook ideas before shoot day.",
      },
      {
        step: "02",
        title: "On-site or product shoot",
        timing: "Shoot day",
        description:
          "Whether visiting your Berlin restaurant, checking into your hotel, or shooting a shipped product, I capture natural light, motion, and authentic atmosphere.",
      },
      {
        step: "03",
        title: "Edit, grade & review",
        timing: "48–72 hours",
        description:
          "You receive colour-graded cuts, pacing tailored for retention, and draft captions with one round of light revisions included.",
      },
      {
        step: "04",
        title: "Publish & usage delivery",
        timing: "Go live",
        description:
          "Scheduled to publish at peak engagement — with clean exports and optional paid-ad usage rights or raw clips for your own channels.",
      },
    ] satisfies ProcessStep[],
  },

  brands: {
    eyebrow: "Collaborations",
    title: "Brands I've worked with",
    description: "Summer 2025 in Berlin — more to follow soon…",
    items: [
      {
        name: "Tossakan Berlin",
        type: "Thai restaurant · Reel",
        results: ["9K reach", "574 saves"],
        url: igUrl("reel", "DNqd3moI7ve"),
        photo: photos.tossakan,
        slug: "tossakan-berlin",
      },
      {
        name: "District Mot",
        type: "Vietnamese street food · Event reel",
        results: ["11.3K reach"],
        url: igUrl("reel", "DNdsZqSsUb6"),
        photo: photos.districtMot,
        slug: "district-mot",
      },
      {
        name: "Upper Grill Bar",
        type: "Thin-crust pizza · Post",
        results: ["7.7K reach"],
        url: igUrl("p", "DN3Z9A12FiE"),
        photo: photos.upperGrill,
        slug: "upper-grill-bar",
      },
    ] satisfies Brand[],
  },

  packages: {
    eyebrow: "Pricing",
    title: "Packages",
    description: "Flexible — every package can be tailored to your brand.",
    items: [
      {
        name: "Instagram Story",
        price: "€30 – €50",
        priceNote: "starting from",
        features: ["Video / photo shooting & editing", "Copywriting"],
        cta: "Book now",
      },
      {
        name: "Instagram Reel",
        price: "€60 – €80",
        priceNote: "starting from",
        features: ["Creative concept", "Video shooting & editing", "Copywriting"],
        cta: "Book now",
      },
      {
        name: "All-Inclusive",
        price: "€100 – €150",
        priceNote: "starting from",
        features: ["Creative concept", "2 video edits + 2 stories", "Copywriting"],
        highlight: true,
        cta: "Book now",
      },
      {
        name: "Custom / Hotels & UGC",
        price: "Let's talk",
        priceNote: "tailored",
        features: [
          "Hotel & stay features",
          "UGC-only content (no posting)",
          "Travel & destination campaigns",
          "Bundles",
        ],
        cta: "Get in touch",
      },
    ] satisfies Package[],
    highlightLabel: "Most popular",
  },

  contact: {
    eyebrow: "Contact",
    title: "Let's create something memorable.",
    description:
      "Restaurants, hotels, travel and lifestyle brands — tell me what you have in mind.",
    emailSubject: "Collaboration enquiry",
    emailBody: [
      "Hi Priyanka,",
      "",
      "I came across your portfolio and would love to discuss a collaboration!",
      "",
      "Here are a few details:",
      "- Brand / Property:",
      "- Location / Product:",
      "- Deliverables / Idea:",
      "- Ideal dates & timeline:",
      "- Budget range:",
      "",
      "Looking forward to hearing from you!",
    ].join("\n"),
    copyLabel: "Copy email",
    copiedLabel: "Copied!",
    instagramLabel: "DM on Instagram",
    // TODO: add a contact form (Formspree / Web3Forms) once a backend is chosen.
    formEndpoint: null as string | null,
  },

  footer: {
    copyright: "© 2026 Priyanka Pal · Berlin",
    backToTop: "Back to top",
  },
};
