import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Loader2,
  Pencil,
  Plane,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { useAdmin } from "src/components/admin/AdminContext";
import { useSiteSettings } from "src/components/admin/SiteSettingsContext";
import Button from "src/components/ui/Button/Button";
import HoloOverlay from "src/components/ui/HoloSheet/HoloOverlay";
import LabelTape from "src/components/ui/LabelTape/LabelTape";
import Reveal from "src/components/ui/Reveal/Reveal";
import SectionHeading from "src/components/ui/SectionHeading/SectionHeading";
import { mailto, site } from "src/data/site";
import { resetSiteSetting, saveSiteSetting, type PackageItem } from "src/lib/cms";
import { cx } from "src/lib/cx";
import styles from "./Packages.module.less";

const { packages: staticPackages } = site;

function ticketDestination(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("all")) return "Bundle";
  if (n.includes("story")) return "Story";
  if (n.includes("reel")) return "Reel";
  return "Your idea";
}

function buildPackageMailto(pkg: PackageItem): string {
  const nameLower = pkg.name.toLowerCase();
  const priceSummary = [pkg.price, pkg.priceNote].filter(Boolean).join(" ").trim();
  const priceParen = priceSummary ? ` (${priceSummary})` : "";

  if (nameLower.includes("story") && !nameLower.includes("all")) {
    return mailto(
      `Booking Enquiry: ${pkg.name} Package`,
      [
        "Hi Priyanka,",
        "",
        `I'd love to book your ${pkg.name} package${priceParen}.`,
        "",
        "Here are a few details about our collaboration:",
        "- Brand / Business name:",
        "- Location / Product:",
        "- Preferred shoot or posting dates:",
        "- Key message or link to feature:",
        "",
        "Looking forward to hearing from you!",
        "",
        "Best,",
      ].join("\n")
    );
  }

  if (nameLower.includes("reel")) {
    return mailto(
      `Booking Enquiry: ${pkg.name} Package`,
      [
        "Hi Priyanka,",
        "",
        `I'd love to book your ${pkg.name} package${priceParen}.`,
        "",
        "Here are a few details about what we have in mind:",
        "- Brand / Business name:",
        "- Location / Product:",
        "- Preferred shoot or publish dates:",
        "- Campaign goal / vibe:",
        "",
        "Looking forward to creating together!",
        "",
        "Best,",
      ].join("\n")
    );
  }

  if (nameLower.includes("all-inclusive") || nameLower.includes("all inclusive")) {
    return mailto(
      `Booking Enquiry: ${pkg.name} Package`,
      [
        "Hi Priyanka,",
        "",
        `I'd love to book your ${pkg.name} package${priceParen}.`,
        "",
        "Here are a few details about our campaign:",
        "- Brand / Business name:",
        "- Location / Product:",
        "- Preferred shoot & posting timeline:",
        "- Key highlights or creative direction:",
        "",
        "Looking forward to working together!",
        "",
        "Best,",
      ].join("\n")
    );
  }

  if (nameLower.includes("custom") || nameLower.includes("hotel") || nameLower.includes("ugc")) {
    return mailto(
      `Custom Collaboration Enquiry: ${pkg.name}`,
      [
        "Hi Priyanka,",
        "",
        `I'd love to discuss a custom collaboration (${pkg.name}).`,
        "",
        "Here are a few details about what we're planning:",
        "- Brand / Property / Destination:",
        "- Type of collaboration (Hotel stay / UGC / Destination campaign / Bundle):",
        "- Ideal dates & location:",
        "- Deliverables & usage rights needed:",
        "",
        "Let me know your availability — looking forward to connecting!",
        "",
        "Best,",
      ].join("\n")
    );
  }

  return mailto(
    `Booking Enquiry: ${pkg.name}`,
    [
      "Hi Priyanka,",
      "",
      `I'd love to enquire about your ${pkg.name} package${priceParen}.`,
      ...(pkg.features.length > 0 ? ["", `Included: ${pkg.features.join(" · ")}`] : []),
      "",
      "Here are a few details about our collaboration:",
      "- Brand / Business name:",
      "- Location / Product:",
      "- Preferred dates:",
      "- Campaign goals / notes:",
      "",
      "Looking forward to hearing from you!",
      "",
      "Best,",
    ].join("\n")
  );
}

