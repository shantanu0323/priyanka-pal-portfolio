import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GripVertical,
  Loader2,
  MapPin,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAdmin } from "src/components/admin/AdminContext";
import SectionHeading from "src/components/ui/SectionHeading/SectionHeading";
import {
  PhotoLoaderVeil,
  useImageLoaded,
  useRevealGroup,
  type RevealGroup,
} from "src/components/ui/PhotoLoader/PhotoLoader";
import {
  createSection,
  deleteMedia,
  deleteSection,
  fetchContent,
  getFileWarning,
  isImageFile,
  isVideoFile,
  reorderContent,
  replaceMedia,
  updateMedia,
  updateSection,
  uploadMedia,
  type LocationSection,
  type MediaItem,
} from "src/lib/cms";
import { cx } from "src/lib/cx";
import styles from "./VideoCarousels.module.less";

function MediaCard({
  item,
  index,
  total,
  sections,
  editMode,
  busyId,
  isActiveVideo,
  revealGroup,
  photoOrder,
  onSetActiveVideo,
  onReplace,
  onMoveStep,
  onMoveSection,
  onToggleVisible,
  onSaveCaption,
  onDelete,
  onCardDragStart,
  onCardDropOnCard,
}: {
  item: MediaItem;
  index: number;
  total: number;
  sections: LocationSection[];
  editMode: boolean;
  busyId: string | null;
  isActiveVideo: boolean;
  revealGroup?: RevealGroup;
  photoOrder?: number;
  onSetActiveVideo: (id: string | null) => void;
  onReplace: (id: string, file: File) => void;
  onMoveStep: (sectionId: string, index: number, dir: -1 | 1) => void;
  onMoveSection: (id: string, targetSectionId: string) => void;
  onToggleVisible: (item: MediaItem) => void;
  onSaveCaption: (id: string, title: string, caption: string) => void;
  onDelete: (id: string) => void;
  onCardDragStart: (sectionId: string, mediaId: string) => void;
  onCardDropOnCard: (
    targetSectionId: string,
    targetMediaId: string,
    files: FileList | null
  ) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [editingMeta, setEditingMeta] = useState(false);
  const [titleDraft, setTitleDraft] = useState(item.title);
  const [captionDraft, setCaptionDraft] = useState(item.caption);
  const [dropActive, setDropActive] = useState(false);
  const {
    imgRef,
    loaded: imgLoaded,
    onLoad: onImgLoad,
    onError: onImgError,
    imgClassName,
  } = useImageLoaded(item.type === "photo" ? item.mediaUrl : "", {
    group: item.type === "photo" ? revealGroup : undefined,
    order: photoOrder,
  });

  const isBusy = busyId === item.id;

  // Pause this card if another video in the carousel starts playing
  useEffect(() => {
    if (!isActiveVideo && playing && videoRef.current) {
      videoRef.current.pause();
      setPlaying(false);
    }
  }, [isActiveVideo, playing]);

  const togglePlay = () => {
    if (item.type !== "video" || !videoRef.current) return;
    if (videoRef.current.paused) {
      onSetActiveVideo(item.id);
      videoRef.current.play().catch(() => {});
      setPlaying(true);
    } else {
      videoRef.current.pause();
      setPlaying(false);
      if (isActiveVideo) onSetActiveVideo(null);
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!videoRef.current) return;
    videoRef.current.muted = !muted;
    setMuted(!muted);
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el || !el.duration || Number.isNaN(el.duration)) return;
    setProgress((el.currentTime / el.duration) * 100);
  };

  const hasMeta = Boolean(item.title || item.caption);

  return (
    <article
      className={cx(
        styles.card,
        playing && styles.cardPlaying,
        !item.visible && styles.cardHidden,
        dropActive && styles.cardDropActive
      )}
      draggable={editMode}
      onDragStart={() => editMode && onCardDragStart(item.sectionId, item.id)}
      onDragOver={(e) => {
        if (!editMode) return;
        e.preventDefault();
        setDropActive(true);
      }}
      onDragLeave={() => setDropActive(false)}
      onDrop={(e) => {
        if (!editMode) return;
        e.preventDefault();
        e.stopPropagation();
        setDropActive(false);
        const files = e.dataTransfer.files?.length ? e.dataTransfer.files : null;
        onCardDropOnCard(item.sectionId, item.id, files);
      }}
    >
      <div className={styles.mediaFrame} onClick={!editMode ? togglePlay : undefined}>
        {item.type === "video" ? (
          <>
            <video
              ref={videoRef}
              src={item.mediaUrl}
              poster={item.posterUrl || undefined}
              preload={item.posterUrl ? "none" : "metadata"}
              playsInline
              loop
              muted={muted}
              className={styles.media}
              onClick={editMode ? togglePlay : undefined}
              onTimeUpdate={handleTimeUpdate}
              onEnded={() => {
                setPlaying(false);
                setProgress(0);
              }}
            />
            <span className={styles.playingBadge} aria-hidden={!playing}>
              <span className={styles.playingDot} />
              Playing
            </span>
            <button
              type="button"
              className={styles.playOverlay}
              onClick={(e) => {
                e.stopPropagation();
                togglePlay();
              }}
              aria-label={`Play ${item.title || "video"}`}
              tabIndex={playing ? -1 : 0}
            >
              <Play size={20} fill="currentColor" />
            </button>
            <button
              type="button"
              className={styles.muteBtn}
              onClick={toggleMute}
              aria-label={muted ? "Unmute" : "Mute"}
              tabIndex={playing ? 0 : -1}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <div className={styles.progressTrack} aria-hidden="true">
              <div className={styles.progressFill} style={{ width: `${progress}%` }} />
            </div>
          </>
        ) : (
          <>
            <img
              ref={imgRef}
              src={item.mediaUrl}
              alt={item.title || item.caption || "Travel frame"}
              loading="lazy"
              fetchPriority={photoOrder !== undefined && photoOrder < 3 ? "auto" : "low"}
              decoding="async"
              onLoad={onImgLoad}
              onError={onImgError}
              className={cx(styles.media, imgClassName)}
            />
            <PhotoLoaderVeil loaded={imgLoaded} tone="dark" />
          </>
        )}

        {hasMeta && (
          <div className={styles.cardMeta}>
            <span className={styles.metaRule} aria-hidden />
            {item.title && <h4>{item.title}</h4>}
            {item.caption && <p>{item.caption}</p>}
          </div>
        )}

        {!item.visible && <span className={styles.draftBadge}>Hidden</span>}
        {isBusy && (
          <div className={styles.busyOverlay}>
            <Loader2 size={22} className={styles.spin} />
            <span>Updating…</span>
          </div>
        )}
      </div>

      {editMode && (
        <div className={styles.cardControls} data-admin-ui="true">
          <div className={styles.controlRow}>
            <span className={styles.dragHint} title="Drag to reorder on laptop">
              <GripVertical size={14} />
            </span>
            <button
              type="button"
              className={styles.ctrlBtn}
              disabled={index === 0 || isBusy}
              onClick={() => onMoveStep(item.sectionId, index, -1)}
              aria-label="Move left"
              title="Move left"
            >
              <ArrowLeft size={13} />
            </button>
            <button
              type="button"
              className={styles.ctrlBtn}
              disabled={index === total - 1 || isBusy}
              onClick={() => onMoveStep(item.sectionId, index, 1)}
              aria-label="Move right"
              title="Move right"
            >
              <ArrowRight size={13} />
            </button>
            <button
              type="button"
              className={styles.ctrlBtn}
              disabled={isBusy}
              onClick={() => replaceInputRef.current?.click()}
              aria-label="Replace video or photo"
              title="Replace (or drop file on card)"
            >
              <RefreshCw size={13} />
            </button>
            <input
              ref={replaceInputRef}
              type="file"
              accept="video/*,image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onReplace(item.id, f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className={styles.ctrlBtn}
              disabled={isBusy}
              onClick={() => onToggleVisible(item)}
              aria-label={item.visible ? "Hide item" : "Show item"}
              title={item.visible ? "Hide" : "Show"}
            >
              {item.visible ? <Eye size={13} /> : <EyeOff size={13} />}
            </button>
            <button
              type="button"
              className={styles.ctrlBtn}
              disabled={isBusy}
              onClick={() => {
                setTitleDraft(item.title);
                setCaptionDraft(item.caption);
                setEditingMeta((v) => !v);
              }}
              aria-label="Edit caption"
              title="Edit caption"
            >
              <Pencil size={13} />
            </button>
            <button
              type="button"
              className={cx(styles.ctrlBtn, styles.dangerBtn)}
              disabled={isBusy}
              onClick={() => onDelete(item.id)}
              aria-label="Delete item"
              title="Delete"
            >
              <Trash2 size={13} />
            </button>
          </div>

          {sections.length > 1 && (
            <select
              className={styles.moveSelect}
              value={item.sectionId}
              disabled={isBusy}
              aria-label="Move to location section"
              onChange={(e) => onMoveSection(item.id, e.target.value)}
            >
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  Section: {s.title}
                </option>
              ))}
            </select>
          )}

          {editingMeta && (
            <form
              className={styles.metaForm}
              onSubmit={(e) => {
                e.preventDefault();
                onSaveCaption(item.id, titleDraft, captionDraft);
                setEditingMeta(false);
              }}
            >
              <input
                className={styles.input}
                placeholder="Title (e.g. Lake Como sunrise)"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
              />
              <input
                className={styles.input}
                placeholder="Short caption"
                value={captionDraft}
                onChange={(e) => setCaptionDraft(e.target.value)}
              />
              <div className={styles.metaActions}>
                <button
                  type="button"
                  className={styles.smallGhost}
                  onClick={() => setEditingMeta(false)}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.smallPrimary}>
                  Save
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </article>
  );
}

