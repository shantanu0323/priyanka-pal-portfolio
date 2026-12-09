import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Link2,
  Loader2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { useAdmin } from "src/components/admin/AdminContext";
import EditableImage from "src/components/admin/EditableImage";
import EditableText from "src/components/admin/EditableText";
import { useSiteSettings } from "src/components/admin/SiteSettingsContext";
import Button from "src/components/ui/Button/Button";
import Instagram from "src/components/ui/InstagramIcon/InstagramIcon";
import Reveal from "src/components/ui/Reveal/Reveal";
import SectionHeading from "src/components/ui/SectionHeading/SectionHeading";
import { photos, site } from "src/data/site";
import { resetSiteSetting, saveSiteSetting, type ReelSettingsItem } from "src/lib/cms";
import { cx } from "src/lib/cx";
import styles from "./Reels.module.less";

const { reels: staticReels } = site;

type ReelDraft = {
  id: string;
  url: string;
  kind: "reel" | "p";
  title: string;
  brand: string;
  meta: string;
  caption: string;
  defaultPhotoSrc?: string;
  defaultPhotoAlt?: string;
};

function toDrafts(items: ReelSettingsItem[]): ReelDraft[] {
  return items.map((r) => ({
    id: r.id,
    url: r.url,
    kind: r.kind,
    title: r.title,
    brand: r.brand ?? "",
    meta: r.meta ?? "",
    caption: r.caption,
    defaultPhotoSrc: r.defaultPhotoSrc,
    defaultPhotoAlt: r.defaultPhotoAlt,
  }));
}

function normalizeInstagramUrl(raw: string): { url: string; kind: "reel" | "p" } {
  const trimmed = raw.trim();
  if (!trimmed) return { url: site.instagram, kind: "reel" };
  // Allow pasting either a full Instagram URL or just the reel shortcode
  if (!/^https?:\/\//i.test(trimmed)) {
    const cleanCode = trimmed.replace(/^\/+|\/+$/g, "");
    return { url: `https://www.instagram.com/reel/${cleanCode}/`, kind: "reel" };
  }
  const kind: "reel" | "p" = /\/p\//i.test(trimmed) ? "p" : "reel";
  return { url: trimmed, kind };
}

