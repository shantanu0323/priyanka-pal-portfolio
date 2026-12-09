import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";
import { cx } from "src/lib/cx";
import styles from "./PhotoLoader.module.less";

export function useImageLoaded(src: string) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const currentSrcRef = useRef(src);
  useEffect(() => {
    currentSrcRef.current = src;
  }, [src]);
  const loaded = !src || loadedSrc === src;

  const imgRef = useCallback(
    (el: HTMLImageElement | null) => {
      if (el && el.complete && el.naturalWidth > 0) {
        setLoadedSrc(src);
      }
    },
    [src]
  );

  const onLoad = useCallback(
    (e: SyntheticEvent<HTMLImageElement>) => {
      const img = e.currentTarget;
      const targetSrc = src;
      const reveal = () => {
        window.requestAnimationFrame(() => {
          if (currentSrcRef.current === targetSrc) {
            setLoadedSrc(targetSrc);
          }
        });
      };

      if (typeof img.decode === "function") {
        img.decode().then(reveal, reveal);
      } else {
        reveal();
      }
    },
    [src]
  );

  const onError = useCallback(() => {
    setLoadedSrc(src);
  }, [src]);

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
