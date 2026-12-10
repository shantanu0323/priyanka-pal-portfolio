import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GripVertical,
  Loader2,
  MapPin,
  Maximize2,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
import { ease } from "src/lib/motion";
import styles from "./VideoCarousels.module.less";

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function LightboxStage({
  section,
  item,
  itemIndex,
  totalItems,
  initialTime,
}: {
  section: LocationSection;
  item: MediaItem;
  itemIndex: number;
  totalItems: number;
  initialTime?: number;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasAppliedInitialTime = useRef(false);
  const [playing, setPlaying] = useState(item.type === "video");
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Autoplay video on mount, falling back to muted if browser blocks unmuted autoplay
  useEffect(() => {
    if (item.type !== "video") return;
    const el = videoRef.current;
    if (!el) return;
    el.muted = false;
    el.play()
      .then(() => setPlaying(true))
      .catch(() => {
        el.muted = true;
        setMuted(true);
        el.play()
          .then(() => setPlaying(true))
          .catch(() => setPlaying(false));
      });
  }, [item.type]);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play()
        .then(() => setPlaying(true))
        .catch(() => {});
    } else {
      el.pause();
      setPlaying(false);
    }
  }, []);

  const toggleMute = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    const next = !el.muted;
    el.muted = next;
    setMuted(next);
  }, []);

  useEffect(() => {
    if (item.type !== "video") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item.type, togglePlay]);

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <motion.div
      className={styles.lightboxStage}
      initial={{ opacity: 0, scale: 0.94, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.32, ease }}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className={cx(
          styles.lightboxMediaWrap,
          item.type === "video" && playing && styles.lightboxMediaPlaying
        )}
        onClick={item.type === "video" ? togglePlay : undefined}
      >
        {item.type === "video" ? (
          <>
            <video
              ref={videoRef}
              src={item.mediaUrl}
              poster={item.posterUrl || undefined}
              playsInline
              loop
              muted={muted}
              className={styles.lightboxVideo}
              onLoadedMetadata={(e) => {
                const el = e.currentTarget;
                setDuration(el.duration || 0);
                if (
                  !hasAppliedInitialTime.current &&
                  initialTime &&
                  initialTime > 0 &&
                  initialTime < (el.duration || Infinity)
                ) {
                  el.currentTime = initialTime;
                  setCurrentTime(initialTime);
                  hasAppliedInitialTime.current = true;
                }
              }}
              onTimeUpdate={(e) => {
                setCurrentTime(e.currentTarget.currentTime);
              }}
            />

            {!playing && (
              <button
                type="button"
                className={styles.playOverlay}
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                }}
                aria-label="Play video"
              >
                <span className={styles.playOrbit} aria-hidden="true" />
                <span className={styles.playHalo} aria-hidden="true" />
                <span className={styles.playCore}>
                  <Play size={24} fill="currentColor" strokeWidth={1.5} />
                </span>
              </button>
            )}
          </>
        ) : (
          <img
            src={item.mediaUrl}
            alt={item.title || item.caption || section.title}
            className={styles.lightboxPhoto}
            decoding="async"
          />
        )}
      </div>

      {item.type === "video" && (
        <div className={styles.lightboxControls} onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className={styles.lbMiniBtn}
            onClick={togglePlay}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? (
              <Pause size={14} fill="currentColor" />
            ) : (
              <Play size={14} fill="currentColor" />
            )}
          </button>

          <div className={styles.lbScrubWrap}>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.05}
              value={currentTime}
              aria-label="Seek video"
              className={styles.lbScrubInput}
              style={{ ["--progress" as string]: `${progress}%` }}
              onChange={(e) => {
                const t = Number(e.target.value);
                if (videoRef.current) {
                  videoRef.current.currentTime = t;
                }
                setCurrentTime(t);
              }}
            />
          </div>

          <span className={styles.lbTime}>
            {formatTime(currentTime)}
            {duration > 0 ? ` / ${formatTime(duration)}` : ""}
          </span>

          <button
            type="button"
            className={styles.lbMiniBtn}
            onClick={toggleMute}
            aria-label={muted ? "Unmute" : "Mute"}
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
        </div>
      )}

      <div className={styles.lightboxCaption}>
        <div className={styles.lightboxEyebrow}>
          <MapPin size={12} />
          <span>{section.title}</span>
          {totalItems > 1 && (
            <span className={styles.lightboxCounter}>
              · {itemIndex + 1} / {totalItems}
            </span>
          )}
        </div>
        {item.title && <h4 className={styles.lightboxTitle}>{item.title}</h4>}
        {item.caption && <p className={styles.lightboxDesc}>{item.caption}</p>}
      </div>
    </motion.div>
  );
}

