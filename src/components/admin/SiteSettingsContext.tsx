import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { site } from "src/data/site";
import {
  fetchSiteSettings,
  saveSiteSetting,
  type PackagesSettings,
  type ReelsSettings,
  type StatsSettings,
} from "src/lib/cms";
import {
  DEFAULT_THEME,
  getThemeDefinition,
  isThemeId,
  THEME_CACHE_KEY,
  type ThemeId,
} from "src/lib/themes";

const DEFAULT_STATS: StatsSettings = {
  items: site.stats.items.map((s) => ({ ...s })),
  note: site.stats.note,
};

const DEFAULT_PACKAGES: PackagesSettings = {
  description: site.packages.description,
  highlightLabel: site.packages.highlightLabel,
  items: site.packages.items.map((p) => ({ ...p, features: [...p.features] })),
};

const DEFAULT_REELS: ReelsSettings = {
  items: site.reels.items.map((r) => ({
    id: r.code,
    url: `https://www.instagram.com/${r.kind}/${r.code}/`,
    kind: r.kind,
    title: r.title,
    brand: r.brand,
    meta: r.meta,
    caption: r.caption,
    defaultPhotoSrc: r.photo.src,
    defaultPhotoAlt: r.photo.alt,
  })),
};

export const DEFAULT_GALLERY_SPEED = 30;
export const GALLERY_SPEED_MIN = 0;
export const GALLERY_SPEED_MAX = 60;

function clampGallerySpeed(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULT_GALLERY_SPEED;
  return Math.round(Math.min(GALLERY_SPEED_MAX, Math.max(GALLERY_SPEED_MIN, n)));
}

function parseGallerySpeed(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return clampGallerySpeed(raw);
  }
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as { marqueeSpeed?: unknown };
  if (obj.marqueeSpeed === undefined) return null;
  return clampGallerySpeed(obj.marqueeSpeed);
}

type SiteSettingsContextValue = {
  stats: StatsSettings;
  statsCustomized: boolean;
  packages: PackagesSettings;
  packagesCustomized: boolean;
  reels: ReelsSettings;
  reelsCustomized: boolean;
  theme: ThemeId;
  savingTheme: boolean;
  saveTheme: (next: ThemeId) => Promise<void>;
  gallerySpeed: number;
  savingGallerySpeed: boolean;
  saveGallerySpeed: (pxPerSec: number) => Promise<void>;
  marqueeItems: string[] | null;
  saveMarqueeItems: (items: string[]) => Promise<void>;
  copy: Record<string, string>;
  getCopy: (key: string, fallback: string) => string;
  saveCopy: (key: string, value: string) => Promise<void>;
  loaded: boolean;
  refreshSettings: () => Promise<void>;
};

const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  stats: DEFAULT_STATS,
  statsCustomized: false,
  packages: DEFAULT_PACKAGES,
  packagesCustomized: false,
  reels: DEFAULT_REELS,
  reelsCustomized: false,
  theme: DEFAULT_THEME,
  savingTheme: false,
  saveTheme: async () => {},
  gallerySpeed: DEFAULT_GALLERY_SPEED,
  savingGallerySpeed: false,
  saveGallerySpeed: async () => {},
  marqueeItems: null,
  saveMarqueeItems: async () => {},
  copy: {},
  getCopy: (_key, fallback) => fallback,
  saveCopy: async () => {},
  loaded: false,
  refreshSettings: async () => {},
});

function applyDocumentTheme(theme: ThemeId) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.content = getThemeDefinition(theme).themeColor;
  }
}

function readCachedTheme(): ThemeId | null {
  try {
    const saved = window.localStorage.getItem(THEME_CACHE_KEY);
    return isThemeId(saved) ? saved : null;
  } catch {
    return null;
  }
}

