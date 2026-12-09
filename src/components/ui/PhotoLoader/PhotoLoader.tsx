import { useCallback, useEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import { cx } from "src/lib/cx";
import styles from "./PhotoLoader.module.less";

const STAGGER_MS = 75;
const MAX_WAIT_MS = 450;

export type RevealGroup = {
  isRevealed: (order: number) => boolean;
  markReady: (order: number, instant?: boolean) => void;
};

/**
 * Coordinates an ordered visual reveal across a group of images (e.g. left-to-right
 * in a row or front-to-back in Hero). Images still download in parallel, but reveal
 * in visual order with a crisp stagger — with a short safety timeout so a slow or
 * offscreen lazy image never stalls later ones.
 */
export function useRevealGroup(): RevealGroup {
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(() => new Set());
  const readyRef = useRef<Set<number>>(new Set());
  const revealedRef = useRef<Set<number>>(new Set());
  const scheduledRef = useRef<Set<number>>(new Set());
  const timersRef = useRef<number[]>([]);
  const lastRevealAtRef = useRef(0);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.length = 0;
    };
  }, []);

  const revealNow = useCallback((order: number) => {
    if (revealedRef.current.has(order)) return;
    revealedRef.current.add(order);
    scheduledRef.current.delete(order);
    lastRevealAtRef.current = performance.now();
    setRevealed(new Set(revealedRef.current));
  }, []);

  const flushRef = useRef<() => void>(() => {});

  const scheduleReveal = useCallback(
    (order: number) => {
      if (revealedRef.current.has(order) || scheduledRef.current.has(order)) return;
      scheduledRef.current.add(order);

      const now = performance.now();
      const nextSlot = Math.max(now, lastRevealAtRef.current + STAGGER_MS);
      const delay = Math.max(0, nextSlot - now);
      lastRevealAtRef.current = nextSlot;

      const id = window.setTimeout(() => {
        revealNow(order);
        flushRef.current();
      }, delay);
      timersRef.current.push(id);
    },
    [revealNow]
  );

  const flush = useCallback(() => {
    const ready = readyRef.current;
    if (ready.size === 0) return;

    // Walk contiguous ready items starting from index 0
    const maxOrder = Math.max(...ready);
    for (let i = 0; i <= maxOrder; i++) {
      if (revealedRef.current.has(i) || scheduledRef.current.has(i)) continue;
      if (ready.has(i)) {
        scheduleReveal(i);
      } else {
        // Earlier item not ready yet — pause contiguous cascade here
        break;
      }
    }
  }, [scheduleReveal]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const markReady = useCallback(
    (order: number, instant = false) => {
      if (revealedRef.current.has(order)) return;
      readyRef.current.add(order);

      if (instant) {
        // Cached image: check if all earlier items are already revealed or ready
        let allEarlierDone = true;
        for (let i = 0; i < order; i++) {
          if (!revealedRef.current.has(i) && !readyRef.current.has(i)) {
            allEarlierDone = false;
            break;
          }
        }
        if (allEarlierDone) {
          revealNow(order);
          flush();
          return;
        }
      }

      flush();

      // Safety fallback: never stall an already-loaded image indefinitely
      const fallbackId = window.setTimeout(() => {
        if (!revealedRef.current.has(order) && !scheduledRef.current.has(order)) {
          scheduleReveal(order);
        }
      }, MAX_WAIT_MS);
      timersRef.current.push(fallbackId);
    },
    [flush, revealNow, scheduleReveal]
  );

  const isRevealed = useCallback((order: number) => revealed.has(order), [revealed]);

  return useMemo(() => ({ isRevealed, markReady }), [isRevealed, markReady]);
}

export function useImageLoaded(src: string, options?: { group?: RevealGroup; order?: number }) {
  const group = options?.group;
  const order = options?.order ?? 0;

  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const currentSrcRef = useRef(src);
  useEffect(() => {
    currentSrcRef.current = src;
  }, [src]);

  const selfLoaded = !src || loadedSrc === src;
  const loaded = group ? selfLoaded && group.isRevealed(order) : selfLoaded;

  const imgRef = useCallback(
    (el: HTMLImageElement | null) => {
      if (el && el.complete && el.naturalWidth > 0) {
        setLoadedSrc(src);
        group?.markReady(order, true);
      }
    },
    [src, group, order]
  );

  const onLoad = useCallback(
    (e: SyntheticEvent<HTMLImageElement>) => {
      const img = e.currentTarget;
      const targetSrc = src;
      const reveal = () => {
        window.requestAnimationFrame(() => {
          if (currentSrcRef.current === targetSrc) {
            setLoadedSrc(targetSrc);
            group?.markReady(order, false);
          }
        });
      };

      if (typeof img.decode === "function") {
        img.decode().then(reveal, reveal);
      } else {
        reveal();
      }
    },
    [src, group, order]
  );

  const onError = useCallback(() => {
    setLoadedSrc(src);
    group?.markReady(order, true);
  }, [src, group, order]);

  return {
    imgRef,
    loaded,
    onLoad,
    onError,
    imgClassName: loaded ? styles.imgTransition : cx(styles.imgTransition, styles.imgBlur),
  };
}

export function PhotoLoaderVeil({
  loaded,
  tone = "dark",
  behindOverlay = false,
  className,
}: {
  loaded: boolean;
  tone?: "dark" | "light";
  behindOverlay?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cx(
        styles.veil,
        tone === "light" ? styles.light : styles.dark,
        behindOverlay && styles.veilBehind,
        loaded && styles.veilLoaded,
        className
      )}
      aria-hidden="true"
    />
  );
}
