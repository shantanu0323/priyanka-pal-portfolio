import { Eye, Heart, Loader2, MapPin, Pencil, RotateCcw, Save, Users, X } from "lucide-react";
import { useState } from "react";
import { useAdmin } from "src/components/admin/AdminContext";
import { useSiteSettings } from "src/components/admin/SiteSettingsContext";
import Counter from "src/components/ui/Counter/Counter";
import Reveal from "src/components/ui/Reveal/Reveal";
import SectionHeading from "src/components/ui/SectionHeading/SectionHeading";
import { site } from "src/data/site";
import { resetSiteSetting, saveSiteSetting, type StatItem } from "src/lib/cms";
import { cx } from "src/lib/cx";
import styles from "./Stats.module.less";

const { stats: staticStats } = site;
const icons = [Eye, Heart, MapPin, Users];

type StatDraft = {
  valueStr: string;
  suffix: string;
  label: string;
};

function toDrafts(items: StatItem[]): StatDraft[] {
  return items.map((s) => ({
    valueStr: s.decimals ? s.value.toFixed(s.decimals) : String(s.value),
    suffix: s.suffix ?? "",
    label: s.label,
  }));
}

function parseDraft(draft: StatDraft): StatItem {
  const cleaned = draft.valueStr.trim().replace(",", ".");
  const parsed = Number(cleaned);
  const value = Number.isFinite(parsed) ? parsed : 0;
  const dotIdx = cleaned.indexOf(".");
  const decimals = dotIdx >= 0 ? Math.min(2, cleaned.length - dotIdx - 1) : 0;
  return {
    value,
    ...(decimals > 0 ? { decimals } : {}),
    ...(draft.suffix.trim() ? { suffix: draft.suffix.trim() } : {}),
    label: draft.label.trim(),
  };
}

export default function Stats() {
  const { isAdmin, mode, trackSave } = useAdmin();
  const editMode = isAdmin && mode === "edit";
  const { stats, statsCustomized, refreshSettings } = useSiteSettings();

  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState<StatDraft[]>([]);
  const [noteDraft, setNoteDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openEditor = () => {
    setDrafts(toDrafts(stats.items));
    setNoteDraft(stats.note);
    setError(null);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await trackSave("Saving monthly stats…", async () => {
        await saveSiteSetting("stats", {
          items: drafts.map(parseDraft),
          note: noteDraft.trim(),
        });
        await refreshSettings();
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save stats.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (saving) return;
    if (!window.confirm("Reset monthly stats back to defaults?")) return;
    setSaving(true);
    setError(null);
    try {
      await resetSiteSetting("stats");
      await refreshSettings();
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset stats.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="stats" className={styles.stats}>
      <div className={styles.inner}>
        <div className={styles.headRow}>
          <SectionHeading
            eyebrow={staticStats.eyebrow}
            index="04"
            title={staticStats.title}
            description={staticStats.description}
            copyPrefix="stats"
          />
          {editMode && !editing && (
            <button
              type="button"
              className={styles.editBtn}
              onClick={openEditor}
              data-admin-ui="true"
            >
              <Pencil size={14} />
              <span>Edit stats</span>
            </button>
          )}
        </div>

        {editMode && editing && (
          <form className={styles.editorCard} onSubmit={handleSave} data-admin-ui="true">
            <div className={styles.editorGrid}>
              {drafts.map((d, idx) => (
                <div key={idx} className={styles.editorItem}>
                  <div className={styles.editorNumRow}>
                    <label className={styles.field}>
                      <span>Number</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={d.valueStr}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, valueStr: e.target.value } : item
                            )
                          )
                        }
                        placeholder="195"
                        required
                      />
                    </label>
                    <label className={styles.field}>
                      <span>Suffix</span>
                      <input
                        type="text"
                        value={d.suffix}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, suffix: e.target.value } : item
                            )
                          )
                        }
                        placeholder="K+, %, K"
                      />
                    </label>
                  </div>
                  <label className={styles.field}>
                    <span>Label</span>
                    <input
                      type="text"
                      value={d.label}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Monthly reach"
                      required
                    />
                  </label>
                </div>
              ))}
            </div>

            <label className={styles.field}>
              <span>Footnote</span>
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Monthly averages · updated 2026"
              />
            </label>

            {error && <p className={styles.error}>{error}</p>}

            <div className={styles.editorActions}>
              {statsCustomized && (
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
                  <span>{saving ? "Saving…" : "Save stats"}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        <ul className={styles.grid}>
          {stats.items.map((s, i) => {
            const Icon = icons[i % icons.length];
            return (
              <Reveal
                as="li"
                key={`${i}-${s.label}`}
                preset="tiltUp"
                delay={i * 0.1}
                className={styles.cell}
              >
                <div
                  className={cx(
                    styles.card,
                    i === 0 && styles.featured,
                    editMode && !editing && styles.cardEditable
                  )}
                  onClick={editMode && !editing ? openEditor : undefined}
                  role={editMode && !editing ? "button" : undefined}
                  tabIndex={editMode && !editing ? 0 : undefined}
                  onKeyDown={
                    editMode && !editing
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openEditor();
                          }
                        }
                      : undefined
                  }
                >
                  <Icon className={styles.icon} aria-hidden />
                  <span className={styles.value}>
                    <Counter value={s.value} suffix={s.suffix} decimals={s.decimals} />
                  </span>
                  <span className={styles.label}>{s.label}</span>
                </div>
              </Reveal>
            );
          })}
        </ul>
        <p className={styles.note}>{stats.note}</p>
      </div>
    </section>
  );
}