function SectionMediaCards({
  items,
  sections,
  editMode,
  busyId,
  activeVideoId,
  onSetActiveVideo,
  onReplace,
  onMoveStep,
  onMoveSection,
  onToggleVisible,
  onSaveCaption,
  onDelete,
  onCardDragStart,
  onCardDropOnCard,
}: {
  items: MediaItem[];
  sections: LocationSection[];
  editMode: boolean;
  busyId: string | null;
  activeVideoId: string | null;
  onSetActiveVideo: (id: string | null) => void;
  onReplace: (id: string, file: File) => void;
  onMoveStep: (sectionId: string, index: number, dir: -1 | 1) => void;
  onMoveSection: (id: string, targetSectionId: string) => void;
  onToggleVisible: (item: MediaItem) => void;
  onSaveCaption: (id: string, title: string, caption: string) => void;
  onDelete: (id: string) => void;
  onCardDragStart: (sectionId: string, mediaId: string) => void;
  onCardDropOnCard: (
    targetSectionId: string,
    targetMediaId: string,
    files: FileList | null
  ) => void;
}) {
  const rowReveal = useRevealGroup();
  let nextPhotoOrder = 0;

  return (
    <>
      {items.map((item, idx) => {
        const photoOrder = item.type === "photo" ? nextPhotoOrder++ : undefined;
        return (
          <MediaCard
            key={item.id}
            item={item}
            index={idx}
            total={items.length}
            sections={sections}
            editMode={editMode}
            busyId={busyId}
            isActiveVideo={activeVideoId === item.id}
            revealGroup={rowReveal}
            photoOrder={photoOrder}
            onSetActiveVideo={onSetActiveVideo}
            onReplace={onReplace}
            onMoveStep={onMoveStep}
            onMoveSection={onMoveSection}
            onToggleVisible={onToggleVisible}
            onSaveCaption={onSaveCaption}
            onDelete={onDelete}
            onCardDragStart={onCardDragStart}
            onCardDropOnCard={onCardDropOnCard}
          />
        );
      })}
    </>
  );
}

