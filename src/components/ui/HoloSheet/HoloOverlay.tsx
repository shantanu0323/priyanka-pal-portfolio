import { useRef } from "react";
import { cx } from "src/lib/cx";
import styles from "./HoloOverlay.module.less";
import { useHoloLight } from "./useHoloLight";

type Props = {
  tone?: "light" | "dark";
  className?: string;
};

/**
 * Drop-in holographic finish for any surface: place it as a child of the surface. It tracks the
 * light on its parent and paints beneath the parent's content (parent needs `isolation: isolate`).
 */
export default function HoloOverlay({ tone = "light", className }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  useHoloLight(ref, undefined, { onParent: true });
  return <span ref={ref} className={cx(styles.overlay, styles[tone], className)} aria-hidden />;
}
