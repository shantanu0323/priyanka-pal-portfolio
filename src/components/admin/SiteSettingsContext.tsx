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
import { fetchSiteSettings, type PackagesSettings, type StatsSettings } from "src/lib/cms";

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
  loaded: boolean;
  refreshSettings: () => Promise<void>;
};

const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  stats: DEFAULT_STATS,
  statsCustomized: false,
  packages: DEFAULT_PACKAGES,
  packagesCustomized: false,
  loaded: false,
  refreshSettings: async () => {},
});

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
  const [loaded, setLoaded] = useState(false);

  const refreshSettings = useCallback(async () => {
    const data = await fetchSiteSettings("main");
    setRawSettings(data);
    setLoaded(true);
  }, []);

  useEffect(() => {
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

  const value = useMemo<SiteSettingsContextValue>(
    () => ({
      stats: parsedStats ?? DEFAULT_STATS,
      statsCustomized: parsedStats !== null,
      packages: parsedPackages ?? DEFAULT_PACKAGES,
      packagesCustomized: parsedPackages !== null,
      loaded,
      refreshSettings,
    }),
    [parsedStats, parsedPackages, loaded, refreshSettings]
  );

  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
