import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAdmin } from "src/components/admin/AdminContext";
import ImageEditorModal, {
  type ImageEditorSaveValues,
} from "src/components/admin/ImageEditorModal";
import { useSiteImages, type ResolvedGalleryItem } from "src/components/admin/SiteImagesContext";
import Reveal from "src/components/ui/Reveal/Reveal";
import SectionHeading from "src/components/ui/SectionHeading/SectionHeading";
import { site } from "src/data/site";
import {
  deleteGalleryItem,
  reorderGalleryItems,
  replaceGalleryItem,
  updateGalleryItem,
  uploadGalleryItem,
} from "src/lib/cms";
import { cx } from "src/lib/cx";
import { ease } from "src/lib/motion";
import styles from "./Gallery.module.less";

const { gallery } = site;

export default function Gallery() {
  const { isAdmin, mode } = useAdmin();
  const editMode = isAdmin && mode === "edit";
  const { gallery: items, ensureGallerySeeded, refreshImages } = useSiteImages();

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

  // Lock scroll while open and hand focus back to the photo that opened the lightbox.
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
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) return;
    setUploading(true);
    try {
      await ensureGallerySeeded();
      for (const file of files) {
        await uploadGalleryItem({ file, caption: "" });
      }
      await refreshImages();
    } finally {
      setUploading(false);
    }
  };

  const handleReplace = async (item: ResolvedGalleryItem, file: File) => {
    if (!file.type.startsWith("image/")) return;
    setBusyId(item.id);
    try {
      await ensureGallerySeeded();
      await replaceGalleryItem(item.id, file);
      await refreshImages();
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    setBusyId(items[index].id);
    try {
      await ensureGallerySeeded();
      const next = [...items];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      await reorderGalleryItems(next.map((m, pos) => ({ id: m.id, position: pos })));
      await refreshImages();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleVisible = async (item: ResolvedGalleryItem) => {
    setBusyId(item.id);
    try {
      await ensureGallerySeeded();
      await updateGalleryItem(item.id, { visible: !item.visible });
      await refreshImages();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: ResolvedGalleryItem) => {
    if (!window.confirm(`Remove "${item.caption || "this photo"}" from the gallery?`)) return;
    setBusyId(item.id);
    try {
      await ensureGallerySeeded();
      await deleteGalleryItem(item.id);
      await refreshImages();
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEditor = async (item: ResolvedGalleryItem, values: ImageEditorSaveValues) => {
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
  };

  const handleResetItemImage = async (item: ResolvedGalleryItem) => {
    await ensureGallerySeeded();
    await updateGalleryItem(item.id, {
      resetImage: true,
      focalX: 50,
      focalY: 50,
      scale: 1,
    });
    await refreshImages();
  };

  const current = open === null ? null : (items[open] ?? null);
  const editingItem = editingItemId ? (items.find((i) => i.id === editingItemId) ?? null) : null;

  const indexedItems = items.map((item, idx) => ({ item, idx }));
  const splitAt = Math.ceil(indexedItems.length / 2);
  const topRowItems = indexedItems.slice(0, splitAt);
  const bottomRowItems = indexedItems.slice(splitAt);

  // Repeat a row's items enough times so each half of the marquee is wider than ultrawide viewports.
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

  // The strip is rendered twice so the loop can wrap seamlessly; the copy is hidden from AT.
  const renderRow = (rowItems: typeof indexedItems, copy: boolean, showUploadTile = false) => {
    const entries = editMode
      ? rowItems.map((entry) => ({ ...entry, key: entry.item.id }))
      : repeatForLoop(rowItems);

    return (
      <ul className={styles.row} aria-hidden={copy || undefined}>
        {entries.map(({ item: p, idx: i, key }) => {
          const isBusy = busyId === p.id;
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
                  <img
                    src={p.src}
                    alt={copy ? "" : p.alt}
                    loading="lazy"
                    style={{
                      objectPosition: `${p.focalX}% ${p.focalY}%`,
                      ...(p.scale !== 1
                        ? {
                            transform: `scale(${p.scale})`,
                            transformOrigin: `${p.focalX}% ${p.focalY}%`,
                          }
                        : {}),
                    }}
                  />
                  {editMode && !p.visible && <span className={styles.draftBadge}>Hidden</span>}
                  {isBusy && (
                    <div className={styles.busyOverlay}>
                      <Loader2 size={22} className={styles.spin} />
                      <span>Updating…</span>
                    </div>
                  )}
                </button>
                <figcaption>{p.caption || (editMode ? "Untitled photo" : "")}</figcaption>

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

  return (
    <section id="gallery" className={styles.gallery}>
      <div className={styles.head}>
        <SectionHeading
          eyebrow={gallery.eyebrow}
          index="02"
          title={gallery.title}
          description={gallery.description}
        />
        {editMode && (
          <label className={styles.addPhotoBtn} data-admin-ui="true">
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
        )}
      </div>

      <Reveal className={styles.rows}>
        <div className={cx(styles.marquee, editMode && styles.editMarquee)}>
          <div
            className={cx(
              styles.track,
              styles.trackLeft,
              (open !== null || editMode) && styles.paused,
              editMode && styles.editTrack
            )}
          >
            {renderRow(topRowItems, false, bottomRowItems.length === 0)}
            {!editMode && renderRow(topRowItems, true, false)}
          </div>
        </div>

        {bottomRowItems.length > 0 && (
          <div className={cx(styles.marquee, editMode && styles.editMarquee)}>
            <div
              className={cx(
                styles.track,
                styles.trackRight,
                (open !== null || editMode) && styles.paused,
                editMode && styles.editTrack
              )}
            >
              {renderRow(bottomRowItems, false, true)}
              {!editMode && renderRow(bottomRowItems, true, false)}
            </div>
          </div>
        )}
      </Reveal>

      <AnimatePresence>
        {current && (
          <motion.div
            ref={dialogRef}
            className={styles.lightbox}
            role="dialog"
            aria-modal="true"
            aria-label={current.caption}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease }}
            onClick={() => setOpen(null)}
          >
            <motion.figure
              key={current.id}
              className={styles.lightboxFigure}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, ease }}
              onClick={(e) => e.stopPropagation()}
            >
              <img src={current.src} alt={current.alt} />
              <figcaption>{current.caption}</figcaption>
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
      </AnimatePresence>

      {editingItem && (
        <ImageEditorModal
          title={editingItem.caption || "Gallery photo"}
          src={editingItem.src}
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