export default function Reels() {
  const { isAdmin, mode, trackSave } = useAdmin();
  const editMode = isAdmin && mode === "edit";
  const { reels, reelsCustomized, refreshSettings } = useSiteSettings();

  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState<ReelDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openEditor = () => {
    setDrafts(toDrafts(reels.items));
    setError(null);
    setEditing(true);
  };

  const updateDraft = (idx: number, patch: Partial<ReelDraft>) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const moveDraft = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= drafts.length) return;
    setDrafts((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const addDraft = () => {
    const id = `custom-${Date.now().toString(36)}`;
    setDrafts((prev) => [
      ...prev,
      {
        id,
        url: site.instagram,
        kind: "reel",
        title: "New Reel",
        brand: "Travel",
        meta: "Reel",
        caption: "Short description of this reel.",
        defaultPhotoSrc: photos.petra.src,
        defaultPhotoAlt: "Reel thumbnail",
      },
    ]);
  };

  const removeDraft = (idx: number) => {
    if (drafts.length <= 1) return;
    setDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleaned: ReelSettingsItem[] = drafts
      .map((d) => {
        const normalized = normalizeInstagramUrl(d.url);
        return {
          id: d.id,
          url: normalized.url,
          kind: d.kind === "p" ? "p" : normalized.kind,
          title: d.title.trim(),
          ...(d.brand.trim() ? { brand: d.brand.trim() } : {}),
          ...(d.meta.trim() ? { meta: d.meta.trim() } : {}),
          caption: d.caption.trim(),
          ...(d.defaultPhotoSrc ? { defaultPhotoSrc: d.defaultPhotoSrc } : {}),
          ...(d.defaultPhotoAlt ? { defaultPhotoAlt: d.defaultPhotoAlt } : {}),
        };
      })
      .filter((r) => r.title);

    if (cleaned.length === 0) {
      setError("Add at least one reel with a title.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await trackSave("Saving reels…", async () => {
        await saveSiteSetting("reels", { items: cleaned });
        await refreshSettings();
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save reels.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (saving) return;
    if (!window.confirm("Reset all reels back to defaults?")) return;
    setSaving(true);
    setError(null);
    try {
      await trackSave("Resetting reels…", async () => {
        await resetSiteSetting("reels");
        await refreshSettings();
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset reels.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="reels" className={styles.reels}>
      <div className={styles.head}>
        <SectionHeading
          eyebrow={staticReels.eyebrow}
          index="03"
          title={staticReels.title}
          description={staticReels.description}
          copyPrefix="reels"
        />
        <div className={styles.headActions}>
          {editMode && !editing && (
            <button
              type="button"
              className={styles.editBtn}
              onClick={openEditor}
              data-admin-ui="true"
            >
              <Pencil size={14} />
              <span>Edit reels &amp; links</span>
            </button>
          )}
          <Reveal className={styles.more}>
            <Button href={staticReels.more.href} external variant="outline" icon={<Instagram />}>
              <EditableText copyKey="reels.more" fallback={staticReels.more.label} />
            </Button>
          </Reveal>
        </div>
      </div>

      {editMode && editing && (
        <div className={styles.editorWrap}>
          <form className={styles.editorCard} onSubmit={handleSave} data-admin-ui="true">
            <div className={styles.editorGrid}>
              {drafts.map((d, idx) => (
                <div key={d.id} className={styles.editorItem}>
                  <div className={styles.editorItemHead}>
                    <strong>Reel #{idx + 1}</strong>
                    <div className={styles.itemBtns}>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        disabled={idx === 0}
                        onClick={() => moveDraft(idx, -1)}
                        aria-label="Move left"
                        title="Move left"
                      >
                        <ArrowLeft size={13} />
                      </button>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        disabled={idx === drafts.length - 1}
                        onClick={() => moveDraft(idx, 1)}
                        aria-label="Move right"
                        title="Move right"
                      >
                        <ArrowRight size={13} />
                      </button>
                      <button
                        type="button"
                        className={cx(styles.iconBtn, styles.dangerBtn)}
                        disabled={drafts.length <= 1}
                        onClick={() => removeDraft(idx)}
                        aria-label="Delete reel"
                        title="Delete reel"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <label className={styles.field}>
                    <span>Instagram Reel / Post URL</span>
                    <input
                      type="text"
                      value={d.url}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateDraft(idx, {
                          url: val,
                          kind: /\/p\//i.test(val) ? "p" : "reel",
                        });
                      }}
                      placeholder="https://www.instagram.com/reel/..."
                      required
                    />
                  </label>

                  <label className={styles.field}>
                    <span>Title</span>
                    <input
                      type="text"
                      value={d.title}
                      onChange={(e) => updateDraft(idx, { title: e.target.value })}
                      placeholder="e.g. Tossakan Berlin"
                      required
                    />
                  </label>

                  <div className={styles.twoCol}>
                    <label className={styles.field}>
                      <span>Category pill</span>
                      <input
                        type="text"
                        value={d.brand}
                        onChange={(e) => updateDraft(idx, { brand: e.target.value })}
                        placeholder="Thai restaurant"
                      />
                    </label>
                    <label className={styles.field}>
                      <span>Stats / meta line</span>
                      <input
                        type="text"
                        value={d.meta}
                        onChange={(e) => updateDraft(idx, { meta: e.target.value })}
                        placeholder="Reel · 11.3K reach"
                      />
                    </label>
                  </div>

                  <label className={styles.field}>
                    <span>Caption</span>
                    <textarea
                      rows={2}
                      value={d.caption}
                      onChange={(e) => updateDraft(idx, { caption: e.target.value })}
                      placeholder="Short description of this reel…"
                    />
                  </label>
                </div>
              ))}
            </div>

            {error && <p className={styles.error}>{error}</p>}

            <div className={styles.editorActions}>
              <div className={styles.editorLeft}>
                <button
                  type="button"
                  className={styles.ghostBtn}
                  disabled={saving}
                  onClick={addDraft}
                >
                  <Plus size={13} />
                  <span>Add reel</span>
                </button>
                {reelsCustomized && (
                  <button
                    type="button"
                    className={cx(styles.ghostBtn, styles.dangerBtn)}
                    disabled={saving}
                    onClick={handleReset}
                  >
                    <RotateCcw size={13} />
                    <span>Reset to defaults</span>
                  </button>
                )}
              </div>
              <div className={styles.editorRight}>
                <button
                  type="button"
                  className={styles.ghostBtn}
                  disabled={saving}
                  onClick={() => setEditing(false)}
                >
                  <X size={13} />
                  <span>Cancel</span>
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={saving}>
                  {saving ? <Loader2 size={14} className={styles.spin} /> : <Save size={14} />}
                  <span>{saving ? "Saving…" : "Save reels"}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <ul className={styles.track}>
        {reels.items.map((r, i) => (
          <Reveal as="li" key={r.id} delay={i * 0.08} className={styles.item}>
            <a
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.card}
              onClick={
                editMode
                  ? (e) => {
                      e.preventDefault();
                      openEditor();
                    }
                  : undefined
              }
            >
              <div className={styles.thumb}>
                <EditableImage
                  slot={`reel.${r.id}`}
                  defaultSrc={r.defaultPhotoSrc || photos.petra.src}
                  defaultAlt={r.defaultPhotoAlt || r.title}
                  label={`Reels · ${r.title}`}
                  aspectRatio="4 / 5"
                  loading="lazy"
                  compact
                  controlsPosition="bottom-right"
                />
                <div className={styles.thumbTop}>
                  {r.brand && <span className={styles.brandPill}>{r.brand}</span>}
                  <span className={styles.arrow} aria-hidden>
                    <ArrowUpRight size={15} />
                  </span>
                </div>
                {r.kind === "reel" && (
                  <span className={styles.reelBadge} aria-hidden>
                    <Play size={11} fill="currentColor" />
                    <span>Reel</span>
                  </span>
                )}
              </div>

              <div className={styles.cardBody}>
                {r.meta && <span className={styles.metaLine}>{r.meta}</span>}
                <h3>{r.title}</h3>
                <p className={styles.caption}>{r.caption}</p>
              </div>

              <div className={styles.cardFooter}>
                {editMode ? (
                  <>
                    <Link2 size={14} />
                    <span>Edit reel &amp; link</span>
                    <Pencil size={13} className={styles.footerArrow} aria-hidden />
                  </>
                ) : (
                  <>
                    <Instagram />
                    <span>{r.kind === "reel" ? "Watch on Instagram" : "View on Instagram"}</span>
                    <ArrowUpRight size={13} className={styles.footerArrow} aria-hidden />
                  </>
                )}
              </div>
            </a>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
