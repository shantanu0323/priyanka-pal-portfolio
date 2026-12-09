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
import { asset } from "src/lib/asset";
import {
  fetchSiteImages,
  seedGallery,
  type GalleryItem,
  type SiteImageOverride,
} from "src/lib/cms";
import { useAdmin } from "./AdminContext";

export type SiteImageSlotMeta = {
  slot: string;
  section: "Hero" | "About" | "Brands";
  label: string;
  defaultSrc: string;
  defaultAlt: string;
  aspectRatio: string;
};

export const SITE_IMAGE_SLOTS: SiteImageSlotMeta[] = [
  {
    slot: "hero.main",
    section: "Hero",
    label: "Hero · Front Photo",
    defaultSrc: site.hero.photos[0].src,
    defaultAlt: site.hero.photos[0].alt,
    aspectRatio: "4 / 5",
  },
  {
    slot: "hero.back-left",
    section: "Hero",
    label: "Hero · Back Left Photo",
    defaultSrc: site.hero.photos[1].src,
    defaultAlt: site.hero.photos[1].alt,
    aspectRatio: "3 / 4",
  },
  {
    slot: "hero.back-right",
    section: "Hero",
    label: "Hero · Back Right Photo",
    defaultSrc: site.hero.photos[2].src,
    defaultAlt: site.hero.photos[2].alt,
    aspectRatio: "3 / 4",
  },
  {
    slot: "about.portrait",
    section: "About",
    label: "About · Main Portrait",
    defaultSrc: site.about.photo.src,
    defaultAlt: site.about.photo.alt,
    aspectRatio: "3 / 4",
  },
  {
    slot: "about.polaroid",
    section: "About",
    label: "About · Polaroid Photo",
    defaultSrc: site.about.photoSecondary.src,
    defaultAlt: site.about.photoSecondary.alt,
    aspectRatio: "1 / 1",
  },
  ...site.brands.items.map((brand) => ({
    slot: `brand.${brand.slug ?? brand.name.toLowerCase().replace(/\s+/g, "-")}`,
    section: "Brands" as const,
    label: `Brands · ${brand.name}`,
    defaultSrc: brand.photo.src,
    defaultAlt: brand.photo.alt,
    aspectRatio: "4 / 5",
  })),
];

export type ResolvedSlotImage = {
  src: string;
  alt: string;
  focalX: number;
  focalY: number;
  scale: number;
  isCustom: boolean;
  hasCustomFile: boolean;
};

export type ResolvedGalleryItem = {
  id: string;
  src: string;
  thumbSrc: string;
  alt: string;
  caption: string;
  wide: boolean;
  focalX: number;
  focalY: number;
  scale: number;
  visible: boolean;
  isSeeded: boolean;
  hasCustomFile: boolean;
  hasFallback: boolean;
};

const DEFAULT_GALLERY_ITEMS: ResolvedGalleryItem[] = site.gallery.items.map((item, idx) => ({
  id: `default-${idx}`,
  src: asset(item.src),
  thumbSrc: asset(item.src),
  alt: item.alt,
  caption: item.caption,
  wide: Boolean(item.wide),
  focalX: 50,
  focalY: 50,
  scale: 1,
  visible: true,
  isSeeded: false,
  hasCustomFile: false,
  hasFallback: true,
}));

type SiteImagesContextValue = {
  slots: Record<string, SiteImageOverride>;
  gallery: ResolvedGalleryItem[];
  gallerySeeded: boolean;
  loaded: boolean;
  resolveSlot: (slot: string, defaultSrc: string, defaultAlt: string) => ResolvedSlotImage;
  refreshImages: () => Promise<void>;
  ensureGallerySeeded: () => Promise<GalleryItem[]>;
};

