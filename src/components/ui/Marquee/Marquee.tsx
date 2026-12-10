import { Plus, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAdmin } from "src/components/admin/AdminContext";
import { useSiteSettings } from "src/components/admin/SiteSettingsContext";
import { cx } from "src/lib/cx";
import styles from "./Marquee.module.less";

type Props = {
  items: string[];
  reverse?: boolean;
  className?: string;
};

const MARQUEE_PX_PER_SEC = 36;

export default function Marquee({ items, reverse = false, className }: Props) {
  const { isAdmin, mode, trackSave } = useAdmin();
  const { marqueeItems, saveMarqueeItems, getCopy } = useSiteSettings();
  const editMode = isAdmin && mode === "edit";
  const firstRowRef = useRef<HTMLUListElement | null>(null);
  const [durationSec, setDurationSec] = useState(58);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [newDraft, setNewDraft] = useState("");

  // Preserve any legacy copy overrides if marquee list hasn't been customized yet
  const activeItems =
    marqueeItems ?? items.map((fallback, idx) => getCopy(`marquee.${idx}`, fallback));

  useEffect(() => {
    const el = firstRowRef.current;
    if (!el) return;
    const update = () => {
      const width = el.scrollWidth;
      if (width > 0) {
        setDurationSec(Math.max(12, width / MARQUEE_PX_PER_SEC));
      }
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeItems.length]);

  const commitEdit = async (idx: number) => {
    const val = editDraft.trim();
    setEditingIdx(null);
    if (!val || val === activeItems[idx]) return;
    const next = activeItems.map((it, i) => (i === idx ? val : it));
    await trackSave("Updating marquee…", () => saveMarqueeItems(next));
  };

  const handleRemove = async (idx: number) => {
    if (activeItems.length <= 1) return;
    const next = activeItems.filter((_, i) => i !== idx);
    await trackSave("Removing marquee item…", () => saveMarqueeItems(next));
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = newDraft.trim();
    if (!val) {
      setAdding(false);
      return;
    }
    const next = [...activeItems, val];
    setNewDraft("");
    setAdding(false);
    await trackSave("Adding marquee item…", () => saveMarqueeItems(next));
  };

  const row = (hidden: boolean) => (
    <ul
      ref={hidden ? undefined : firstRowRef}
      className={styles.row}
      aria-hidden={hidden || undefined}
    >
      {activeItems.map((item, idx) => (
        <li key={`${idx}-${item}`} className={styles.item}>
          {!hidden && editMode ? (
            <span className={styles.editChip} data-admin-ui="true">
              {editingIdx === idx ? (
                <input
                  type="text"
                  className={styles.editInput}
                  value={editDraft}
                  autoFocus
                  onChange={(e) => setEditDraft(e.target.value)}
                  onBlur={() => commitEdit(idx)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitEdit(idx);
                    } else if (e.key === "Escape") {
                      setEditingIdx(null);
                    }
                  }}
                />
              ) : (
                <button
                  type="button"
                  className={styles.editTextBtn}
                  onClick={() => {
                    setEditingIdx(idx);
                    setEditDraft(item);
                  }}
                  title="Click to edit"
                >
                  {item}
                </button>
              )}
              {activeItems.length > 1 && (
                <button
                  type="button"
                  className={styles.removeBtn}
                  onClick={() => handleRemove(idx)}
                  aria-label={`Remove ${item}`}
                  title={`Remove ${item}`}
                >
                  <X size={12} />
                </button>
              )}
            </span>
          ) : (
            <span>{item}</span>
          )}
          <Sparkles className={styles.star} />
        </li>
      ))}

      {!hidden && editMode && (
        <li className={styles.item} data-admin-ui="true">
          {adding ? (
            <form className={styles.addForm} onSubmit={handleAdd}>
              <input
                type="text"
                className={styles.editInput}
                placeholder="New destination…"
                value={newDraft}
                autoFocus
                onChange={(e) => setNewDraft(e.target.value)}
                onBlur={() => {
                  if (!newDraft.trim()) setAdding(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setNewDraft("");
                    setAdding(false);
                  }
                }}
              />
              <button type="submit" className={styles.addConfirmBtn}>
                Add
              </button>
            </form>
          ) : (
            <button type="button" className={styles.addBtn} onClick={() => setAdding(true)}>
              <Plus size={14} />
              <span>Add item</span>
            </button>
          )}
        </li>
      )}
    </ul>
  );

  return (
    <div
      className={cx(
        styles.marquee,
        reverse && styles.reverse,
        editMode && styles.editMarquee,
        className
      )}
    >
      <div
        className={cx(styles.track, editMode && styles.editTrack)}
        style={{ animationDuration: `${durationSec}s` }}
      >
        {row(false)}
        {!editMode && row(true)}
      </div>
    </div>
  );
}
