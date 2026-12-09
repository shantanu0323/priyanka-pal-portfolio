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

type SiteSettingsContextValue = {
  stats: StatsSettings;
  statsCustomized: boolean;
  packages: PackagesSettings;
  packagesCustomized: boolean;
  theme: ThemeId;
  savingTheme: boolean;
  saveTheme: (next: ThemeId) => Promise<void>;
  loaded: boolean;
  refreshSettings: () => Promise<void>;
};

const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  stats: DEFAULT_STATS,
  statsCustomized: false,
  packages: DEFAULT_PACKAGES,
  packagesCustomized: false,
  theme: DEFAULT_THEME,
  savingTheme: false,
  saveTheme: async () => {},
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

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [rawSettings, setRawSettings] = useState<Record<string, unknown>>({});
  const [themeOverride, setThemeOverride] = useState<ThemeId | null>(null);
  const [savingTheme, setSavingTheme] = useState(false);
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
  const serverTheme: ThemeId = isThemeId(rawSettings.theme) ? rawSettings.theme : DEFAULT_THEME;
  const theme: ThemeId = themeOverride ?? serverTheme;

  useEffect(() => {
    if (!loaded && !themeOverride) return;
    applyDocumentTheme(theme);
    writeCachedTheme(theme);
  }, [theme, loaded, themeOverride]);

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

  const value = useMemo<SiteSettingsContextValue>(
    () => ({
      stats: parsedStats ?? DEFAULT_STATS,
      statsCustomized: parsedStats !== null,
      packages: parsedPackages ?? DEFAULT_PACKAGES,
      packagesCustomized: parsedPackages !== null,
      theme,
      savingTheme,
      saveTheme,
      loaded,
      refreshSettings,
    }),
    [parsedStats, parsedPackages, theme, savingTheme, saveTheme, loaded, refreshSettings]
  );

  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