function MediaLightbox({
  section,
  item,
  itemIndex,
  totalItems,
  initialTime,
  onClose,
  onStep,
}: {
  section: LocationSection;
  item: MediaItem;
  itemIndex: number;
  totalItems: number;
  initialTime?: number;
  onClose: () => void;
  onStep: (dir: -1 | 1) => void;
}) {
  // Lock body scroll while lightbox is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft" && totalItems > 1) {
        onStep(-1);
      } else if (e.key === "ArrowRight" && totalItems > 1) {
        onStep(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, onStep, totalItems]);

  return (
    <motion.div
      className={styles.lightbox}
      role="dialog"
      aria-modal="true"
      aria-label={item.title || `${section.title} media viewer`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease }}
      onClick={onClose}
    >
      <LightboxStage
        key={item.id}
        section={section}
        item={item}
        itemIndex={itemIndex}
        totalItems={totalItems}
        initialTime={initialTime}
      />

      <button
        type="button"
        className={cx(styles.lbButton, styles.lbClose)}
        onClick={onClose}
        aria-label="Close fullscreen"
        autoFocus
      >
        <X size={20} />
      </button>

      {totalItems > 1 && (
        <>
          <button
            type="button"
            className={cx(styles.lbButton, styles.lbPrev)}
            onClick={(e) => {
              e.stopPropagation();
              onStep(-1);
            }}
            aria-label="Previous story"
          >
            <ChevronLeft size={22} />
          </button>
          <button
            type="button"
            className={cx(styles.lbButton, styles.lbNext)}
            onClick={(e) => {
              e.stopPropagation();
              onStep(1);
            }}
            aria-label="Next story"
          >
            <ChevronRight size={22} />
          </button>
        </>
      )}
    </motion.div>
  );
}