const SiteImagesContext = createContext<SiteImagesContextValue>({
  slots: {},
  gallery: DEFAULT_GALLERY_ITEMS,
  gallerySeeded: false,
  loaded: false,
  resolveSlot: (_slot, defaultSrc, defaultAlt) => ({
    src: asset(defaultSrc),
    alt: defaultAlt,
    focalX: 50,
    focalY: 50,
    scale: 1,
    isCustom: false,
    hasCustomFile: false,
  }),
  refreshImages: async () => {},
  ensureGallerySeeded: async () => [],
});

export function SiteImagesProvider({ children }: { children: ReactNode }) {
  const { isAdmin, mode } = useAdmin();
  const includeHidden = isAdmin && mode === "edit";

  const [slots, setSlots] = useState<Record<string, SiteImageOverride>>({});
  const [rawGallery, setRawGallery] = useState<GalleryItem[] | null>(null);
  const [loaded, setLoaded] = useState(false);

  const refreshImages = useCallback(async () => {
    const data = await fetchSiteImages("main", includeHidden);
    setSlots(data.slots);
    setRawGallery(data.gallery);
    setLoaded(true);
  }, [includeHidden]);

  useEffect(() => {
    let active = true;
    fetchSiteImages("main", includeHidden).then((data) => {
      if (!active) return;
      setSlots(data.slots);
      setRawGallery(data.gallery);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [includeHidden]);

  const ensureGallerySeeded = useCallback(async (): Promise<GalleryItem[]> => {
    if (rawGallery && rawGallery.length > 0) {
      return rawGallery;
    }
    const seeded = await seedGallery(
      site.gallery.items.map((item, idx) => ({
        id: `default-${idx}`,
        fallbackSrc: item.src,
        alt: item.alt,
        caption: item.caption,
        wide: Boolean(item.wide),
      })),
      "main"
    );
    setRawGallery(seeded);
    return seeded;
  }, [rawGallery]);

  const resolveSlot = useCallback(
    (slot: string, defaultSrc: string, defaultAlt: string): ResolvedSlotImage => {
      const override = slots[slot];
      if (!override) {
        return {
          src: asset(defaultSrc),
          alt: defaultAlt,
          focalX: 50,
          focalY: 50,
          scale: 1,
          isCustom: false,
          hasCustomFile: false,
        };
      }
      return {
        src: override.mediaUrl ? override.mediaUrl : asset(defaultSrc),
        alt: override.alt || defaultAlt,
        focalX: override.focalX ?? 50,
        focalY: override.focalY ?? 50,
        scale: override.scale ?? 1,
        isCustom: true,
        hasCustomFile: Boolean(override.mediaUrl),
      };
    },
    [slots]
  );

  const gallery = useMemo<ResolvedGalleryItem[]>(() => {
    if (!rawGallery) return DEFAULT_GALLERY_ITEMS;
    return rawGallery.map((item) => {
      const fullSrc = item.mediaUrl
        ? item.mediaUrl
        : item.fallbackSrc
          ? asset(item.fallbackSrc)
          : "";
      return {
        id: item.id,
        src: fullSrc,
        thumbSrc: item.thumbUrl || fullSrc,
        alt: item.alt,
        caption: item.caption,
        wide: item.wide,
        focalX: item.focalX ?? 50,
        focalY: item.focalY ?? 50,
        scale: item.scale ?? 1,
        visible: item.visible,
        isSeeded: true,
        hasCustomFile: Boolean(item.mediaUrl),
        hasFallback: Boolean(item.fallbackSrc),
      };
    });
  }, [rawGallery]);

  const value = useMemo<SiteImagesContextValue>(
    () => ({
      slots,
      gallery,
      gallerySeeded: rawGallery !== null,
      loaded,
      resolveSlot,
      refreshImages,
      ensureGallerySeeded,
    }),
    [slots, gallery, rawGallery, loaded, resolveSlot, refreshImages, ensureGallerySeeded]
  );

  return <SiteImagesContext.Provider value={value}>{children}</SiteImagesContext.Provider>;
}

export function useSiteImages() {
  return useContext(SiteImagesContext);
}
