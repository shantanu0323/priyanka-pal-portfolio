import { Check, Eye, LayoutDashboard, LogOut, MessageSquarePlus, Pencil, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createReview, updateReview, type SiteReview } from "src/lib/cms";
import { cx } from "src/lib/cx";
import { useAdmin } from "./AdminContext";
import styles from "./AdminOverlay.module.less";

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

export default function AdminOverlay() {
  const router = useRouter();
  const { mode, setMode, reviews, refreshReviews } = useAdmin();
  const [draft, setDraft] = useState<DraftPin | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [pinCoords, setPinCoords] = useState<PinPosition[]>([]);

  const isAdminRoute = router.pathname === "/admin";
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
    if (mode !== "review" || isAdminRoute) return;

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
  }, [mode, isAdminRoute]);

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
    setMode(next);
  };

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

      <nav className={styles.bar} aria-label="Admin mode" data-admin-ui="true">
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
            >
              <MessageSquarePlus size={14} />
              <span>Review</span>
              {openReviews.length > 0 && <span className={styles.badge}>{openReviews.length}</span>}
            </button>
            <span className={styles.divider} aria-hidden="true" />
            <Link href="/admin" className={styles.link}>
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
