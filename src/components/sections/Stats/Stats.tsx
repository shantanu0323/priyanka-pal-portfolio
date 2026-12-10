import { Eye, Heart, Loader2, MapPin, RotateCcw, Save, Users, X } from "lucide-react";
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

function getReachMultiple(items: StatItem[]): number | null {
  const reach = items[0];
  const followers = items[items.length - 1];
  if (!reach || !followers || followers.value <= 0) return null;
  const scale = /^m/i.test(reach.suffix ?? "") ? 1e6 : /^k/i.test(reach.suffix ?? "") ? 1e3 : 1;
  const ratio = (reach.value * scale) / followers.value;
  if (ratio < 10) return null;
  return Math.round(ratio / 50) * 50 || Math.round(ratio);
}

export default function Stats() {
  const { isAdmin, mode, trackSave } = useAdmin();
  const editMode = isAdmin && mode === "edit";
  const { stats, statsCustomized, refreshSettings } = useSiteSettings();

  const [drafts, setDrafts] = useState<StatDraft[] | null>(null);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeDrafts = drafts ?? toDrafts(stats.items);
  const activeNote = noteDraft ?? stats.note;
  const isDirty = drafts !== null || noteDraft !== null;
  const reachMultiple = getReachMultiple(stats.items);

  const updateStatField = (idx: number, patch: Partial<StatDraft>) => {
    setDrafts((prev) => {
      const base = prev ?? toDrafts(stats.items);
      return base.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    });
  };

  const handleDiscard = () => {
    setDrafts(null);
    setNoteDraft(null);
    setError(null);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (saving || !isDirty) return;
    setSaving(true);
    setError(null);
    try {
      await trackSave("Saving monthly stats…", async () => {
        await saveSiteSetting("stats", {
          items: activeDrafts.map(parseDraft),
          note: activeNote.trim(),
        });
        await refreshSettings();
      });
      setDrafts(null);
      setNoteDraft(null);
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
      await trackSave("Resetting monthly stats…", async () => {
        await resetSiteSetting("stats");
        await refreshSettings();
      });
      setDrafts(null);
      setNoteDraft(null);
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
            title={staticStats.title}
            description={staticStats.description}
            copyPrefix="stats"
          />
          {editMode && (isDirty || statsCustomized) && (
            <div className={styles.inlineBar} data-admin-ui="true">
              {statsCustomized && !isDirty && (
                <button
                  type="button"
                  className={cx(styles.ghostBtn, styles.dangerBtn)}
                  disabled={saving}
                  onClick={handleReset}
                >
                  <RotateCcw size={13} />
                  <span>Reset defaults</span>
                </button>
              )}
              {isDirty && (
                <>
                  <button
                    type="button"
                    className={styles.ghostBtn}
                    disabled={saving}
                    onClick={handleDiscard}
                  >
                    <X size={13} />
                    <span>Discard</span>
                  </button>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    disabled={saving}
                    onClick={() => handleSave()}
                  >
                    {saving ? <Loader2 size={14} className={styles.spin} /> : <Save size={14} />}
                    <span>{saving ? "Saving…" : "Save stats"}</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {error && <p className={styles.error}>{error}</p>}

        <ul className={styles.grid}>
          {(editMode ? activeDrafts : stats.items).map((entry, i) => {
            const Icon = icons[i % icons.length];
            const statItem = stats.items[i];
            const draft = activeDrafts[i];
            return (
              <Reveal as="li" key={i} preset="tiltUp" delay={i * 0.1} className={styles.cell}>
                <div className={styles.shadow}>
                  <div
                    className={cx(
                      styles.card,
                      i === 0 && styles.featured,
                      editMode && styles.cardEditable
                    )}
                  >
                    <Icon className={styles.icon} aria-hidden />
                    {editMode && draft ? (
                      <>
                        <div className={styles.inlineValueRow} data-admin-ui="true">
                          <input
                            type="text"
                            inputMode="decimal"
                            className={styles.inlineNumber}
                            value={draft.valueStr}
                            aria-label={`Stat ${i + 1} number`}
                            placeholder="195"
                            onChange={(e) => updateStatField(i, { valueStr: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSave();
                            }}
                          />
                          <input
                            type="text"
                            className={styles.inlineSuffix}
                            value={draft.suffix}
                            aria-label={`Stat ${i + 1} suffix`}
                            placeholder="K+"
                            onChange={(e) => updateStatField(i, { suffix: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSave();
                            }}
                          />
                        </div>
                        <input
                          type="text"
                          className={styles.inlineLabel}
                          value={draft.label}
                          aria-label={`Stat ${i + 1} label`}
                          placeholder="Monthly reach"
                          data-admin-ui="true"
                          onChange={(e) => updateStatField(i, { label: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSave();
                          }}
                        />
                      </>
                    ) : (
                      statItem && (
                        <>
                          <span className={styles.value}>
                            <Counter
                              value={statItem.value}
                              suffix={statItem.suffix}
                              decimals={statItem.decimals}
                            />
                          </span>
                          <span className={styles.label}>{statItem.label}</span>
                          {i === 0 && reachMultiple && (
                            <span className={styles.multiple}>
                              Reach of about {reachMultiple} times my follower count
                            </span>
                          )}
                        </>
                      )
                    )}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </ul>

        {editMode ? (
          <input
            type="text"
            className={styles.inlineNote}
            value={activeNote}
            aria-label="Stats footnote"
            placeholder="Monthly averages · updated 2026"
            data-admin-ui="true"
            onChange={(e) => setNoteDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSave();
            }}
          />
        ) : (
          <p className={styles.note}>{stats.note}</p>
        )}
      </div>
    </section>
  );
}
