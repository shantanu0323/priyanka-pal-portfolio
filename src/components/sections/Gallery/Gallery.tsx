import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Gauge,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAdmin } from "src/components/admin/AdminContext";
import ImageEditorModal, {
  type ImageEditorSaveValues,
} from "src/components/admin/ImageEditorModal";
import { useSiteImages, type ResolvedGalleryItem } from "src/components/admin/SiteImagesContext";
import {
  GALLERY_SPEED_MAX,
  GALLERY_SPEED_MIN,
  useSiteSettings,
} from "src/components/admin/SiteSettingsContext";
import Reveal from "src/components/ui/Reveal/Reveal";
import SectionHeading from "src/components/ui/SectionHeading/SectionHeading";
import {
  PhotoLoaderVeil,
  useImageLoaded,
  useRevealGroup,
  type RevealGroup,
} from "src/components/ui/PhotoLoader/PhotoLoader";
import { site } from "src/data/site";
import {
  deleteGalleryItem,
  isImageFile,
  reorderGalleryItems,
  replaceGalleryItem,
  rotateImageFromUrl,
  updateGalleryItem,
  uploadGalleryItem,
} from "src/lib/cms";
import { cx } from "src/lib/cx";
import { ease } from "src/lib/motion";
import styles from "./Gallery.module.less";

const { gallery } = site;

const DRAG_THRESHOLD_PX = 6;
const SPEED_PRESETS = [
  { label: "Off", value: 0 },
  { label: "Slow", value: 16 },
  { label: "Medium", value: 30 },
  { label: "Fast", value: 55 },
  { label: "Brisk", value: 85 },
] as const;

function LightboxImage({ src, thumbSrc, alt }: { src: string; thumbSrc: string; alt: string }) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(src === thumbSrc ? src : null);

  useEffect(() => {
    if (src === thumbSrc) return;
    let active = true;
    const loader = new Image();
    loader.decoding = "async";
    loader.onload = () => {
      if (active) setLoadedSrc(src);
    };
    loader.src = src;
    return () => {
      active = false;
    };
  }, [src, thumbSrc]);

  const activeSrc = loadedSrc === src ? src : thumbSrc;
  return <img src={activeSrc} alt={alt} decoding="async" />;
}

function GalleryTileImage({
  src,
  alt,
  focalX,
  focalY,
  scale,
  eager,
  fetchPriority,
  revealGroup,
  revealOrder,
}: {
  src: string;
  alt: string;
  focalX: number;
  focalY: number;
  scale: number;
  eager: boolean;
  fetchPriority: "high" | "low" | "auto";
  revealGroup?: RevealGroup;
  revealOrder?: number;
}) {
  const { imgRef, loaded, onLoad, onError, imgClassName } = useImageLoaded(src, {
    group: revealGroup,
    order: revealOrder,
  });

  return (
    <>
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        className={imgClassName}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={fetchPriority}
        decoding="async"
        draggable={false}
        onLoad={onLoad}
        onError={onError}
        style={{
          objectPosition: `${focalX}% ${focalY}%`,
          ...(scale !== 1
            ? {
                transform: `scale(${scale})`,
                transformOrigin: `${focalX}% ${focalY}%`,
              }
            : {}),
        }}
      />
      <PhotoLoaderVeil loaded={loaded} tone="dark" />
    </>
  );
}