type PackageDraft = {
  name: string;
  priceNote: string;
  price: string;
  featuresText: string;
  cta: string;
  highlight: boolean;
};

function toDrafts(items: PackageItem[]): PackageDraft[] {
  return items.map((p) => ({
    name: p.name,
    priceNote: p.priceNote,
    price: p.price,
    featuresText: p.features.join("\n"),
    cta: p.cta,
    highlight: Boolean(p.highlight),
  }));
}

export default function Packages() {
  const { isAdmin, mode, trackSave } = useAdmin();
  const editMode = isAdmin && mode === "edit";
  const { packages, packagesCustomized, refreshSettings } = useSiteSettings();

  const [editing, setEditing] = useState(false);
  const [editHint, setEditHint] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState("");
  const [highlightLabelDraft, setHighlightLabelDraft] = useState("");
  const [drafts, setDrafts] = useState<PackageDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editBtnRef = useRef<HTMLButtonElement | null>(null);

  const guideToEditor = () => {
    setEditHint(true);
    editBtnRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    editBtnRef.current?.focus({ preventScroll: true });
    window.setTimeout(() => setEditHint(false), 4500);
  };

  const openEditor = () => {
    setEditHint(false);
    setDescriptionDraft(packages.description);
    setHighlightLabelDraft(packages.highlightLabel);
    setDrafts(toDrafts(packages.items));
    setError(null);
    setEditing(true);
  };

  const updateDraft = (idx: number, patch: Partial<PackageDraft>) => {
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
    setDrafts((prev) => [
      ...prev,
      {
        name: "New Package",
        priceNote: "per piece",
        price: "€100",
        featuresText: "Creative concept\nVideo shooting & editing",
        cta: "Book now",
        highlight: false,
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
    const cleanedItems: PackageItem[] = drafts
      .map((d) => ({
        name: d.name.trim(),
        priceNote: d.priceNote.trim(),
        price: d.price.trim(),
        features: d.featuresText
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        cta: d.cta.trim() || "Book now",
        highlight: d.highlight,
      }))
      .filter((p) => p.name);

    if (cleanedItems.length === 0) {
      setError("Add at least one package with a name.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await trackSave("Saving packages…", async () => {
        await saveSiteSetting("packages", {
          description: descriptionDraft.trim(),
          highlightLabel: highlightLabelDraft.trim() || "Most popular",
          items: cleanedItems,
        });
        await refreshSettings();
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save packages.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (saving) return;
    if (!window.confirm("Reset all packages back to defaults?")) return;
    setSaving(true);
    setError(null);
    try {
      await resetSiteSetting("packages");
      await refreshSettings();
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset packages.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="packages" className={styles.packages}>
      <div className={styles.inner}>
        <div className={styles.headRow}>
          <SectionHeading
            eyebrow={staticPackages.eyebrow}
            title={staticPackages.title}
            description={packages.description}
            copyPrefix="packages"
          />
          {editMode && !editing && (
            <button
              ref={editBtnRef}
              type="button"
              className={cx(styles.editBtn, editHint && styles.editBtnPulse)}
              onClick={openEditor}
              data-admin-ui="true"
            >
              <Pencil size={14} />
              <span>Edit packages</span>
            </button>
          )}
        </div>

        {editMode && !editing && editHint && (
          <div className={styles.editGuideBanner} role="status" data-admin-ui="true">
            <Pencil size={13} />
            <span>
              Use the <strong>Edit packages</strong> button above to edit titles, prices, features,
              and order.
            </span>
          </div>
        )}

        {editMode && editing && (
          <form className={styles.editorCard} onSubmit={handleSave} data-admin-ui="true">
            <div className={styles.editorMetaRow}>
              <label className={styles.field}>
                <span>Section description</span>
                <input
                  type="text"
                  value={descriptionDraft}
                  onChange={(e) => setDescriptionDraft(e.target.value)}
                />
              </label>
              <label className={styles.field}>
                <span>Highlight badge text</span>
                <input
                  type="text"
                  value={highlightLabelDraft}
                  onChange={(e) => setHighlightLabelDraft(e.target.value)}
                  placeholder="Most popular"
                />
              </label>
            </div>

            <div className={styles.editorGrid}>
              {drafts.map((d, idx) => (
                <div key={idx} className={styles.editorItem}>
                  <div className={styles.editorItemHead}>
                    <strong>Package #{idx + 1}</strong>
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
                        aria-label="Delete package"
                        title="Delete package"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <label className={styles.field}>
                    <span>Name</span>
                    <input
                      type="text"
                      value={d.name}
                      onChange={(e) => updateDraft(idx, { name: e.target.value })}
                      required
                    />
                  </label>

                  <div className={styles.twoCol}>
                    <label className={styles.field}>
                      <span>Price note</span>
                      <input
                        type="text"
                        value={d.priceNote}
                        onChange={(e) => updateDraft(idx, { priceNote: e.target.value })}
                        placeholder="starting from"
                      />
                    </label>
                    <label className={styles.field}>
                      <span>Price</span>
                      <input
                        type="text"
                        value={d.price}
                        onChange={(e) => updateDraft(idx, { price: e.target.value })}
                        placeholder="€60 – €80"
                        required
                      />
                    </label>
                  </div>

                  <label className={styles.field}>
                    <span>Features (one per line)</span>
                    <textarea
                      rows={4}
                      value={d.featuresText}
                      onChange={(e) => updateDraft(idx, { featuresText: e.target.value })}
                    />
                  </label>

                  <div className={styles.twoCol}>
                    <label className={styles.field}>
                      <span>Button label</span>
                      <input
                        type="text"
                        value={d.cta}
                        onChange={(e) => updateDraft(idx, { cta: e.target.value })}
                        placeholder="Book now"
                      />
                    </label>
                    <label className={styles.checkRow}>
                      <input
                        type="checkbox"
                        checked={d.highlight}
                        onChange={(e) => updateDraft(idx, { highlight: e.target.checked })}
                      />
                      <span>Highlight as popular</span>
                    </label>
                  </div>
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
                  <span>Add package</span>
                </button>
                {packagesCustomized && (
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
                  <span>{saving ? "Saving…" : "Save packages"}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        <ul className={styles.grid}>
          {packages.items.map((p, i) => (
            <Reveal
              as="li"
              key={`${i}-${p.name}`}
              preset="blurUp"
              delay={i * 0.1}
              className={styles.cell}
            >
              <div className={styles.shadow}>
                <div
                  className={cx(
                    styles.card,
                    p.highlight && styles.highlight,
                    editMode && !editing && styles.cardEditable
                  )}
                  title={editMode && !editing ? 'Click "Edit packages" above to edit' : undefined}
                  onClick={
                    editMode && !editing
                      ? (e) => {
                          e.preventDefault();
                          guideToEditor();
                        }
                      : undefined
                  }
                >
                  <HoloOverlay tone={p.highlight ? "dark" : "light"} />
                  {p.highlight && (
                    <span className={styles.popular}>
                      <LabelTape tone="accent">{packages.highlightLabel}</LabelTape>
                    </span>
                  )}
                  <div className={styles.route} aria-hidden>
                    <span>
                      <small>From</small>
                      <b>Brief</b>
                    </span>
                    <span className={styles.routeMid}>
                      <Plane />
                    </span>
                    <span className={styles.routeTo}>
                      <small>To</small>
                      <b>{ticketDestination(p.name)}</b>
                    </span>
                  </div>
                  <h3 className={styles.name}>{p.name}</h3>
                  <p className={styles.price}>
                    {p.price}
                    <small>{p.priceNote}</small>
                  </p>
                  <ul className={styles.features}>
                    {p.features.map((f, fi) => (
                      <li key={`${fi}-${f}`}>
                        <Check aria-hidden />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Button
                    href={buildPackageMailto(p)}
                    variant={p.highlight ? "primary" : "ghost"}
                    icon={<ArrowUpRight />}
                    className={styles.button}
                    wrapClassName={styles.buttonWrap}
                  >
                    {p.cta}
                  </Button>
                  <span className={styles.barcode} aria-hidden />
                </div>
              </div>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
