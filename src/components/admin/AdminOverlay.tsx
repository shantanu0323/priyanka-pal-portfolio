import {
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  Compass,
  Eye,
  Film,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  LogOut,
  MessageSquarePlus,
  Package,
  Palette,
  Pencil,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createReview, updateReview, type SiteReview } from "src/lib/cms";
import { cx } from "src/lib/cx";
import { getThemeDefinition, THEMES, type ThemeId } from "src/lib/themes";
import { useAdmin } from "./AdminContext";
import AdminGuide from "./AdminGuide";
import styles from "./AdminOverlay.module.less";
import { useSiteSettings } from "./SiteSettingsContext";

type DraftPin = {
  sectionId: string;
  targetLabel: string;
  xPct: number;
  yPct: number;
  pageX: number;
  pageY: number;
};

type PinPosition = {
  review: SiteReview;
  left: number;
  top: number;
  index: number;
};

type OpenPopover = "theme" | "guide" | null;

export default function AdminOverlay() {
  const router = useRouter();
  const { mode, setMode, reviews, refreshReviews, tourActive, startTour, saveStatus, saveMessage } =
    useAdmin();
  const { theme, savingTheme, saveTheme } = useSiteSettings();
  const [draft, setDraft] = useState<DraftPin | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [pinCoords, setPinCoords] = useState<PinPosition[]>([]);
  const [openPopover, setOpenPopover] = useState<OpenPopover>(null);
  const [themeFeedback, setThemeFeedback] = useState<string | null>(null);
  const [themeError, setThemeError] = useState<string | null>(null);

  const isAdminRoute = router.pathname === "/admin";
  const activeTheme = useMemo(() => getThemeDefinition(theme), [theme]);

  const openReviews = useMemo(
    () => reviews.filter((r) => r.status === "open" && r.pagePath === router.pathname),
    [reviews, router.pathname]
  );

  const computePins = useCallback(() => {
    if (mode !== "review" || isAdminRoute) {
      setPinCoords([]);
      return;
    }

    const positioned: PinPosition[] = [];
    openReviews.forEach((review, idx) => {
      const el =
        (review.sectionId
          ? document.querySelector<HTMLElement>(`[data-review-section="${review.sectionId}"]`) ||
            document.getElementById(review.sectionId)
          : null) ?? document.querySelector<HTMLElement>("main");
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const left = rect.left + window.scrollX + (rect.width * review.xPct) / 100;
      const top = rect.top + window.scrollY + (rect.height * review.yPct) / 100;
      positioned.push({ review, left, top, index: idx + 1 });
    });
    setPinCoords(positioned);
  }, [mode, isAdminRoute, openReviews]);

  useEffect(() => {
    if (mode !== "review" || isAdminRoute) return;
    const raf = window.requestAnimationFrame(computePins);
    window.addEventListener("resize", computePins);
    window.addEventListener("scroll", computePins, { passive: true });
    const timer = window.setInterval(computePins, 1200);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", computePins);
      window.removeEventListener("scroll", computePins);
      window.clearInterval(timer);
    };
  }, [computePins, mode, isAdminRoute]);

  useEffect(() => {
    if (mode !== "review" || isAdminRoute || tourActive) return;

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest("[data-admin-ui='true']")) return;

      const sectionEl =
        target.closest<HTMLElement>("[data-review-section]") ||
        target.closest<HTMLElement>("section[id]") ||
        document.querySelector<HTMLElement>("main");
      if (!sectionEl) return;

      e.preventDefault();
      e.stopPropagation();

      const rect = sectionEl.getBoundingClientRect();
      const xPct = Math.max(
        2,
        Math.min(98, ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100)
      );
      const yPct = Math.max(
        2,
        Math.min(98, ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100)
      );
      const sectionId = sectionEl.dataset.reviewSection || sectionEl.id || "page";
      const targetLabel = sectionEl.dataset.reviewLabel || sectionId;

      setActivePinId(null);
      setNote("");
      setDraft({
        sectionId,
        targetLabel,
        xPct,
        yPct,
        pageX: e.pageX,
        pageY: e.pageY,
      });
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [mode, isAdminRoute, tourActive]);

  // Close popovers when clicking outside admin UI or pressing Escape (when tour isn't active)
  useEffect(() => {
    if (!openPopover || tourActive) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-admin-ui='true']")) return;
      setOpenPopover(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPopover(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openPopover, tourActive]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !note.trim() || submitting) return;
    setSubmitting(true);
    try {
      await createReview({
        site: "main",
        pagePath: router.pathname,
        sectionId: draft.sectionId,
        targetLabel: draft.targetLabel,
        xPct: draft.xPct,
        yPct: draft.yPct,
        note: note.trim(),
      });
      setDraft(null);
      setNote("");
      await refreshReviews();
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolve = async (id: string) => {
    await updateReview(id, { status: "resolved" });
    setActivePinId(null);
    await refreshReviews();
  };

  const switchMode = (next: "view" | "edit" | "review") => {
    setDraft(null);
    setActivePinId(null);
    setOpenPopover(null);
    setMode(next);
  };

  const handleSelectTheme = async (next: ThemeId) => {
    setThemeError(null);
    setThemeFeedback(null);
    try {
      await saveTheme(next);
      setThemeFeedback(`Published "${getThemeDefinition(next).label}" to live site.`);
    } catch {
      setThemeError("Could not save theme. Please try again.");
    }
  };

  const jumpToSection = (selector: string, nextMode: "edit" | "review" = "edit") => {
    setOpenPopover(null);
    setDraft(null);
    setActivePinId(null);
    setMode(nextMode);
    window.requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(selector);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const handleOpenThemeFromTour = useCallback((open: boolean) => {
    setOpenPopover(open ? "theme" : null);
  }, []);

  return (
    <>
      {mode === "review" && !isAdminRoute && (
        <div className={styles.reviewBanner} data-admin-ui="true">
          <MessageSquarePlus size={15} />
          <span>
            Review mode: tap or click anywhere on a section to drop feedback for Shantanu.
          </span>
        </div>
      )}

      {mode === "review" && !isAdminRoute && (
        <div className={styles.pinLayer} data-admin-ui="true">
          {pinCoords.map(({ review, left, top, index }) => {
            const open = activePinId === review.id;
            return (
              <div
                key={review.id}
                className={styles.pinAnchor}
                style={{ left: `${left}px`, top: `${top}px` }}
              >
                <button
                  type="button"
                  className={cx(styles.pin, open && styles.pinActive)}
                  onClick={() => setActivePinId(open ? null : review.id)}
                  aria-label={`Feedback note ${index}: ${review.targetLabel}`}
                >
                  {index}
                </button>
                {open && (
                  <div className={styles.popover}>
                    <div className={styles.popoverHead}>
                      <span>{review.targetLabel}</span>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => setActivePinId(null)}
                        aria-label="Close"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <p className={styles.popoverNote}>{review.note}</p>
                    <div className={styles.popoverMeta}>
                      <span>{review.device}</span>
                      {review.planeIssueId && (
                        <span className={styles.planeTag}>{review.planeIssueId}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      className={styles.resolveBtn}
                      onClick={() => handleResolve(review.id)}
                    >
                      <Check size={14} />
                      Mark resolved
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {draft && (
            <div
              className={styles.pinAnchor}
              style={{ left: `${draft.pageX}px`, top: `${draft.pageY}px` }}
            >
              <div className={cx(styles.pin, styles.pinDraft)}>+</div>
              <form className={styles.popover} onSubmit={handleSubmitReview}>
                <div className={styles.popoverHead}>
                  <span>Feedback · {draft.targetLabel}</span>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => setDraft(null)}
                    aria-label="Cancel"
                  >
                    <X size={14} />
                  </button>
                </div>
                <textarea
                  className={styles.textarea}
                  rows={3}
                  placeholder="What should change here?"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  autoFocus
                />
                <div className={styles.formActions}>
                  <button type="button" className={styles.ghostBtn} onClick={() => setDraft(null)}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={styles.primaryBtn}
                    disabled={submitting || !note.trim()}
                  >
                    {submitting ? "Sending…" : "Save feedback"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {!isAdminRoute && openPopover === "theme" && (
        <div
          className={styles.dockPopover}
          role="dialog"
          aria-label="Live site theme selector"
          data-admin-ui="true"
          data-admin-theme-popover="true"
        >
          <div className={styles.popoverHead}>
            <span className={styles.popoverTitle}>
              <Palette size={13} />
              <span>Site Theme · Live for all visitors</span>
            </span>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => setOpenPopover(null)}
              aria-label="Close theme selector"
            >
              <X size={14} />
            </button>
          </div>
          <div className={styles.themeGrid}>
            {THEMES.map((t) => {
              const selected = t.id === theme;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={cx(styles.themeOption, selected && styles.themeOptionActive)}
                  onClick={() => handleSelectTheme(t.id)}
                  disabled={savingTheme}
                >
                  <span className={styles.swatchGroup} aria-hidden="true">
                    {t.swatches.map((hex) => (
                      <span key={hex} className={styles.swatchDot} style={{ background: hex }} />
                    ))}
                  </span>
                  <span className={styles.themeLabel}>{t.label}</span>
                  {selected && (
                    <span className={styles.themeCheck}>
                      {savingTheme ? (
                        <Loader2 size={13} className={styles.spin} />
                      ) : (
                        <Check size={13} />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {themeFeedback && <p className={styles.themeStatus}>{themeFeedback}</p>}
          {themeError && <p className={styles.themeError}>{themeError}</p>}
        </div>
      )}

      {!isAdminRoute && openPopover === "guide" && (
        <div
          className={styles.dockPopover}
          role="dialog"
          aria-label="Admin capabilities guide"
          data-admin-ui="true"
        >
          <div className={styles.popoverHead}>
            <span className={styles.popoverTitle}>
              <Compass size={13} />
              <span>What would you like to do?</span>
            </span>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => setOpenPopover(null)}
              aria-label="Close guide menu"
            >
              <X size={14} />
            </button>
          </div>

          <button
            type="button"
            className={styles.tourCta}
            onClick={() => {
              setOpenPopover(null);
              startTour();
            }}
          >
            <Sparkles size={14} />
            <span>Start interactive walkthrough</span>
          </button>

          <div className={styles.jumpList}>
            <button
              type="button"
              className={styles.jumpItem}
              onClick={() => setOpenPopover("theme")}
            >
              <Palette size={14} />
              <span>
                <strong>Change site theme</strong>
                <small>Switch palette for all visitors</small>
              </span>
            </button>
            <button
              type="button"
              className={styles.jumpItem}
              onClick={() => jumpToSection("#top", "edit")}
            >
              <ImageIcon size={14} />
              <span>
                <strong>Swap or crop photos</strong>
                <small>Hero &amp; About portraits inline</small>
              </span>
            </button>
            <button
              type="button"
              className={styles.jumpItem}
              onClick={() => jumpToSection("#gallery", "edit")}
            >
              <ImageIcon size={14} />
              <span>
                <strong>Curate photo gallery</strong>
                <small>Add, reorder, crop, or hide tiles</small>
              </span>
            </button>
            <button
              type="button"
              className={styles.jumpItem}
              onClick={() => jumpToSection("#locations", "edit")}
            >
              <Film size={14} />
              <span>
                <strong>Manage video carousels</strong>
                <small>Create sections &amp; upload reels</small>
              </span>
            </button>
            <button
              type="button"
              className={styles.jumpItem}
              onClick={() => jumpToSection("#stats", "edit")}
            >
              <BarChart3 size={14} />
              <span>
                <strong>Update monthly stats</strong>
                <small>Edit reach numbers &amp; labels</small>
              </span>
            </button>
            <button
              type="button"
              className={styles.jumpItem}
              onClick={() => jumpToSection("#packages", "edit")}
            >
              <Package size={14} />
              <span>
                <strong>Edit packages &amp; pricing</strong>
                <small>Adjust deliverables &amp; tiers</small>
              </span>
            </button>
            <button type="button" className={styles.jumpItem} onClick={() => switchMode("review")}>
              <MessageSquarePlus size={14} />
              <span>
                <strong>Leave a feedback pin</strong>
                <small>Click anywhere to note a change</small>
              </span>
            </button>
          </div>
        </div>
      )}

      {!isAdminRoute && tourActive && <AdminGuide onOpenThemePopover={handleOpenThemeFromTour} />}

      {!isAdminRoute && (saveStatus !== "idle" || mode === "edit") && (
        <div
          className={cx(
            styles.savePill,
            saveStatus === "saving" && styles.savePillSaving,
            saveStatus === "saved" && styles.savePillSaved,
            saveStatus === "error" && styles.savePillError
          )}
          role="status"
          aria-live="polite"
          data-admin-ui="true"
        >
          {saveStatus === "saving" ? (
            <>
              <Loader2 size={13} className={styles.spin} />
              <span>{saveMessage || "Saving…"}</span>
            </>
          ) : saveStatus === "saved" ? (
            <>
              <CheckCircle2 size={13} />
              <span>{saveMessage || "All changes saved"}</span>
            </>
          ) : saveStatus === "error" ? (
            <>
              <AlertCircle size={13} />
              <span>{saveMessage || "Could not save change"}</span>
            </>
          ) : (
            <>
              <Check size={13} />
              <span>Edit mode · Click any text or photo — changes auto-save</span>
            </>
          )}
        </div>
      )}

      <nav
        className={styles.bar}
        aria-label="Admin mode"
        data-admin-ui="true"
        data-admin-bar="true"
      >
        {!isAdminRoute ? (
          <>
            <button
              type="button"
              className={cx(styles.tab, mode === "view" && styles.tabActive)}
              onClick={() => switchMode("view")}
            >
              <Eye size={14} />
              <span>View</span>
            </button>
            <button
              type="button"
              className={cx(styles.tab, mode === "edit" && styles.tabActive)}
              onClick={() => switchMode("edit")}
            >
              <Pencil size={14} />
              <span>Edit</span>
            </button>
            <button
              type="button"
              className={cx(styles.tab, mode === "review" && styles.tabActive)}
              onClick={() => switchMode("review")}
              data-admin-review-btn="true"
            >
              <MessageSquarePlus size={14} />
              <span>Review</span>
              {openReviews.length > 0 && <span className={styles.badge}>{openReviews.length}</span>}
            </button>
            <span className={styles.divider} aria-hidden="true" />
            <button
              type="button"
              className={cx(styles.tab, openPopover === "theme" && styles.tabActive)}
              onClick={() => {
                setThemeFeedback(null);
                setThemeError(null);
                setOpenPopover((p) => (p === "theme" ? null : "theme"));
              }}
              data-admin-theme-btn="true"
              title={`Theme: ${activeTheme.label}`}
            >
              <span className={styles.barSwatches} aria-hidden="true">
                {activeTheme.swatches.map((hex) => (
                  <span key={hex} className={styles.barDot} style={{ background: hex }} />
                ))}
              </span>
              <span>Theme</span>
            </button>
            <button
              type="button"
              className={cx(
                styles.tab,
                (openPopover === "guide" || tourActive) && styles.tabActive
              )}
              onClick={() => setOpenPopover((p) => (p === "guide" ? null : "guide"))}
              title="Interactive admin guide"
            >
              <HelpCircle size={14} />
              <span>Guide</span>
            </button>
            <span className={styles.divider} aria-hidden="true" />
            <Link href="/admin" className={styles.link} data-admin-dashboard-btn="true">
              <LayoutDashboard size={14} />
              <span>Dashboard</span>
            </Link>
            <a href="/api/logout" className={styles.link} title="Sign out of admin mode">
              <LogOut size={14} />
              <span>Sign out</span>
            </a>
          </>
        ) : (
          <>
            <Link href="/" className={styles.link}>
              <Eye size={14} />
              <span>Back to live site</span>
            </Link>
            <a href="/api/logout" className={styles.link} title="Sign out of admin mode">
              <LogOut size={14} />
              <span>Sign out</span>
            </a>
          </>
        )}
      </nav>
    </>
  );
}