function ScrollableMarqueeRow({
  direction,
  pxPerSec,
  paused,
  editMode,
  children,
}: {
  direction: 1 | -1;
  pxPerSec: number;
  paused: boolean;
  editMode: boolean;
  children: React.ReactNode;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const hoverRef = useRef(false);
  const draggingRef = useRef(false);
  const draggedDistanceRef = useRef(0);
  const dragStartXRef = useRef(0);
  const dragStartScrollRef = useRef(0);
  const manualPauseUntilRef = useRef(0);
  const posRef = useRef(0);
  const initializedRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const getHalfWidth = () => {
    const el = scrollerRef.current;
    if (!el) return 0;
    const firstList = el.querySelector<HTMLElement>("ul");
    return firstList ? firstList.scrollWidth : 0;
  };

  const wrapScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el || editMode) return;
    const half = getHalfWidth();
    if (half <= 0) return;
    if (el.scrollLeft >= half) {
      el.scrollLeft -= half;
      posRef.current = el.scrollLeft;
    } else if (el.scrollLeft <= 1 && direction === -1) {
      el.scrollLeft += half;
      posRef.current = el.scrollLeft;
    } else {
      posRef.current = el.scrollLeft;
    }
  }, [editMode, direction]);

  // Constant pixel-per-second auto-scroll loop, independent of photo count.
  useEffect(() => {
    if (editMode || pxPerSec <= 0) return;
    const el = scrollerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const half = getHalfWidth();
      if (half > 0) {
        if (!initializedRef.current) {
          initializedRef.current = true;
          posRef.current = direction === -1 ? Math.max(0, half - el.clientWidth) : 0;
          el.scrollLeft = posRef.current;
        }

        const isManuallyPaused = now < manualPauseUntilRef.current;
        if (!paused && !hoverRef.current && !draggingRef.current && !isManuallyPaused) {
          posRef.current += direction * pxPerSec * dt;
          if (posRef.current >= half) posRef.current -= half;
          if (posRef.current < 0) posRef.current += half;
          el.scrollLeft = posRef.current;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [direction, pxPerSec, paused, editMode]);

  return (
    <div
      ref={scrollerRef}
      className={cx(
        styles.marquee,
        editMode && styles.editMarquee,
        isDragging && styles.marqueeDragging
      )}
      onMouseEnter={() => {
        hoverRef.current = true;
      }}
      onMouseLeave={() => {
        hoverRef.current = false;
        draggingRef.current = false;
        setIsDragging(false);
      }}
      onWheel={() => {
        manualPauseUntilRef.current = performance.now() + 250;
      }}
      onTouchStart={() => {
        manualPauseUntilRef.current = performance.now() + 600;
      }}
      onTouchMove={() => {
        manualPauseUntilRef.current = performance.now() + 600;
      }}
      onScroll={wrapScroll}
      onPointerDown={(e) => {
        if (editMode || e.pointerType !== "mouse" || e.button !== 0) return;
        const el = scrollerRef.current;
        if (!el) return;
        draggingRef.current = true;
        draggedDistanceRef.current = 0;
        dragStartXRef.current = e.clientX;
        dragStartScrollRef.current = el.scrollLeft;
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current || editMode) return;
        const el = scrollerRef.current;
        if (!el) return;
        const dx = e.clientX - dragStartXRef.current;
        draggedDistanceRef.current = Math.max(draggedDistanceRef.current, Math.abs(dx));
        if (draggedDistanceRef.current >= DRAG_THRESHOLD_PX) {
          if (!isDragging) setIsDragging(true);
          el.scrollLeft = dragStartScrollRef.current - dx;
          wrapScroll();
        }
      }}
      onPointerUp={() => {
        draggingRef.current = false;
        setIsDragging(false);
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
        setIsDragging(false);
      }}
      onClickCapture={(e) => {
        if (draggedDistanceRef.current >= DRAG_THRESHOLD_PX) {
          e.preventDefault();
          e.stopPropagation();
          draggedDistanceRef.current = 0;
        }
      }}
    >
      <div className={cx(styles.track, editMode && styles.editTrack)}>{children}</div>
    </div>
  );
}

export default function Gallery() {
  const { isAdmin, mode, trackSave } = useAdmin();
  const editMode = isAdmin && mode === "edit";
  const { gallery: items, ensureGallerySeeded, refreshImages } = useSiteImages();
  const { gallerySpeed, savingGallerySpeed, saveGallerySpeed } = useSiteSettings();
  const [speedDraft, setSpeedDraft] = useState<number | null>(null);
  const displaySpeed = speedDraft ?? gallerySpeed;
  const topRowReveal = useRevealGroup();
  const bottomRowReveal = useRevealGroup();

  const commitGallerySpeed = async (next: number) => {
    setSpeedDraft(null);
    if (next === gallerySpeed) return;
    await trackSave(
      next === 0 ? "Pausing gallery marquee…" : `Setting gallery speed to ${next} px/s…`,
      () => saveGallerySpeed(next)
    );
  };

  const [open, setOpen] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dropId, setDropId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const replaceInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const isOpen = open !== null;
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const step = useCallback(
    (dir: 1 | -1) =>
      setOpen((i) =>
        i === null || items.length === 0 ? null : (i + dir + items.length) % items.length
      ),
    [items.length]
  );

  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add("no-scroll");
    return () => {
      document.body.classList.remove("no-scroll");
      openerRef.current?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "Tab") {
        const buttons = dialogRef.current?.querySelectorAll<HTMLElement>("button");
        if (!buttons?.length) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, step]);

  const handleUploadNew = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    const files = Array.from(fileList).filter(isImageFile);
    if (files.length === 0) return;
    setUploading(true);
    try {
      await trackSave(
        `Uploading ${files.length} photo${files.length > 1 ? "s" : ""}…`,
        async () => {
          await ensureGallerySeeded();
          for (const file of files) {
            await uploadGalleryItem({ file, caption: "" });
          }
          await refreshImages();
        }
      );
    } finally {
      setUploading(false);
    }
  };

  const handleReplace = async (item: ResolvedGalleryItem, file: File) => {
    if (!isImageFile(file)) return;
    setBusyId(item.id);
    try {
      await trackSave("Replacing gallery photo…", async () => {
        await ensureGallerySeeded();
        await replaceGalleryItem(item.id, file);
        await refreshImages();
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRotate = async (item: ResolvedGalleryItem) => {
    setBusyId(item.id);
    try {
      await trackSave("Rotating photo 90°…", async () => {
        await ensureGallerySeeded();
        const rotatedFile = await rotateImageFromUrl(item.src, 90, `${item.id}-rot.webp`);
        await replaceGalleryItem(item.id, rotatedFile);
        await refreshImages();
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    setBusyId(items[index].id);
    try {
      await trackSave("Reordering gallery…", async () => {
        await ensureGallerySeeded();
        const next = [...items];
        const [moved] = next.splice(index, 1);
        next.splice(target, 0, moved);
        await reorderGalleryItems(next.map((m, pos) => ({ id: m.id, position: pos })));
        await refreshImages();
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleVisible = async (item: ResolvedGalleryItem) => {
    setBusyId(item.id);
    try {
      await trackSave(item.visible ? "Hiding photo…" : "Showing photo…", async () => {
        await ensureGallerySeeded();
        await updateGalleryItem(item.id, { visible: !item.visible });
        await refreshImages();
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: ResolvedGalleryItem) => {
    if (!window.confirm(`Remove "${item.caption || "this photo"}" from the gallery?`)) return;
    setBusyId(item.id);
    try {
      await trackSave("Removing photo…", async () => {
        await ensureGallerySeeded();
        await deleteGalleryItem(item.id);
        await refreshImages();
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEditor = async (item: ResolvedGalleryItem, values: ImageEditorSaveValues) => {
    await trackSave("Saving photo settings…", async () => {
      await ensureGallerySeeded();
      await updateGalleryItem(item.id, {
        alt: values.alt,
        caption: values.caption ?? item.caption,
        wide: values.wide ?? item.wide,
        focalX: values.focalX,
        focalY: values.focalY,
        scale: values.scale,
      });
      await refreshImages();
    });
  };

  const handleResetItemImage = async (item: ResolvedGalleryItem) => {
    await trackSave("Reverting photo…", async () => {
      await ensureGallerySeeded();
      await updateGalleryItem(item.id, {
        resetImage: true,
        focalX: 50,
        focalY: 50,
        scale: 1,
      });
      await refreshImages();
    });
  };

  const current = open === null ? null : (items[open] ?? null);
  const editingItem = editingItemId ? (items.find((i) => i.id === editingItemId) ?? null) : null;

  // Preload adjacent full-res photos while the lightbox is open so prev/next is instant.
  useEffect(() => {
    if (open === null || items.length < 2) return;
    const prevItem = items[(open - 1 + items.length) % items.length];
    const nextItem = items[(open + 1) % items.length];
    for (const item of [prevItem, nextItem]) {
      if (!item?.src) continue;
      const img = new Image();
      img.decoding = "async";
      img.src = item.src;
    }
  }, [open, items]);

  const indexedItems = items.map((item, idx) => ({ item, idx }));
  const splitAt = Math.ceil(indexedItems.length / 2);
  const topRowItems = indexedItems.slice(0, splitAt);
  const bottomRowItems = indexedItems.slice(splitAt);

  const repeatForLoop = (list: typeof indexedItems) => {
    if (list.length === 0) return [];
    const reps = Math.max(1, Math.ceil(6 / list.length));
    const out: Array<{ item: ResolvedGalleryItem; idx: number; key: string }> = [];
    for (let r = 0; r < reps; r++) {
      for (const entry of list) {
        out.push({ ...entry, key: `${entry.item.id}-${r}` });
      }
    }
    return out;
  };

  const renderRow = (
    rowItems: typeof indexedItems,
    copy: boolean,
    showUploadTile = false,
    options?: { startFromEnd?: boolean; revealGroup?: RevealGroup }
  ) => {
    const entries = editMode
      ? rowItems.map((entry) => ({ ...entry, key: entry.item.id }))
      : repeatForLoop(rowItems);

    const startFromEnd = Boolean(options?.startFromEnd);
    const visibleStart = startFromEnd ? Math.max(0, entries.length - 6) : 0;

    return (
      <ul className={styles.row} aria-hidden={copy || undefined}>
        {entries.map(({ item: p, idx: i, key }, entryIdx) => {
          const isBusy = busyId === p.id;
          // Order tiles left-to-right across the initial visible viewport slice
          const visualOrder = startFromEnd
            ? entryIdx >= visibleStart
              ? entryIdx - visibleStart
              : entries.length - visibleStart + entryIdx
            : entryIdx;
          const isEager = !copy && visualOrder < 6;
          const fetchPriority: "high" | "auto" | "low" = !copy
            ? visualOrder < 3
              ? "high"
              : visualOrder < 6
                ? "auto"
                : "low"
            : "low";
          return (
            <li
              key={key}
              className={cx(styles.item, p.wide && styles.wide, !p.visible && styles.itemHidden)}
            >
              <figure>
                <button
                  type="button"
                  className={cx(
                    styles.photo,
                    editMode && styles.photoEditable,
                    dropId === p.id && styles.photoDropActive
                  )}
                  onClick={(e) => {
                    if (editMode) {
                      setEditingItemId(p.id);
                      return;
                    }
                    openerRef.current = e.currentTarget;
                    setOpen(i);
                  }}
                  onDragOver={(e) => {
                    if (!editMode) return;
                    e.preventDefault();
                    setDropId(p.id);
                  }}
                  onDragLeave={() => setDropId((prev) => (prev === p.id ? null : prev))}
                  onDrop={(e) => {
                    if (!editMode) return;
                    e.preventDefault();
                    setDropId(null);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleReplace(p, file);
                  }}
                  tabIndex={copy ? -1 : undefined}
                >
                  <GalleryTileImage
                    src={p.thumbSrc}
                    alt={copy ? "" : p.alt}
                    focalX={p.focalX}
                    focalY={p.focalY}
                    scale={p.scale}
                    eager={isEager}
                    fetchPriority={fetchPriority}
                    revealGroup={copy ? undefined : options?.revealGroup}
                    revealOrder={visualOrder}
                  />
                  {(p.caption || editMode) && (
                    <span className={styles.captionOverlay}>{p.caption || "Untitled photo"}</span>
                  )}
                  {editMode && !p.visible && <span className={styles.draftBadge}>Hidden</span>}
                  {isBusy && (
                    <div className={styles.busyOverlay}>
                      <Loader2 size={22} className={styles.spin} />
                      <span>Updating…</span>
                    </div>
                  )}
                </button>

                {editMode && !copy && (
                  <div className={styles.editControls} data-admin-ui="true">
                    <button
                      type="button"
                      className={styles.ctrlBtn}
                      disabled={i === 0 || isBusy}
                      onClick={() => handleMove(i, -1)}
                      aria-label="Move left"
                      title="Move left"
                    >
                      <ArrowLeft size={13} />
                    </button>
                    <button
                      type="button"
                      className={styles.ctrlBtn}
                      disabled={i === items.length - 1 || isBusy}
                      onClick={() => handleMove(i, 1)}
                      aria-label="Move right"
                      title="Move right"
                    >
                      <ArrowRight size={13} />
                    </button>
                    <button
                      type="button"
                      className={styles.ctrlBtn}
                      disabled={isBusy}
                      onClick={() => replaceInputs.current[p.id]?.click()}
                      aria-label="Replace photo"
                      title="Replace photo (or drop image)"
                    >
                      <RefreshCw size={13} />
                    </button>
                    <input
                      ref={(el) => {
                        replaceInputs.current[p.id] = el;
                      }}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleReplace(p, f);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      className={styles.ctrlBtn}
                      disabled={isBusy}
                      onClick={() => handleRotate(p)}
                      aria-label="Rotate photo 90° clockwise"
                      title="Rotate 90°"
                    >
                      <RotateCw size={13} />
                    </button>
                    <button
                      type="button"
                      className={styles.ctrlBtn}
                      disabled={isBusy}
                      onClick={() => setEditingItemId(p.id)}
                      aria-label="Edit photo framing and caption"
                      title="Edit framing, caption & layout"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className={styles.ctrlBtn}
                      disabled={isBusy}
                      onClick={() => handleToggleVisible(p)}
                      aria-label={p.visible ? "Hide photo" : "Show photo"}
                      title={p.visible ? "Hide" : "Show"}
                    >
                      {p.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                    </button>
                    <button
                      type="button"
                      className={cx(styles.ctrlBtn, styles.dangerBtn)}
                      disabled={isBusy}
                      onClick={() => handleDelete(p)}
                      aria-label="Delete photo"
                      title="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
              </figure>
            </li>
          );
        })}

        {editMode && !copy && showUploadTile && (
          <li className={styles.item}>
            <label className={styles.uploadTile} data-admin-ui="true">
              <input
                type="file"
                accept="image/*"
                multiple
                hidden
                disabled={uploading}
                onChange={(e) => {
                  handleUploadNew(e.target.files);
                  e.target.value = "";
                }}
              />
              {uploading ? (
                <>
                  <Loader2 size={24} className={styles.spin} />
                  <span>Uploading…</span>
                </>
              ) : (
                <>
                  <Upload size={22} />
                  <strong>Add gallery photo</strong>
                  <span>Click to upload one or more images</span>
                </>
              )}
            </label>
          </li>
        )}
      </ul>
    );
  };

  const lightboxPortal =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {current && (
              <motion.div
                ref={dialogRef}
                className={styles.lightbox}
                role="dialog"
                aria-modal="true"
                aria-label={current.caption || current.alt || "Photo preview"}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease }}
                onClick={() => setOpen(null)}
              >
                <motion.figure
                  key={current.id}
                  className={styles.lightboxFigure}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, ease }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <LightboxImage
                    key={current.id}
                    src={current.src}
                    thumbSrc={current.thumbSrc}
                    alt={current.alt}
                  />
                  {current.caption && <figcaption>{current.caption}</figcaption>}
                </motion.figure>
                <button
                  type="button"
                  className={cx(styles.lbButton, styles.close)}
                  onClick={() => setOpen(null)}
                  aria-label={gallery.closeLabel}
                  autoFocus
                >
                  <X />
                </button>
                <button
                  type="button"
                  className={cx(styles.lbButton, styles.prev)}
                  onClick={(e) => {
                    e.stopPropagation();
                    step(-1);
                  }}
                  aria-label={gallery.prevLabel}
                >
                  <ChevronLeft />
                </button>
                <button
                  type="button"
                  className={cx(styles.lbButton, styles.next)}
                  onClick={(e) => {
                    e.stopPropagation();
                    step(1);
                  }}
                  aria-label={gallery.nextLabel}
                >
                  <ChevronRight />
                </button>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <section id="gallery" className={styles.galleryWrap}>
      <svg
        className={styles.arcTop}
        viewBox="0 0 1440 68"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0,68 L0,60 Q720,12 1440,60 L1440,68 Z" className={styles.arcFill} />
        <path
          d="M0,52 Q720,4 1440,52"
          fill="none"
          className={styles.arcLinePrimary}
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className={styles.gallery}>
        <div className={styles.head}>
          <SectionHeading
            eyebrow={gallery.eyebrow}
            index="02"
            title={gallery.title}
            description={gallery.description}
            copyPrefix="gallery"
          />
          {editMode && (
            <div className={styles.headControls} data-admin-ui="true">
              <div className={styles.speedControl} aria-label="Gallery marquee speed">
                <div className={styles.speedHeader}>
                  <Gauge size={13} aria-hidden />
                  <span>Marquee speed</span>
                  <strong>{displaySpeed === 0 ? "Paused" : `${displaySpeed} px/s`}</strong>
                </div>
                <div className={styles.speedPresets} role="group" aria-label="Speed presets">
                  {SPEED_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className={cx(
                        styles.speedPill,
                        displaySpeed === preset.value && styles.speedPillActive
                      )}
                      disabled={savingGallerySpeed}
                      onClick={() => commitGallerySpeed(preset.value)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  className={styles.speedSlider}
                  min={GALLERY_SPEED_MIN}
                  max={GALLERY_SPEED_MAX}
                  step={2}
                  value={displaySpeed}
                  disabled={savingGallerySpeed}
                  aria-label="Custom marquee speed in pixels per second"
                  onChange={(e) => setSpeedDraft(Number(e.target.value))}
                  onPointerUp={() => {
                    if (speedDraft !== null) commitGallerySpeed(speedDraft);
                  }}
                  onKeyUp={() => {
                    if (speedDraft !== null) commitGallerySpeed(speedDraft);
                  }}
                  onBlur={() => {
                    if (speedDraft !== null) commitGallerySpeed(speedDraft);
                  }}
                />
              </div>

              <label className={styles.addPhotoBtn}>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  disabled={uploading}
                  onChange={(e) => {
                    handleUploadNew(e.target.files);
                    e.target.value = "";
                  }}
                />
                {uploading ? <Loader2 size={15} className={styles.spin} /> : <Plus size={15} />}
                <span>{uploading ? "Uploading…" : "Add gallery photo"}</span>
              </label>
            </div>
          )}
        </div>

        <Reveal className={styles.rows}>
          <ScrollableMarqueeRow
            direction={1}
            pxPerSec={gallerySpeed}
            paused={isOpen}
            editMode={editMode}
          >
            {renderRow(topRowItems, false, bottomRowItems.length === 0, {
              revealGroup: topRowReveal,
            })}
            {!editMode && renderRow(topRowItems, true, false)}
          </ScrollableMarqueeRow>

          {bottomRowItems.length > 0 && (
            <ScrollableMarqueeRow
              direction={-1}
              pxPerSec={Math.round(gallerySpeed * 0.9)}
              paused={isOpen}
              editMode={editMode}
            >
              {renderRow(bottomRowItems, false, true, {
                startFromEnd: true,
                revealGroup: bottomRowReveal,
              })}
              {!editMode && renderRow(bottomRowItems, true, false, { startFromEnd: true })}
            </ScrollableMarqueeRow>
          )}
        </Reveal>
      </div>

      <svg
        className={styles.arcBottom}
        viewBox="0 0 1440 68"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0,0 L1440,0 L1440,56 Q720,8 0,56 Z" className={styles.arcFill} />
        <path
          d="M0,64 Q720,16 1440,64"
          fill="none"
          className={styles.arcLinePrimary}
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {lightboxPortal}

      {editingItem && (
        <ImageEditorModal
          title={editingItem.caption || "Gallery photo"}
          src={editingItem.src}
          previewSrc={editingItem.thumbSrc}
          aspectRatio={editingItem.wide ? "4 / 3" : "3 / 4"}
          initialAlt={editingItem.alt}
          initialFocalX={editingItem.focalX}
          initialFocalY={editingItem.focalY}
          initialScale={editingItem.scale}
          showCaption
          initialCaption={editingItem.caption}
          showWideToggle
          initialWide={editingItem.wide}
          canReset={editingItem.hasCustomFile && editingItem.hasFallback}
          resetLabel="Revert to default photo"
          onReplaceFile={(file) => handleReplace(editingItem, file)}
          onSave={(values) => handleSaveEditor(editingItem, values)}
          onReset={() => handleResetItemImage(editingItem)}
          onClose={() => setEditingItemId(null)}
        />
      )}
    </section>
  );
}
