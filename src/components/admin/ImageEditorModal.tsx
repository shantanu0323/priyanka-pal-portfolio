import { Crosshair, Loader2, RefreshCw, RotateCcw, RotateCw, Save, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isImageFile, rotateImageFromUrl } from "src/lib/cms";
import { cx } from "src/lib/cx";
import styles from "./ImageEditorModal.module.less";

export type ImageEditorSaveValues = {
  alt: string;
  focalX: number;
  focalY: number;
  scale: number;
  caption?: string;
  wide?: boolean;
};

type Props = {
  title: string;
  src: string;
  previewSrc?: string;
  aspectRatio?: string;
  initialAlt: string;
  initialFocalX: number;
  initialFocalY: number;
  initialScale: number;
  showCaption?: boolean;
  initialCaption?: string;
  showWideToggle?: boolean;
  initialWide?: boolean;
  canReset?: boolean;
  resetLabel?: string;
  onReplaceFile: (file: File) => Promise<void>;
  onSave: (values: ImageEditorSaveValues) => Promise<void>;
  onReset?: () => Promise<void>;
  onClose: () => void;
};

export default function ImageEditorModal({
  title,
  src,
  previewSrc,
  aspectRatio = "3 / 4",
  initialAlt,
  initialFocalX,
  initialFocalY,
  initialScale,
  showCaption = false,
  initialCaption = "",
  showWideToggle = false,
  initialWide = false,
  canReset = false,
  resetLabel = "Reset to default",
  onReplaceFile,
  onSave,
  onReset,
  onClose,
}: Props) {
  const [alt, setAlt] = useState(initialAlt);
  const [caption, setCaption] = useState(initialCaption);
  const [wide, setWide] = useState(initialWide);
  const [focalX, setFocalX] = useState(initialFocalX);
  const [focalY, setFocalY] = useState(initialFocalY);
  const [scale, setScale] = useState(initialScale);
  const [rotation, setRotation] = useState(0);
  const [saving, setSaving] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [draggingFocal, setDraggingFocal] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.body.classList.add("no-scroll");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving && !replacing && !resetting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.classList.remove("no-scroll");
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, saving, replacing, resetting]);

  const updateFocalFromPointer = (clientX: number, clientY: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const x = Math.round(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)));
    setFocalX(x);
    setFocalY(y);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!isImageFile(file)) {
      setError("Please choose an image file (JPG, PNG, WebP, HEIC, etc.).");
      return;
    }
    setError(null);
    setReplacing(true);
    try {
      await onReplaceFile(file);
      setRotation(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not replace image.");
    } finally {
      setReplacing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || replacing || resetting) return;
    setError(null);
    setSaving(true);
    try {
      if (rotation !== 0) {
        const rotatedFile = await rotateImageFromUrl(src, rotation);
        await onReplaceFile(rotatedFile);
      }
      await onSave({
        alt,
        focalX,
        focalY,
        scale,
        ...(showCaption ? { caption } : {}),
        ...(showWideToggle ? { wide } : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!onReset || resetting) return;
    if (!window.confirm("Revert this image back to its original default?")) return;
    setError(null);
    setResetting(true);
    try {
      await onReset();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset image.");
    } finally {
      setResetting(false);
    }
  };

  const effectiveAspect = showWideToggle ? (wide ? "4 / 3" : "3 / 4") : aspectRatio;

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className={styles.backdrop}
      data-admin-ui="true"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${title}`}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !saving && !replacing && !resetting) {
          onClose();
        }
      }}
    >
      <form className={styles.modal} onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}>
        <div className={styles.head}>
          <h3>{title}</h3>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close editor"
          >
            <X size={16} />
          </button>
        </div>

        <div className={styles.previewWrap}>
          <div
            ref={frameRef}
            className={cx(styles.previewFrame, dropActive && styles.previewDropActive)}
            style={{ aspectRatio: effectiveAspect }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingFocal(true);
              updateFocalFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingFocal) return;
              updateFocalFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => setDraggingFocal(false)}
            onPointerCancel={() => setDraggingFocal(false)}
            onDragOver={(e) => {
              e.preventDefault();
              setDropActive(true);
            }}
            onDragLeave={() => setDropActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDropActive(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
          >
            <img
              src={previewSrc || src}
              alt={alt}
              style={{
                objectPosition: `${focalX}% ${focalY}%`,
                transform:
                  [
                    scale !== 1 ? `scale(${scale})` : "",
                    rotation !== 0 ? `rotate(${rotation}deg)` : "",
                  ]
                    .filter(Boolean)
                    .join(" ") || undefined,
                transformOrigin: `${focalX}% ${focalY}%`,
              }}
            />
            <span
              className={styles.crosshair}
              style={{ left: `${focalX}%`, top: `${focalY}%` }}
              aria-hidden="true"
            />
          </div>
          <p className={styles.hint}>
            Click or drag on the photo to set focal point · Drop a file here to replace
          </p>
        </div>

        <div className={styles.quickRow}>
          <label className={styles.replaceLabel}>
            <input
              type="file"
              accept="image/*"
              hidden
              disabled={replacing}
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {replacing ? <Loader2 size={14} className={styles.spin} /> : <RefreshCw size={14} />}
            <span>{replacing ? "Uploading…" : "Replace image"}</span>
          </label>

          <button
            type="button"
            className={styles.ghostBtn}
            disabled={saving || replacing}
            onClick={() => setRotation((r) => (r + 270) % 360)}
            title="Rotate 90° left"
          >
            <RotateCcw size={13} />
            <span>Rotate left</span>
          </button>

          <button
            type="button"
            className={styles.ghostBtn}
            disabled={saving || replacing}
            onClick={() => setRotation((r) => (r + 90) % 360)}
            title="Rotate 90° right"
          >
            <RotateCw size={13} />
            <span>Rotate right</span>
          </button>

          <button
            type="button"
            className={styles.ghostBtn}
            onClick={() => {
              setFocalX(50);
              setFocalY(50);
              setScale(1);
              setRotation(0);
            }}
          >
            <Crosshair size={13} />
            <span>Center framing</span>
          </button>
        </div>

        <div className={styles.controls}>
          <div className={styles.sliderRow}>
            <div className={styles.sliderLabel}>
              <span>Zoom</span>
              <strong>{scale.toFixed(2)}×</strong>
            </div>
            <input
              type="range"
              className={styles.range}
              min={1}
              max={2.2}
              step={0.05}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
            />
          </div>

          {showCaption && (
            <label className={styles.field}>
              <span>Caption</span>
              <input
                type="text"
                value={caption}
                placeholder="e.g. Petra, Jordan"
                onChange={(e) => setCaption(e.target.value)}
              />
            </label>
          )}

          {showWideToggle && (
            <label className={styles.toggleRow}>
              <span>Wide landscape frame (4:3)</span>
              <input type="checkbox" checked={wide} onChange={(e) => setWide(e.target.checked)} />
            </label>
          )}

          <label className={styles.field}>
            <span>Alt text (accessibility)</span>
            <input
              type="text"
              value={alt}
              placeholder="Describe what's in the photo"
              onChange={(e) => setAlt(e.target.value)}
            />
          </label>
        </div>

        {error && <p className={styles.error}>{error}</p>}

        <div className={styles.footer}>
          {canReset && onReset && (
            <button
              type="button"
              className={cx(styles.ghostBtn, styles.dangerBtn)}
              disabled={resetting || saving || replacing}
              onClick={handleReset}
            >
              {resetting ? <Loader2 size={13} className={styles.spin} /> : <RotateCcw size={13} />}
              <span>{resetLabel}</span>
            </button>
          )}
          <div className={styles.footerRight}>
            <button
              type="button"
              className={styles.ghostBtn}
              disabled={saving || replacing || resetting}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.primaryBtn}
              disabled={saving || replacing || resetting}
            >
              {saving ? <Loader2 size={14} className={styles.spin} /> : <Save size={14} />}
              <span>{saving ? "Saving…" : "Save"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body
  );
}