function ReorderSectionsModal({
  sections,
  onCancel,
  onConfirm,
}: {
  sections: LocationSection[];
  onCancel: () => void;
  onConfirm: (nextOrder: LocationSection[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState<LocationSection[]>(sections);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; side: "before" | "after" } | null>(
    null
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel, saving]);

  const moveItem = (sourceId: string, targetId: string, side: "before" | "after") => {
    if (sourceId === targetId) return;
    setDraft((prev) => {
      const fromIdx = prev.findIndex((s) => s.id === sourceId);
      if (fromIdx < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      const targetIdx = next.findIndex((s) => s.id === targetId);
      if (targetIdx < 0) return prev;
      const insertAt = side === "after" ? targetIdx + 1 : targetIdx;
      next.splice(insertAt, 0, moved);
      return next;
    });
  };

  const stepItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.length) return;
    setDraft((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  return (
    <motion.div
      className={styles.reorderBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label="Reorder location sections"
      data-admin-ui="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease }}
      onClick={() => !saving && onCancel()}
    >
      <motion.div
        className={styles.reorderModal}
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.24, ease }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.reorderHeader}>
          <div>
            <h4>Reorder sections</h4>
            <p>Drag destinations into order, then click OK to apply.</p>
          </div>
          <button
            type="button"
            className={styles.reorderCloseBtn}
            onClick={onCancel}
            disabled={saving}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <ul className={styles.reorderList}>
          {draft.map((sec, idx) => {
            const isDragging = draggedId === sec.id;
            const dropSide = dropTarget?.id === sec.id ? dropTarget.side : null;
            return (
              <li
                key={sec.id}
                className={cx(
                  styles.reorderRow,
                  isDragging && styles.reorderRowDragging,
                  dropSide === "before" && styles.reorderRowBefore,
                  dropSide === "after" && styles.reorderRowAfter
                )}
                draggable={!saving}
                onDragStart={(e) => {
                  setDraggedId(sec.id);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", sec.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDropTarget(null);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!draggedId || draggedId === sec.id) {
                    if (dropTarget?.id === sec.id) setDropTarget(null);
                    return;
                  }
                  const rect = e.currentTarget.getBoundingClientRect();
                  const side: "before" | "after" =
                    e.clientY < rect.top + rect.height / 2 ? "before" : "after";
                  if (dropTarget?.id !== sec.id || dropTarget.side !== side) {
                    setDropTarget({ id: sec.id, side });
                  }
                }}
                onDragLeave={(e) => {
                  if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                  if (dropTarget?.id === sec.id) setDropTarget(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId = draggedId || e.dataTransfer.getData("text/plain");
                  const rect = e.currentTarget.getBoundingClientRect();
                  const side: "before" | "after" =
                    e.clientY < rect.top + rect.height / 2 ? "before" : "after";
                  setDraggedId(null);
                  setDropTarget(null);
                  if (sourceId && sourceId !== sec.id) {
                    moveItem(sourceId, sec.id, side);
                  }
                }}
              >
                <span className={styles.reorderGrip} aria-hidden="true">
                  <GripVertical size={15} />
                </span>
                <span className={styles.reorderIdx}>{String(idx + 1).padStart(2, "0")}</span>
                <div className={styles.reorderInfo}>
                  <strong>{sec.title}</strong>
                  <span>
                    {sec.items.length} {sec.items.length === 1 ? "story" : "stories"}
                    {!sec.visible ? " · Hidden" : ""}
                  </span>
                </div>
                <div className={styles.reorderArrows}>
                  <button
                    type="button"
                    className={styles.ctrlBtn}
                    disabled={idx === 0 || saving}
                    onClick={() => stepItem(idx, -1)}
                    aria-label="Move up"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    className={styles.ctrlBtn}
                    disabled={idx === draft.length - 1 || saving}
                    onClick={() => stepItem(idx, 1)}
                    aria-label="Move down"
                  >
                    <ArrowDown size={12} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <div className={styles.reorderFooter}>
          <button type="button" className={styles.smallGhost} onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button
            type="button"
            className={styles.smallPrimary}
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await onConfirm(draft);
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? "Saving…" : "OK"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function MediaCard({
  item,
  index,
  total,
  sections,
  editMode,
  busyId,
  isActiveVideo,
  isDragging,
  dropSide,
  isDraggingAnyCard,
  revealGroup,
  photoOrder,
  onSetActiveVideo,
  onExpand,
  onReplace,
  onMoveStep,
  onMoveSection,
  onToggleVisible,
  onSaveCaption,
  onDelete,
  onCardDragStart,
  onCardDragEnd,
  onCardDragOver,
  onCardDropOnCard,
}: {
  item: MediaItem;
  index: number;
  total: number;
  sections: LocationSection[];
  editMode: boolean;
  busyId: string | null;
  isActiveVideo: boolean;
  isDragging: boolean;
  dropSide: "before" | "after" | null;
  isDraggingAnyCard: boolean;
  revealGroup?: RevealGroup;
  photoOrder?: number;
  onSetActiveVideo: (id: string | null) => void;
  onExpand: (item: MediaItem, opts?: { currentTime?: number }) => void;
  onReplace: (id: string, file: File) => void;
  onMoveStep: (sectionId: string, index: number, dir: -1 | 1) => void;
  onMoveSection: (id: string, targetSectionId: string) => void;
  onToggleVisible: (item: MediaItem) => void;
  onSaveCaption: (id: string, title: string, caption: string) => void;
  onDelete: (id: string) => void;
  onCardDragStart: (sectionId: string, mediaId: string) => void;
  onCardDragEnd: () => void;
  onCardDragOver: (targetMediaId: string, side: "before" | "after" | null) => void;
  onCardDropOnCard: (
    targetSectionId: string,
    targetMediaId: string,
    files: FileList | null,
    side: "before" | "after"
  ) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [warmed, setWarmed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [editingMeta, setEditingMeta] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [titleDraft, setTitleDraft] = useState(item.title);
  const [captionDraft, setCaptionDraft] = useState(item.caption);
  const [dropActive, setDropActive] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      setMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);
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

  const warmVideo = () => {
    if (item.type !== "video" || warmed) return;
    setWarmed(true);
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (item.type !== "video" || !el) return;
    if (el.paused) {
      onSetActiveVideo(item.id);
      setPlaying(true);
      if (el.readyState < 3) setBuffering(true);
      el.muted = muted;
      el.play().catch(() => {
        // Fallback to muted if the browser blocks unmuted playback
        el.muted = true;
        setMuted(true);
        el.play().catch(() => {
          setPlaying(false);
          setBuffering(false);
        });
      });
    } else {
      el.pause();
      setPlaying(false);
      setBuffering(false);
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

  const handleExpand = () => {
    let currentTime = 0;
    if (item.type === "video" && videoRef.current) {
      currentTime = videoRef.current.currentTime || 0;
      if (!videoRef.current.paused) {
        videoRef.current.pause();
        setPlaying(false);
      }
      if (isActiveVideo) onSetActiveVideo(null);
    }
    onExpand(item, { currentTime });
  };

  const hasMeta = Boolean(item.title || item.caption);

  return (
    <article
      className={cx(
        styles.card,
        playing && styles.cardPlaying,
        !item.visible && styles.cardHidden,
        editMode && styles.cardEditable,
        isDragging && styles.cardDragging,
        dropSide === "before" && styles.cardDropBefore,
        dropSide === "after" && styles.cardDropAfter,
        dropActive && styles.cardDropActive
      )}
      onPointerEnter={warmVideo}
      onFocus={warmVideo}
      draggable={editMode && !isBusy}
      onDragStart={(e) => {
        if (!editMode || isBusy) return;
        setMenuOpen(false);
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", item.id);
        onCardDragStart(item.sectionId, item.id);
      }}
      onDragEnd={() => {
        setDropActive(false);
        onCardDragEnd();
      }}
      onDragOver={(e) => {
        if (!editMode) return;
        e.preventDefault();
        if (isDraggingAnyCard) {
          e.stopPropagation();
          e.dataTransfer.dropEffect = "move";
          if (isDragging) {
            onCardDragOver(item.id, null);
            return;
          }
          const rect = e.currentTarget.getBoundingClientRect();
          const side: "before" | "after" =
            e.clientX < rect.left + rect.width / 2 ? "before" : "after";
          onCardDragOver(item.id, side);
        } else if (e.dataTransfer.types.includes("Files")) {
          e.stopPropagation();
          e.dataTransfer.dropEffect = "copy";
          setDropActive(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setDropActive(false);
        if (isDraggingAnyCard) onCardDragOver(item.id, null);
      }}
      onDrop={(e) => {
        if (!editMode) return;
        e.preventDefault();
        e.stopPropagation();
        setDropActive(false);
        const rect = e.currentTarget.getBoundingClientRect();
        const side: "before" | "after" =
          e.clientX < rect.left + rect.width / 2 ? "before" : "after";
        const files = e.dataTransfer.files?.length ? e.dataTransfer.files : null;
        onCardDropOnCard(item.sectionId, item.id, files, side);
      }}
    >
      <div className={styles.phoneFrame}>
        <span className={styles.phoneBtnLeftTop} aria-hidden="true" />
        <span className={styles.phoneBtnLeftMid} aria-hidden="true" />
        <span className={styles.phoneBtnLeftBot} aria-hidden="true" />
        <span className={styles.phoneBtnRight} aria-hidden="true" />

        <div
          className={styles.mediaFrame}
          onClick={!editMode ? (item.type === "video" ? togglePlay : handleExpand) : undefined}
        >
          <div className={styles.dynamicIsland} aria-hidden="true">
            <span className={styles.islandCamera} />
          </div>

          {item.type === "video" ? (
            <>
              <video
                ref={videoRef}
                src={item.mediaUrl}
                poster={item.posterUrl || undefined}
                preload={warmed ? "auto" : "metadata"}
                playsInline
                loop
                muted={muted}
                draggable={false}
                className={styles.media}
                onClick={editMode ? togglePlay : undefined}
                onTimeUpdate={handleTimeUpdate}
                onPlaying={() => setBuffering(false)}
                onCanPlay={() => setBuffering(false)}
                onWaiting={() => setBuffering(true)}
                onPause={() => setBuffering(false)}
                onEnded={() => {
                  setPlaying(false);
                  setBuffering(false);
                  setProgress(0);
                }}
              />
              <span className={styles.playingBadge} aria-hidden={!playing}>
                {buffering ? (
                  <>
                    <Loader2 size={11} className={styles.spin} />
                    Loading…
                  </>
                ) : (
                  <>
                    <span className={styles.playingDot} />
                    Playing
                  </>
                )}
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
                <span className={styles.playOrbit} aria-hidden="true" />
                <span className={styles.playHalo} aria-hidden="true" />
                <span className={styles.playCore}>
                  <Play size={22} fill="currentColor" strokeWidth={1.5} />
                </span>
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
                draggable={false}
                onLoad={onImgLoad}
                onError={onImgError}
                className={cx(styles.media, imgClassName)}
              />
              <PhotoLoaderVeil loaded={imgLoaded} tone="dark" />
            </>
          )}

          {editMode ? (
            <>
              <div className={styles.editTopLeft} data-admin-ui="true">
                <span className={styles.dragPill} title="Drag to reorder" aria-hidden="true">
                  <GripVertical size={11} />
                  <span>{index + 1}</span>
                </span>
                {!item.visible && <span className={styles.draftBadge}>Hidden</span>}
              </div>

              <div
                ref={menuRef}
                className={styles.editTopRight}
                data-admin-ui="true"
                onClick={(e) => e.stopPropagation()}
              >
                <div className={styles.editPill}>
                  <button
                    type="button"
                    className={styles.editPillBtn}
                    onClick={handleExpand}
                    aria-label="Expand fullscreen"
                    title="Fullscreen"
                  >
                    <Maximize2 size={12} />
                  </button>
                  <button
                    type="button"
                    className={cx(styles.editPillBtn, editingMeta && styles.editPillBtnActive)}
                    disabled={isBusy}
                    onClick={() => {
                      setMenuOpen(false);
                      setTitleDraft(item.title);
                      setCaptionDraft(item.caption);
                      setEditingMeta((v) => !v);
                    }}
                    aria-label="Edit title & caption"
                    title="Edit title & caption"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    className={cx(styles.editPillBtn, menuOpen && styles.editPillBtnActive)}
                    disabled={isBusy}
                    onClick={() => setMenuOpen((v) => !v)}
                    aria-label="More actions"
                    aria-expanded={menuOpen}
                    title="More actions"
                  >
                    <MoreHorizontal size={13} />
                  </button>
                </div>

                {menuOpen && (
                  <div className={styles.cardMenu} role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      className={styles.cardMenuItem}
                      onClick={() => {
                        setMenuOpen(false);
                        replaceInputRef.current?.click();
                      }}
                    >
                      <RefreshCw size={13} />
                      <span>Replace media</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className={styles.cardMenuItem}
                      onClick={() => {
                        setMenuOpen(false);
                        onToggleVisible(item);
                      }}
                    >
                      {item.visible ? <EyeOff size={13} /> : <Eye size={13} />}
                      <span>{item.visible ? "Hide story" : "Show story"}</span>
                    </button>
                    {total > 1 && (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          className={styles.cardMenuItem}
                          disabled={index === 0}
                          onClick={() => {
                            setMenuOpen(false);
                            onMoveStep(item.sectionId, index, -1);
                          }}
                        >
                          <ArrowLeft size={13} />
                          <span>Move left</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className={styles.cardMenuItem}
                          disabled={index === total - 1}
                          onClick={() => {
                            setMenuOpen(false);
                            onMoveStep(item.sectionId, index, 1);
                          }}
                        >
                          <ArrowRight size={13} />
                          <span>Move right</span>
                        </button>
                      </>
                    )}
                    {sections.length > 1 && (
                      <>
                        <div className={styles.cardMenuDivider} role="separator" />
                        <div className={styles.cardMenuLabel}>Move to destination</div>
                        {sections
                          .filter((s) => s.id !== item.sectionId)
                          .map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              role="menuitem"
                              className={styles.cardMenuItem}
                              onClick={() => {
                                setMenuOpen(false);
                                onMoveSection(item.id, s.id);
                              }}
                            >
                              <MapPin size={12} />
                              <span>{s.title}</span>
                            </button>
                          ))}
                      </>
                    )}
                    <div className={styles.cardMenuDivider} role="separator" />
                    <button
                      type="button"
                      role="menuitem"
                      className={cx(styles.cardMenuItem, styles.cardMenuDanger)}
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete(item.id);
                      }}
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>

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
            </>
          ) : (
            <button
              type="button"
              className={styles.expandBtn}
              onClick={(e) => {
                e.stopPropagation();
                handleExpand();
              }}
              aria-label={`Expand ${item.title || (item.type === "video" ? "video" : "photo")} to fullscreen`}
              title="Expand fullscreen"
            >
              <Maximize2 size={13} />
            </button>
          )}

          {hasMeta && (
            <div className={styles.cardMeta}>
              <span className={styles.metaRule} aria-hidden />
              {item.title && <h4>{item.title}</h4>}
              {item.caption && <p>{item.caption}</p>}
            </div>
          )}

          {isBusy && (
            <div className={styles.busyOverlay}>
              <Loader2 size={22} className={styles.spin} />
              <span>Updating…</span>
            </div>
          )}

          <div className={styles.homeIndicator} aria-hidden="true" />
        </div>
      </div>

      {editMode && editingMeta && (
        <form
          className={styles.cardControls}
          data-admin-ui="true"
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
            autoFocus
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
    </article>
  );
}

function SectionMediaCards({
  items,
  sections,
  editMode,
  busyId,
  activeVideoId,
  draggedMediaId,
  dropTarget,
  onSetActiveVideo,
  onExpand,
  onReplace,
  onMoveStep,
  onMoveSection,
  onToggleVisible,
  onSaveCaption,
  onDelete,
  onCardDragStart,
  onCardDragEnd,
  onCardDragOver,
  onCardDropOnCard,
}: {
  items: MediaItem[];
  sections: LocationSection[];
  editMode: boolean;
  busyId: string | null;
  activeVideoId: string | null;
  draggedMediaId: string | null;
  dropTarget: { id: string; side: "before" | "after" } | null;
  onSetActiveVideo: (id: string | null) => void;
  onExpand: (item: MediaItem, opts?: { currentTime?: number }) => void;
  onReplace: (id: string, file: File) => void;
  onMoveStep: (sectionId: string, index: number, dir: -1 | 1) => void;
  onMoveSection: (id: string, targetSectionId: string) => void;
  onToggleVisible: (item: MediaItem) => void;
  onSaveCaption: (id: string, title: string, caption: string) => void;
  onDelete: (id: string) => void;
  onCardDragStart: (sectionId: string, mediaId: string) => void;
  onCardDragEnd: () => void;
  onCardDragOver: (targetMediaId: string, side: "before" | "after" | null) => void;
  onCardDropOnCard: (
    targetSectionId: string,
    targetMediaId: string,
    files: FileList | null,
    side: "before" | "after"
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
            isDragging={draggedMediaId === item.id}
            dropSide={dropTarget?.id === item.id ? dropTarget.side : null}
            isDraggingAnyCard={draggedMediaId !== null}
            revealGroup={rowReveal}
            photoOrder={photoOrder}
            onSetActiveVideo={onSetActiveVideo}
            onExpand={onExpand}
            onReplace={onReplace}
            onMoveStep={onMoveStep}
            onMoveSection={onMoveSection}
            onToggleVisible={onToggleVisible}
            onSaveCaption={onSaveCaption}
            onDelete={onDelete}
            onCardDragStart={onCardDragStart}
            onCardDragEnd={onCardDragEnd}
            onCardDragOver={onCardDragOver}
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
  const [lightbox, setLightbox] = useState<{
    sectionId: string;
    itemId: string;
    initialTime?: number;
  } | null>(null);
  const [uploadingSectionId, setUploadingSectionId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add new section state
  const [addingSection, setAddingSection] = useState(false);
  const [reorderingSections, setReorderingSections] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");

  // Inline section rename state
  const [renamingSectionId, setRenamingSectionId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [renameSubtitle, setRenameSubtitle] = useState("");

  // Drag state
  const dragMediaRef = useRef<{ sectionId: string; mediaId: string } | null>(null);
  const [draggedMediaId, setDraggedMediaId] = useState<string | null>(null);
  const [dropCardTarget, setDropCardTarget] = useState<{
    id: string;
    side: "before" | "after";
  } | null>(null);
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
    files: FileList | null,
    side: "before" | "after"
  ) => {
    setDraggedMediaId(null);
    setDropCardTarget(null);
    setDropTrackId(null);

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
      const insertAt = targetIdx < 0 ? next.length : side === "after" ? targetIdx + 1 : targetIdx;
      next.splice(insertAt, 0, movingItem);

      if (next.every((m, idx) => m.id === sourceSec.items[idx]?.id)) return;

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
      const insertAt =
        targetIdx < 0 ? nextTarget.length : side === "after" ? targetIdx + 1 : targetIdx;
      nextTarget.splice(insertAt, 0, {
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

  const handleExpand = useCallback((item: MediaItem, opts?: { currentTime?: number }) => {
    setActiveVideoId(null);
    setLightbox({
      sectionId: item.sectionId,
      itemId: item.id,
      initialTime: opts?.currentTime,
    });
  }, []);

  const stepLightbox = useCallback(
    (dir: -1 | 1) => {
      setLightbox((prev) => {
        if (!prev) return null;
        const sec = sections.find((s) => s.id === prev.sectionId);
        if (!sec || sec.items.length <= 1) return prev;
        const idx = sec.items.findIndex((i) => i.id === prev.itemId);
        if (idx < 0) return prev;
        const nextIdx = (idx + dir + sec.items.length) % sec.items.length;
        return {
          sectionId: prev.sectionId,
          itemId: sec.items[nextIdx].id,
          initialTime: 0,
        };
      });
    },
    [sections]
  );

  const closeLightbox = useCallback(() => setLightbox(null), []);

  const lightboxSection = lightbox
    ? (sections.find((s) => s.id === lightbox.sectionId) ?? null)
    : null;
  const lightboxItemIndex =
    lightboxSection && lightbox
      ? lightboxSection.items.findIndex((i) => i.id === lightbox.itemId)
      : -1;
  const lightboxItem =
    lightboxSection && lightboxItemIndex >= 0 ? lightboxSection.items[lightboxItemIndex] : null;

  const lightboxPortal =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {lightboxSection && lightboxItem && (
              <MediaLightbox
                section={lightboxSection}
                item={lightboxItem}
                itemIndex={lightboxItemIndex}
                totalItems={lightboxSection.items.length}
                initialTime={lightbox?.initialTime}
                onClose={closeLightbox}
                onStep={stepLightbox}
              />
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  const reorderModalPortal =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {reorderingSections && (
              <ReorderSectionsModal
                sections={sections}
                onCancel={() => setReorderingSections(false)}
                onConfirm={async (nextOrder) => {
                  setSections(nextOrder);
                  await reorderContent({
                    sections: nextOrder.map((s, pos) => ({ id: s.id, position: pos })),
                  });
                  setReorderingSections(false);
                }}
              />
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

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
          <div className={styles.headAdminBtns} data-admin-ui="true">
            {sections.length > 1 && (
              <button
                type="button"
                className={styles.reorderSectionBtn}
                onClick={() => setReorderingSections(true)}
              >
                <ArrowUpDown size={14} />
                <span>Reorder sections</span>
              </button>
            )}
            <button
              type="button"
              className={styles.addSectionBtn}
              onClick={() => setAddingSection((v) => !v)}
            >
              <Plus size={15} />
              <span>Add location section</span>
            </button>
          </div>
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
                  const dragged = dragMediaRef.current;
                  if (dragged) {
                    if (dragged.sectionId !== section.id) {
                      setDropTrackId(section.id);
                    }
                  } else if (e.dataTransfer.types.includes("Files")) {
                    setDropTrackId(section.id);
                  }
                }}
                onDragLeave={(e) => {
                  if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                  setDropTrackId(null);
                }}
                onDrop={(e) => {
                  if (!editMode) return;
                  e.preventDefault();
                  setDropTrackId(null);
                  setDropCardTarget(null);
                  if (e.dataTransfer.files?.length) {
                    handleUploadFiles(section.id, e.dataTransfer.files);
                    return;
                  }
                  const dragged = dragMediaRef.current;
                  if (dragged && dragged.sectionId !== section.id) {
                    dragMediaRef.current = null;
                    setDraggedMediaId(null);
                    handleMoveSection(dragged.mediaId, section.id);
                  }
                }}
              >
                <SectionMediaCards
                  items={section.items}
                  sections={sections}
                  editMode={editMode}
                  busyId={busyId}
                  activeVideoId={activeVideoId}
                  draggedMediaId={draggedMediaId}
                  dropTarget={dropCardTarget}
                  onSetActiveVideo={setActiveVideoId}
                  onExpand={handleExpand}
                  onReplace={handleReplace}
                  onMoveStep={handleMoveCardStep}
                  onMoveSection={handleMoveSection}
                  onToggleVisible={handleToggleVisible}
                  onSaveCaption={handleSaveCaption}
                  onDelete={handleDeleteMedia}
                  onCardDragStart={(secId, mediaId) => {
                    dragMediaRef.current = { sectionId: secId, mediaId };
                    setDraggedMediaId(mediaId);
                  }}
                  onCardDragEnd={() => {
                    dragMediaRef.current = null;
                    setDraggedMediaId(null);
                    setDropCardTarget(null);
                    setDropTrackId(null);
                  }}
                  onCardDragOver={(targetId, side) => {
                    if (!side) {
                      setDropCardTarget((prev) => (prev?.id === targetId ? null : prev));
                    } else {
                      setDropCardTarget((prev) =>
                        prev?.id === targetId && prev.side === side ? prev : { id: targetId, side }
                      );
                    }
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
      {lightboxPortal}
      {reorderModalPortal}
    </section>
  );
}
