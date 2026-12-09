import { ArrowLeft, ArrowRight, Check, Compass, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { AdminMode } from "src/lib/cms";
import { cx } from "src/lib/cx";
import { useAdmin } from "./AdminContext";
import styles from "./AdminGuide.module.less";

export type TourStep = {
  id: string;
  title: string;
  description: string;
  tip: string;
  selector: string;
  mode: AdminMode;
  isBarTarget?: boolean;
  openThemePopover?: boolean;
};

export const TOUR_STEPS: TourStep[] = [
  {
    id: "bar",
    title: "Your Live Admin Dock",
    description:
      "You're editing directly on the live portfolio. Switch between View (visitor preview), Edit (inline controls), and Review (feedback pins) anytime from this bar.",
    tip: "Everything you save updates the live site immediately.",
    selector: '[data-admin-bar="true"]',
    mode: "edit",
    isBarTarget: true,
  },
  {
    id: "theme",
    title: "Switch the Live Site Theme",
    description:
      "Pick any of the 6 editorial palettes from the Theme picker. Clicking a theme previews it instantly and publishes it for every visitor.",
    tip: "Try clicking a palette right now to see the page transform.",
    selector: '[data-admin-theme-popover="true"], [data-admin-theme-btn="true"]',
    mode: "edit",
    isBarTarget: true,
    openThemePopover: true,
  },
  {
    id: "hero-photos",
    title: "Swap & Reframe Photos Inline",
    description:
      "In Edit mode, every portrait and hero image shows an edit button. Upload a new photo, drag to adjust the focal point, zoom in, or reset to default.",
    tip: "Works on Hero photos and the About portrait too.",
    selector: "#top",
    mode: "edit",
  },
  {
    id: "gallery",
    title: "Curate the Photo Gallery",
    description:
      "Add new photos, reorder frames, toggle wide editorial tiles, adjust crops, or hide items while keeping them as drafts.",
    tip: "Hidden photos only appear to you in Edit mode.",
    selector: "#gallery",
    mode: "edit",
  },
  {
    id: "videos",
    title: "Manage Video Carousels",
    description:
      "Create location sections, upload reels or photos, edit titles and captions, reorder cards, and show or hide sections.",
    tip: "Great for grouping destination campaigns by city.",
    selector: "#locations",
    mode: "edit",
  },
  {
    id: "stats",
    title: "Update Monthly Stats",
    description:
      "Click Edit stats to update follower reach, engagement numbers, labels, and the footnote directly on the page.",
    tip: "Changes go live as soon as you hit Save.",
    selector: "#stats",
    mode: "edit",
  },
  {
    id: "packages",
    title: "Edit Packages & Pricing",
    description:
      "Click Edit packages to adjust tier names, pricing, deliverables, the highlighted recommendation badge, and CTA labels.",
    tip: "You can also reset back to the default copy anytime.",
    selector: "#packages",
    mode: "edit",
  },
  {
    id: "review",
    title: "Drop Feedback Pins",
    description:
      "Switch to Review mode and click anywhere on the page to leave a pinned note for Shantanu — exact spot and section included.",
    tip: "Open pins show as numbered markers you can resolve later.",
    selector: '[data-admin-review-btn="true"]',
    mode: "review",
    isBarTarget: true,
  },
  {
    id: "dashboard",
    title: "Dashboard & Feedback Inbox",
    description:
      "Open Dashboard anytime to review and resolve all feedback notes in one place, or manage media drafts across sections.",
    tip: "Reopen this guide or jump to any section anytime via Guide (?).",
    selector: '[data-admin-dashboard-btn="true"]',
    mode: "edit",
    isBarTarget: true,
  },
];

type RectBox = {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
};

type AdminGuideProps = {
  onOpenThemePopover: (open: boolean) => void;
};

export default function AdminGuide({ onOpenThemePopover }: AdminGuideProps) {
  const { setMode, closeTour } = useAdmin();
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlight, setSpotlight] = useState<RectBox | null>(null);

  const step = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const measureTarget = useCallback(() => {
    const el = document.querySelector<HTMLElement>(step.selector);
    if (!el) {
      setSpotlight(null);
      return;
    }

    const rect = el.getBoundingClientRect();
    const pad = step.isBarTarget ? 6 : 8;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const top = Math.max(8, rect.top - pad);
    const left = Math.max(8, rect.left - pad);
    const right = Math.min(vw - 8, rect.right + pad);
    const bottom = Math.min(vh - 8, rect.bottom + pad);

    if (right <= left || bottom <= top) {
      setSpotlight(null);
      return;
    }

    setSpotlight({
      top,
      left,
      width: right - left,
      height: bottom - top,
      radius: step.isBarTarget ? 18 : 16,
    });
  }, [step.isBarTarget, step.selector]);

  useEffect(() => {
    setMode(step.mode);
    onOpenThemePopover(Boolean(step.openThemePopover));

    if (!step.isBarTarget) {
      const el = document.querySelector<HTMLElement>(step.selector);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    const raf = window.requestAnimationFrame(measureTarget);
    const t1 = window.setTimeout(measureTarget, 220);
    const t2 = window.setTimeout(measureTarget, 550);

    window.addEventListener("scroll", measureTarget, { passive: true });
    window.addEventListener("resize", measureTarget);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("scroll", measureTarget);
      window.removeEventListener("resize", measureTarget);
    };
  }, [step, setMode, onOpenThemePopover, measureTarget]);

  const handleFinish = useCallback(
    (keepPopover = false) => {
      if (!keepPopover) {
        onOpenThemePopover(false);
      }
      closeTour();
    },
    [closeTour, onOpenThemePopover]
  );

  const goNext = useCallback(() => {
    if (isLast) {
      handleFinish(false);
    } else {
      setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
    }
  }, [isLast, handleFinish]);

  const goPrev = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleFinish(false);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleFinish, goNext, goPrev]);

  return (
    <>
      {spotlight && (
        <div
          className={styles.spotlight}
          style={{
            top: `${spotlight.top}px`,
            left: `${spotlight.left}px`,
            width: `${spotlight.width}px`,
            height: `${spotlight.height}px`,
            borderRadius: `${spotlight.radius}px`,
          }}
          aria-hidden="true"
        />
      )}

      <aside
        className={cx(styles.card, step.openThemePopover && styles.cardTop)}
        role="dialog"
        aria-label={`Admin guide: ${step.title}`}
        data-admin-ui="true"
      >
        <div className={styles.head}>
          <span className={styles.kicker}>
            <Sparkles size={13} />
            <span>
              Interactive Guide · {stepIndex + 1} / {TOUR_STEPS.length}
            </span>
          </span>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={() => handleFinish(false)}
            aria-label="Close guide"
          >
            <X size={15} />
          </button>
        </div>

        <h3 className={styles.title}>{step.title}</h3>
        <p className={styles.desc}>{step.description}</p>
        <p className={styles.tip}>{step.tip}</p>

        <div className={styles.dots} role="tablist" aria-label="Guide steps">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === stepIndex}
              aria-label={`Go to step ${idx + 1}: ${s.title}`}
              className={cx(styles.dot, idx === stepIndex && styles.dotActive)}
              onClick={() => setStepIndex(idx)}
            />
          ))}
        </div>

        <div className={styles.footer}>
          <button
            type="button"
            className={styles.tryBtn}
            onClick={() => handleFinish(Boolean(step.openThemePopover))}
          >
            <Compass size={13} />
            <span>Try it here</span>
          </button>

          <div className={styles.navBtns}>
            <button type="button" className={styles.ghostBtn} onClick={goPrev} disabled={isFirst}>
              <ArrowLeft size={13} />
              <span>Back</span>
            </button>
            <button type="button" className={styles.primaryBtn} onClick={goNext}>
              {isLast ? (
                <>
                  <Check size={13} />
                  <span>Done</span>
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ArrowRight size={13} />
                </>
              )}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