function writeCachedTheme(theme: ThemeId) {
  try {
    window.localStorage.setItem(THEME_CACHE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

function parseStats(raw: unknown): StatsSettings | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<StatsSettings>;
  if (!Array.isArray(obj.items) || obj.items.length === 0) return null;
  const items = obj.items
    .filter((item): item is StatsSettings["items"][number] =>
      Boolean(item && typeof item === "object")
    )
    .map((item) => ({
      value: Number.isFinite(Number(item.value)) ? Number(item.value) : 0,
      decimals: typeof item.decimals === "number" && item.decimals >= 0 ? item.decimals : undefined,
      suffix: typeof item.suffix === "string" ? item.suffix : undefined,
      label: typeof item.label === "string" ? item.label : "",
    }));
  if (items.length === 0) return null;
  return {
    items,
    note: typeof obj.note === "string" ? obj.note : DEFAULT_STATS.note,
  };
}

function parsePackages(raw: unknown): PackagesSettings | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<PackagesSettings>;
  if (!Array.isArray(obj.items) || obj.items.length === 0) return null;
  const items = obj.items
    .filter((item): item is PackagesSettings["items"][number] =>
      Boolean(item && typeof item === "object")
    )
    .map((item) => ({
      name: typeof item.name === "string" ? item.name : "",
      price: typeof item.price === "string" ? item.price : "",
      priceNote: typeof item.priceNote === "string" ? item.priceNote : "",
      features: Array.isArray(item.features)
        ? item.features.map((f) => String(f)).filter(Boolean)
        : [],
      highlight: Boolean(item.highlight),
      cta: typeof item.cta === "string" && item.cta.trim() ? item.cta : "Book now",
    }));
  if (items.length === 0) return null;
  return {
    description:
      typeof obj.description === "string" ? obj.description : DEFAULT_PACKAGES.description,
    highlightLabel:
      typeof obj.highlightLabel === "string" && obj.highlightLabel.trim()
        ? obj.highlightLabel
        : DEFAULT_PACKAGES.highlightLabel,
    items,
  };
}

function parseReels(raw: unknown): ReelsSettings | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<ReelsSettings>;
  if (!Array.isArray(obj.items) || obj.items.length === 0) return null;
  const items = obj.items
    .filter((item): item is ReelsSettings["items"][number] =>
      Boolean(item && typeof item === "object")
    )
    .map((item, idx) => {
      const url = typeof item.url === "string" ? item.url.trim() : "";
      const kind: "reel" | "p" = item.kind === "p" || /\/p\//i.test(url) ? "p" : "reel";
      return {
        id: typeof item.id === "string" && item.id.trim() ? item.id.trim() : `reel-${idx + 1}`,
        url: url || site.instagram,
        kind,
        title: typeof item.title === "string" ? item.title : "",
        brand: typeof item.brand === "string" ? item.brand : undefined,
        meta: typeof item.meta === "string" ? item.meta : undefined,
        caption: typeof item.caption === "string" ? item.caption : "",
        defaultPhotoSrc:
          typeof item.defaultPhotoSrc === "string" ? item.defaultPhotoSrc : undefined,
        defaultPhotoAlt:
          typeof item.defaultPhotoAlt === "string" ? item.defaultPhotoAlt : undefined,
      };
    })
    .filter((r) => r.title || r.url);
  if (items.length === 0) return null;
  return { items };
}

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [rawSettings, setRawSettings] = useState<Record<string, unknown>>({});
  const [themeOverride, setThemeOverride] = useState<ThemeId | null>(null);
  const [savingTheme, setSavingTheme] = useState(false);
  const [gallerySpeedOverride, setGallerySpeedOverride] = useState<number | null>(null);
  const [savingGallerySpeed, setSavingGallerySpeed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const refreshSettings = useCallback(async () => {
    const data = await fetchSiteSettings("main");
    setRawSettings(data);
    setLoaded(true);
  }, []);

  useEffect(() => {
    const cached = readCachedTheme();
    if (cached) {
      applyDocumentTheme(cached);
    }

    let active = true;
    fetchSiteSettings("main").then((data) => {
      if (!active) return;
      setRawSettings(data);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const parsedStats = useMemo(() => parseStats(rawSettings.stats), [rawSettings.stats]);
  const parsedPackages = useMemo(() => parsePackages(rawSettings.packages), [rawSettings.packages]);
  const parsedReels = useMemo(() => parseReels(rawSettings.reels), [rawSettings.reels]);
  const marqueeItems = useMemo<string[] | null>(() => {
    const raw = rawSettings.marquee;
    if (!raw || typeof raw !== "object") return null;
    const arr = (raw as { items?: unknown }).items;
    if (!Array.isArray(arr)) return null;
    const cleaned = arr.map((v) => String(v).trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : null;
  }, [rawSettings.marquee]);
  const copy = useMemo<Record<string, string>>(() => {
    const raw = rawSettings.copy;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v === "string") out[k] = v;
    }
    return out;
  }, [rawSettings.copy]);
  const serverTheme: ThemeId = isThemeId(rawSettings.theme) ? rawSettings.theme : DEFAULT_THEME;
  const theme: ThemeId = themeOverride ?? serverTheme;
  const serverGallerySpeed = useMemo(
    () => parseGallerySpeed(rawSettings.gallery) ?? DEFAULT_GALLERY_SPEED,
    [rawSettings.gallery]
  );
  const gallerySpeed = gallerySpeedOverride ?? serverGallerySpeed;

  useEffect(() => {
    if (!loaded && !themeOverride) return;
    applyDocumentTheme(theme);
    writeCachedTheme(theme);
  }, [theme, loaded, themeOverride]);

  const getCopy = useCallback(
    (key: string, fallback: string) => {
      const val = copy[key];
      return val !== undefined ? val : fallback;
    },
    [copy]
  );

  const saveCopy = useCallback(
    async (key: string, value: string) => {
      const nextCopy = { ...copy, [key]: value };
      setRawSettings((prev) => ({ ...prev, copy: nextCopy }));
      try {
        await saveSiteSetting("copy", nextCopy, "main");
      } catch (err) {
        // Revert optimistic update on error
        setRawSettings((prev) => ({ ...prev, copy }));
        throw err;
      }
    },
    [copy]
  );

  const saveTheme = useCallback(async (next: ThemeId) => {
    setThemeOverride(next);
    applyDocumentTheme(next);
    setSavingTheme(true);
    try {
      await saveSiteSetting("theme", next, "main");
      setRawSettings((prev) => ({ ...prev, theme: next }));
      writeCachedTheme(next);
    } finally {
      setThemeOverride(null);
      setSavingTheme(false);
    }
  }, []);

  const saveGallerySpeed = useCallback(async (pxPerSec: number) => {
    const clamped = clampGallerySpeed(pxPerSec);
    setGallerySpeedOverride(clamped);
    setSavingGallerySpeed(true);
    try {
      await saveSiteSetting("gallery", { marqueeSpeed: clamped }, "main");
      setRawSettings((prev) => ({ ...prev, gallery: { marqueeSpeed: clamped } }));
    } finally {
      setGallerySpeedOverride(null);
      setSavingGallerySpeed(false);
    }
  }, []);

  const saveMarqueeItems = useCallback(async (items: string[]) => {
    const cleaned = items.map((s) => s.trim()).filter(Boolean);
    setRawSettings((prev) => ({ ...prev, marquee: { items: cleaned } }));
    await saveSiteSetting("marquee", { items: cleaned }, "main");
  }, []);

  const value = useMemo<SiteSettingsContextValue>(
    () => ({
      stats: parsedStats ?? DEFAULT_STATS,
      statsCustomized: parsedStats !== null,
      packages: parsedPackages ?? DEFAULT_PACKAGES,
      packagesCustomized: parsedPackages !== null,
      reels: parsedReels ?? DEFAULT_REELS,
      reelsCustomized: parsedReels !== null,
      theme,
      savingTheme,
      saveTheme,
      gallerySpeed,
      savingGallerySpeed,
      saveGallerySpeed,
      marqueeItems,
      saveMarqueeItems,
      copy,
      getCopy,
      saveCopy,
      loaded,
      refreshSettings,
    }),
    [
      parsedStats,
      parsedPackages,
      parsedReels,
      theme,
      savingTheme,
      saveTheme,
      gallerySpeed,
      savingGallerySpeed,
      saveGallerySpeed,
      marqueeItems,
      saveMarqueeItems,
      copy,
      getCopy,
      saveCopy,
      loaded,
      refreshSettings,
    ]
  );

  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
