export type ThemeId = "burgundy" | "amalfi" | "sea" | "olive" | "gallery" | "como";

export type ThemeDefinition = {
  id: ThemeId;
  label: string;
  swatches: [string, string, string];
  themeColor: string;
};

export const DEFAULT_THEME: ThemeId = "burgundy";

export const THEME_CACHE_KEY = "priyanka-site-theme-v1";

export const THEMES: ThemeDefinition[] = [
  {
    id: "burgundy",
    label: "Burgundy & Champagne",
    swatches: ["#f0ddc3", "#290a17", "#ce593b"],
    themeColor: "#f0ddc3",
  },
  {
    id: "amalfi",
    label: "Amalfi Sunshine",
    swatches: ["#fff8dc", "#154c79", "#f07126"],
    themeColor: "#fff8dc",
  },
  {
    id: "sea",
    label: "Mediterranean Sea",
    swatches: ["#e6f4f3", "#0b4f56", "#0e9aa7"],
    themeColor: "#e6f4f3",
  },
  {
    id: "olive",
    label: "Botanical Olive & Honey",
    swatches: ["#edf2ea", "#1b3b2b", "#c88a1e"],
    themeColor: "#edf2ea",
  },
  {
    id: "gallery",
    label: "Crisp Gallery White",
    swatches: ["#ffffff", "#241e1c", "#c13554"],
    themeColor: "#ffffff",
  },
  {
    id: "como",
    label: "Como Morning (Soft)",
    swatches: ["#f6f2eb", "#465955", "#c98165"],
    themeColor: "#f6f2eb",
  },
];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && THEMES.some((t) => t.id === value);
}

export function getThemeDefinition(id: ThemeId): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
