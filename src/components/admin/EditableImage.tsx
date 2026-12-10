import { Loader2, Pencil, RefreshCw } from "lucide-react";
import { useRef, useState, type CSSProperties } from "react";
import {
  PhotoLoaderVeil,
  useImageLoaded,
  type RevealGroup,
} from "src/components/ui/PhotoLoader/PhotoLoader";
import { isImageFile, replaceSiteImage, resetSiteImage, updateSiteImage } from "src/lib/cms";
import { cx } from "src/lib/cx";
import { useAdmin } from "./AdminContext";
import styles from "./EditableImage.module.less";
import ImageEditorModal, { type ImageEditorSaveValues } from "./ImageEditorModal";
import { useSiteImages } from "./SiteImagesContext";

type Props = {
  slot: string;
  defaultSrc: string;
  defaultAlt: string;
  label: string;
  aspectRatio?: string;
  className?: string;
  loading?: "lazy" | "eager";
  fetchPriority?: "high" | "low" | "auto";
  compact?: boolean;
  controlsPosition?: "top-right" | "top-left" | "bottom-right" | "center";
  loaderTone?: "light" | "dark";
  loaderBehindOverlay?: boolean;
  revealGroup?: RevealGroup;
  revealOrder?: number;
};

export default function EditableImage({
  slot,
  defaultSrc,
  defaultAlt,
  label,
  aspectRatio = "3 / 4",
  className,
  loading,
  fetchPriority,
  compact = false,
  controlsPosition = "top-right",
  loaderTone = "light",
  loaderBehindOverlay = false,
  revealGroup,
  revealOrder = 0,
}: Props) {
  const { isAdmin, mode, trackSave } = useAdmin();
  const { resolveSlot, refreshImages } = useSiteImages();
  const editMode = isAdmin && mode === "edit";

  const resolved = resolveSlot(slot, defaultSrc, defaultAlt);
  const { imgRef, loaded, onLoad, onError, imgClassName } = useImageLoaded(resolved.src, {
    group: revealGroup,
    order: revealOrder,
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);

  const imgStyle: CSSProperties = {
    objectPosition: `${resolved.focalX}% ${resolved.focalY}%`,
    ...(resolved.scale !== 1
      ? {
          transform: `scale(${resolved.scale})`,
          transformOrigin: `${resolved.focalX}% ${resolved.focalY}%`,
        }
      : {}),
  };

  const handleReplace = async (file: File) => {
    if (!isImageFile(file)) return;
    setBusy(true);
    try {
      await trackSave(`Uploading ${label}…`, async () => {
        await replaceSiteImage(slot, file);
        await refreshImages();
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (values: ImageEditorSaveValues) => {
    await trackSave(`Saving ${label}…`, async () => {
      await updateSiteImage(slot, {
        alt: values.alt,
        focalX: values.focalX,
        focalY: values.focalY,
        scale: values.scale,
      });
      await refreshImages();
    });
  };

  const handleReset = async () => {
    await trackSave(`Resetting ${label}…`, async () => {
      await resetSiteImage(slot);
      await refreshImages();
    });
  };

  const stop = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <>
      <img
        ref={imgRef}
        src={resolved.src}
        alt={resolved.alt}
        className={cx(className, imgClassName)}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
        draggable={false}
        onLoad={onLoad}
        onError={onError}
        style={imgStyle}
      />
      <PhotoLoaderVeil loaded={loaded} tone={loaderTone} behindOverlay={loaderBehindOverlay} />

      {editMode && (
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleReplace(file);
              e.target.value = "";
            }}
          />

          <div
            className={cx(
              styles.overlay,
              controlsPosition === "top-left" && styles.posTopLeft,
              controlsPosition === "bottom-right" && styles.posBottomRight,
              controlsPosition === "center" && styles.posCenter,
              compact && styles.compact,
              dropActive && styles.dropActive
            )}
            data-admin-ui="true"
            onClick={stop}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes("Files")) return;
              e.preventDefault();
              e.stopPropagation();
              setDropActive(true);
            }}
            onDragLeave={() => setDropActive(false)}
            onDrop={(e) => {
              const file = e.dataTransfer.files?.[0];
              if (!file) return;
              e.preventDefault();
              e.stopPropagation();
              setDropActive(false);
              handleReplace(file);
            }}
          >
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.btn}
                disabled={busy}
                onClick={(e) => {
                  stop(e);
                  fileInputRef.current?.click();
                }}
                title={`Replace ${label} (or drop image)`}
                aria-label={`Replace ${label}`}
              >
                <RefreshCw size={13} />
                {!compact && <span>Replace</span>}
              </button>
              <button
                type="button"
                className={styles.btn}
                disabled={busy}
                onClick={(e) => {
                  stop(e);
                  setEditorOpen(true);
                }}
                title={`Edit framing & alt text for ${label}`}
                aria-label={`Edit ${label}`}
              >
                <Pencil size={13} />
                {!compact && <span>Edit</span>}
              </button>
            </div>

            {busy && (
              <div className={styles.busy}>
                <Loader2 size={20} className={styles.spin} />
                <span>Uploading…</span>
              </div>
            )}
          </div>
        </>
      )}

      {editorOpen && (
        <ImageEditorModal
          title={label}
          src={resolved.src}
          aspectRatio={aspectRatio}
          initialAlt={resolved.alt}
          initialFocalX={resolved.focalX}
          initialFocalY={resolved.focalY}
          initialScale={resolved.scale}
          canReset={resolved.isCustom}
          onReplaceFile={handleReplace}
          onSave={handleSave}
          onReset={handleReset}
          onClose={() => setEditorOpen(false)}
        />
      )}
    </>
  );
}