export default function VideoCarousels() {
  const { isAdmin, mode } = useAdmin();
  const editMode = isAdmin && mode === "edit";

  const [sections, setSections] = useState<LocationSection[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [uploadingSectionId, setUploadingSectionId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add new section state
  const [addingSection, setAddingSection] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");

  // Inline section rename state
  const [renamingSectionId, setRenamingSectionId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [renameSubtitle, setRenameSubtitle] = useState("");

  // Drag state
  const dragMediaRef = useRef<{ sectionId: string; mediaId: string } | null>(null);
  const [dropTrackId, setDropTrackId] = useState<string | null>(null);
  const trackRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const load = useCallback(async () => {
    const data = await fetchContent("main", editMode);
    setSections(data);
    setLoaded(true);
  }, [editMode]);

  useEffect(() => {
    let active = true;
    fetchContent("main", editMode).then((data) => {
      if (!active) return;
      setSections(data);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [editMode]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 6000);
  };

  const handleUploadFiles = async (sectionId: string, fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => isVideoFile(f) || isImageFile(f));
    if (files.length === 0) return;

    const warnings = files.map(getFileWarning).filter(Boolean);
    if (warnings.length > 0) showNotice(warnings[0]!);

    setUploadingSectionId(sectionId);
    try {
      for (const file of files) {
        await uploadMedia({ sectionId, file });
      }
      await load();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingSectionId(null);
    }
  };

  const handleReplace = async (id: string, file: File) => {
    const warn = getFileWarning(file);
    if (warn) showNotice(warn);
    setBusyId(id);
    try {
      await replaceMedia(id, file);
      await load();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "Replace failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveCardStep = async (sectionId: string, index: number, dir: -1 | 1) => {
    const sec = sections.find((s) => s.id === sectionId);
    if (!sec) return;
    const target = index + dir;
    if (target < 0 || target >= sec.items.length) return;

    const nextItems = [...sec.items];
    const [moved] = nextItems.splice(index, 1);
    nextItems.splice(target, 0, moved);

    setSections((prev) => prev.map((s) => (s.id === sectionId ? { ...s, items: nextItems } : s)));

    await reorderContent({
      media: nextItems.map((m, pos) => ({ id: m.id, sectionId, position: pos })),
    });
  };

  const handleCardDropOnCard = async (
    targetSectionId: string,
    targetMediaId: string,
    files: FileList | null
  ) => {
    // Dropped a file from Finder onto a card -> replace that card!
    if (files && files.length > 0) {
      await handleReplace(targetMediaId, files[0]);
      return;
    }

    const dragged = dragMediaRef.current;
    dragMediaRef.current = null;
    if (!dragged || dragged.mediaId === targetMediaId) return;

    const sourceSec = sections.find((s) => s.id === dragged.sectionId);
    const targetSec = sections.find((s) => s.id === targetSectionId);
    if (!sourceSec || !targetSec) return;

    const movingItem = sourceSec.items.find((i) => i.id === dragged.mediaId);
    if (!movingItem) return;

    if (dragged.sectionId === targetSectionId) {
      const next = sourceSec.items.filter((i) => i.id !== dragged.mediaId);
      const targetIdx = next.findIndex((i) => i.id === targetMediaId);
      next.splice(targetIdx < 0 ? next.length : targetIdx, 0, movingItem);

      setSections((prev) =>
        prev.map((s) => (s.id === targetSectionId ? { ...s, items: next } : s))
      );
      await reorderContent({
        media: next.map((m, pos) => ({ id: m.id, sectionId: targetSectionId, position: pos })),
      });
    } else {
      const nextSource = sourceSec.items.filter((i) => i.id !== dragged.mediaId);
      const nextTarget = [...targetSec.items];
      const targetIdx = nextTarget.findIndex((i) => i.id === targetMediaId);
      nextTarget.splice(targetIdx < 0 ? nextTarget.length : targetIdx, 0, {
        ...movingItem,
        sectionId: targetSectionId,
      });

      setSections((prev) =>
        prev.map((s) => {
          if (s.id === dragged.sectionId) return { ...s, items: nextSource };
          if (s.id === targetSectionId) return { ...s, items: nextTarget };
          return s;
        })
      );
      await reorderContent({
        media: [
          ...nextSource.map((m, pos) => ({
            id: m.id,
            sectionId: dragged.sectionId,
            position: pos,
          })),
          ...nextTarget.map((m, pos) => ({ id: m.id, sectionId: targetSectionId, position: pos })),
        ],
      });
    }
  };

  const handleMoveSection = async (id: string, targetSectionId: string) => {
    setBusyId(id);
    try {
      await updateMedia(id, { sectionId: targetSectionId });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleVisible = async (item: MediaItem) => {
    setBusyId(item.id);
    try {
      await updateMedia(item.id, { visible: !item.visible });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCaption = async (id: string, title: string, caption: string) => {
    setBusyId(id);
    try {
      await updateMedia(id, { title, caption });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMedia = async (id: string) => {
    if (!window.confirm("Delete this video/photo permanently?")) return;
    setBusyId(id);
    try {
      await deleteMedia(id);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await createSection({ site: "main", title: newTitle.trim(), subtitle: newSubtitle.trim() });
    setNewTitle("");
    setNewSubtitle("");
    setAddingSection(false);
    await load();
  };

  const handleReorderSection = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setSections(next);
    await reorderContent({
      sections: next.map((s, pos) => ({ id: s.id, position: pos })),
    });
  };

  const handleRenameSection = async (e: React.FormEvent, sectionId: string) => {
    e.preventDefault();
    await updateSection(sectionId, { title: renameTitle, subtitle: renameSubtitle });
    setRenamingSectionId(null);
    await load();
  };

  const handleDeleteSection = async (section: LocationSection) => {
    if (
      !window.confirm(
        `Delete "${section.title}" and all ${section.items.length} media item(s) inside it?`
      )
    ) {
      return;
    }
    await deleteSection(section.id);
    await load();
  };

  const scrollTrack = (sectionId: string, dir: -1 | 1) => {
    const el = trackRefs.current[sectionId];
    if (!el) return;
    el.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  // Hide completely for public visitors if no location carousels exist yet
  if (!loaded || (sections.length === 0 && !editMode)) {
    return null;
  }

  return (
    <section
      id="locations"
      className={styles.section}
      data-review-section="locations"
      data-review-label="Locations & Video Carousels"
    >
      <div className={styles.head}>
        <SectionHeading
          eyebrow="Destinations"
          index="03"
          title="Stories by location"
          description="Curated reels and frames grouped by destination — tap any video to play."
        />
        {editMode && (
          <button
            type="button"
            className={styles.addSectionBtn}
            onClick={() => setAddingSection((v) => !v)}
            data-admin-ui="true"
          >
            <Plus size={15} />
            <span>Add location section</span>
          </button>
        )}
      </div>

      {notice && (
        <div className={styles.notice} role="status" data-admin-ui="true">
          {notice}
        </div>
      )}

      {editMode && addingSection && (
        <form className={styles.sectionForm} onSubmit={handleCreateSection} data-admin-ui="true">
          <input
            className={styles.input}
            placeholder="Location name (e.g. Lake Como, Berlin, Petra)"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            autoFocus
          />
          <input
            className={styles.input}
            placeholder="Optional short subtitle (e.g. Boutique stays & morning espresso)"
            value={newSubtitle}
            onChange={(e) => setNewSubtitle(e.target.value)}
          />
          <div className={styles.formButtons}>
            <button
              type="button"
              className={styles.smallGhost}
              onClick={() => setAddingSection(false)}
            >
              Cancel
            </button>
            <button type="submit" className={styles.smallPrimary} disabled={!newTitle.trim()}>
              Create section
            </button>
          </div>
        </form>
      )}

      {sections.length === 0 && editMode && (
        <div className={styles.emptyAdmin} data-admin-ui="true">
          <MapPin size={20} />
          <p>
            No location carousels yet. Click “Add location section” above to create your first one.
          </p>
        </div>
      )}

      <div className={styles.groups}>
        {sections.map((section, secIdx) => {
          const isUploading = uploadingSectionId === section.id;
          return (
            <div
              key={section.id}
              id={`location-${section.slug}`}
              className={cx(styles.group, !section.visible && styles.groupHidden)}
              data-review-section={`location-${section.slug}`}
              data-review-label={`Location: ${section.title}`}
            >
              <div className={styles.groupHead}>
                {renamingSectionId === section.id ? (
                  <form
                    className={styles.renameForm}
                    onSubmit={(e) => handleRenameSection(e, section.id)}
                    data-admin-ui="true"
                  >
                    <input
                      className={styles.input}
                      value={renameTitle}
                      onChange={(e) => setRenameTitle(e.target.value)}
                      placeholder="Location name"
                      autoFocus
                    />
                    <input
                      className={styles.input}
                      value={renameSubtitle}
                      onChange={(e) => setRenameSubtitle(e.target.value)}
                      placeholder="Subtitle"
                    />
                    <button type="submit" className={styles.smallPrimary}>
                      Save
                    </button>
                    <button
                      type="button"
                      className={styles.smallGhost}
                      onClick={() => setRenamingSectionId(null)}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className={styles.groupTitleWrap}>
                    <span className={styles.locEyebrow}>
                      <span className={styles.locIndex}>{String(secIdx + 1).padStart(2, "0")}</span>
                      <span className={styles.locSep} aria-hidden />
                      <MapPin size={11} />
                      <span>Destination</span>
                      {section.items.length > 0 && (
                        <span className={styles.locCount}>
                          · {section.items.length}{" "}
                          {section.items.length === 1 ? "story" : "stories"}
                        </span>
                      )}
                    </span>
                    <div className={styles.groupHeadingRow}>
                      <h3 className={styles.groupTitle}>{section.title}</h3>
                      {section.subtitle && <p className={styles.groupSub}>{section.subtitle}</p>}
                    </div>
                  </div>
                )}

                <div className={styles.groupActions}>
                  {editMode && (
                    <div className={styles.sectionEditBtns} data-admin-ui="true">
                      <button
                        type="button"
                        className={styles.ctrlBtn}
                        disabled={secIdx === 0}
                        onClick={() => handleReorderSection(secIdx, -1)}
                        aria-label="Move section up"
                        title="Move section up"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        className={styles.ctrlBtn}
                        disabled={secIdx === sections.length - 1}
                        onClick={() => handleReorderSection(secIdx, 1)}
                        aria-label="Move section down"
                        title="Move section down"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        className={styles.ctrlBtn}
                        onClick={() => {
                          setRenamingSectionId(section.id);
                          setRenameTitle(section.title);
                          setRenameSubtitle(section.subtitle);
                        }}
                        aria-label="Rename section"
                        title="Rename section"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className={styles.ctrlBtn}
                        onClick={async () => {
                          await updateSection(section.id, { visible: !section.visible });
                          await load();
                        }}
                        aria-label={section.visible ? "Hide section" : "Show section"}
                        title={section.visible ? "Hide section" : "Show section"}
                      >
                        {section.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      <button
                        type="button"
                        className={cx(styles.ctrlBtn, styles.dangerBtn)}
                        onClick={() => handleDeleteSection(section)}
                        aria-label="Delete section"
                        title="Delete section"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}

                  {section.items.length > 5 && (
                    <div className={styles.scrollArrows}>
                      <button
                        type="button"
                        className={styles.scrollBtn}
                        onClick={() => scrollTrack(section.id, -1)}
                        aria-label={`Scroll ${section.title} left`}
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <button
                        type="button"
                        className={styles.scrollBtn}
                        onClick={() => scrollTrack(section.id, 1)}
                        aria-label={`Scroll ${section.title} right`}
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div
                ref={(el) => {
                  trackRefs.current[section.id] = el;
                }}
                className={cx(styles.track, dropTrackId === section.id && styles.trackDropActive)}
                onDragOver={(e) => {
                  if (!editMode) return;
                  e.preventDefault();
                  setDropTrackId(section.id);
                }}
                onDragLeave={() => setDropTrackId(null)}
                onDrop={(e) => {
                  if (!editMode) return;
                  e.preventDefault();
                  setDropTrackId(null);
                  if (e.dataTransfer.files?.length) {
                    handleUploadFiles(section.id, e.dataTransfer.files);
                  }
                }}
              >
                <SectionMediaCards
                  items={section.items}
                  sections={sections}
                  editMode={editMode}
                  busyId={busyId}
                  activeVideoId={activeVideoId}
                  onSetActiveVideo={setActiveVideoId}
                  onReplace={handleReplace}
                  onMoveStep={handleMoveCardStep}
                  onMoveSection={handleMoveSection}
                  onToggleVisible={handleToggleVisible}
                  onSaveCaption={handleSaveCaption}
                  onDelete={handleDeleteMedia}
                  onCardDragStart={(secId, mediaId) => {
                    dragMediaRef.current = { sectionId: secId, mediaId };
                  }}
                  onCardDropOnCard={handleCardDropOnCard}
                />

                {editMode && (
                  <label className={styles.uploadTile} data-admin-ui="true">
                    <input
                      type="file"
                      accept="video/*,image/*"
                      multiple
                      hidden
                      disabled={isUploading}
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          handleUploadFiles(section.id, e.target.files);
                        }
                        e.target.value = "";
                      }}
                    />
                    {isUploading ? (
                      <>
                        <Loader2 size={24} className={styles.spin} />
                        <span>Uploading…</span>
                      </>
                    ) : (
                      <>
                        <Upload size={22} />
                        <strong>Add video or photo</strong>
                        <span>Tap on phone or drop files from Finder</span>
                      </>
                    )}
                  </label>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
