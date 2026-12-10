import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "src/lib/cx";
import styles from "./HoloSheet.module.less";
import { useHoloLight } from "./useHoloLight";

type Props = {
  children: ReactNode;
  className?: string;
};

/**
 * Makes a photo read as if printed on holographic metal: prism colours in
 * the highlights and a reflection that follows the cursor.
 */
export default function HoloSheet({ children, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useHoloLight(ref, () => ref.current?.classList.add(styles.sweep));

  // The sweep plays once per page view; drop its class afterwards.
  useEffect(() => {
    const el = ref.current;
    const onEnd = () => el?.classList.remove(styles.sweep);
    el?.addEventListener("animationend", onEnd);
    return () => el?.removeEventListener("animationend", onEnd);
  }, []);

  return (
    <div ref={ref} className={cx(styles.sheet, className)}>
      {children}
      <i className={styles.tint} aria-hidden />
      <i className={styles.spec} aria-hidden />
      <i className={styles.edge} aria-hidden />
      <i className={styles.shine} aria-hidden />
    </div>
  );
}
