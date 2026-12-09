import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAdmin } from "src/components/admin/AdminContext";
import EditableText from "src/components/admin/EditableText";
import { cx } from "src/lib/cx";
import styles from "./Marquee.module.less";

type Props = {
  items: string[];
  reverse?: boolean;
  className?: string;
};

const MARQUEE_PX_PER_SEC = 36;

export default function Marquee({ items, reverse = false, className }: Props) {
  const { isAdmin, mode } = useAdmin();
  const editMode = isAdmin && mode === "edit";
  const firstRowRef = useRef<HTMLUListElement | null>(null);
  const [durationSec, setDurationSec] = useState(58);

  useEffect(() => {
    const el = firstRowRef.current;
    if (!el) return;
    const update = () => {
      const width = el.scrollWidth;
      if (width > 0) {
        setDurationSec(Math.max(12, width / MARQUEE_PX_PER_SEC));
      }
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [items.length]);

  const row = (hidden: boolean) => (
    <ul
      ref={hidden ? undefined : firstRowRef}
      className={styles.row}
      aria-hidden={hidden || undefined}
    >
      {items.map((item, idx) => (
        <li key={`${idx}-${item}`} className={styles.item}>
          <span>{hidden ? item : <EditableText copyKey={`marquee.${idx}`} fallback={item} />}</span>
          <Sparkles className={styles.star} />
        </li>
      ))}
    </ul>
  );

  return (
    <div
      className={cx(
        styles.marquee,
        reverse && styles.reverse,
        editMode && styles.editMarquee,
        className
      )}
    >
      <div
        className={cx(styles.track, editMode && styles.editTrack)}
        style={{ animationDuration: `${durationSec}s` }}
      >
        {row(false)}
        {!editMode && row(true)}
      </div>
    </div>
  );
}
