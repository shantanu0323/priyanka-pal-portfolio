import { motion, useReducedMotion } from "framer-motion";
import { useId, type ReactNode } from "react";
import { cx } from "src/lib/cx";
import { ease } from "src/lib/motion";
import styles from "./BrushStroke.module.less";

type Props = {
  children: ReactNode;
  tone?: "light" | "dark";
  delay?: number;
  className?: string;
};

const random = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// A dry-brush swash built from individual bristle streaks. Generated once with a fixed
// seed so server and client render the same marks.
const bristles = (() => {
  const r = random(19);
  const count = 22;
  return Array.from({ length: count }, (_, i) => {
    const y = 10 + (i / (count - 1)) * 60 + (r() - 0.5) * 3;
    const edge = Math.abs(i / (count - 1) - 0.5) * 2;
    const start = 4 + r() * 30 * (0.4 + edge);
    const end = 396 - r() * 120 * (0.4 + edge * 0.8);
    const width = 1.4 + r() * 3.6 * (1 - edge * 0.5);
    const opacity = (0.45 + r() * 0.55) * (1 - edge * 0.35);
    const sag = (r() - 0.5) * 6;
    const dash =
      r() < 0.55 ? `${(20 + r() * 80).toFixed(1)} ${(2 + r() * 14).toFixed(1)}` : undefined;
    const f = (n: number) => n.toFixed(1);
    return {
      d: `M${f(start)} ${f(y + sag)} C ${f(start + 90)} ${f(y - 4 + sag)}, ${f(end - 120)} ${f(y + 3)}, ${f(end)} ${f(y - 2 - sag / 2)}`,
      width: width.toFixed(2),
      opacity: opacity.toFixed(2),
      dash,
    };
  });
})();

/** Wraps a word with a dry paint-brush swash that paints in (wipe + fade) when it scrolls into view. */
export default function BrushStroke({ children, tone = "light", delay = 0.4, className }: Props) {
  const reduceMotion = useReducedMotion();
  const filterId = `brush-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;

  return (
    <span className={cx(styles.wrap, className)}>
      {children}
      <svg
        className={cx(styles.stroke, styles[tone])}
        viewBox="0 0 400 80"
        preserveAspectRatio="none"
        aria-hidden
      >
        <defs>
          <filter id={filterId} x="-10%" y="-40%" width="120%" height="180%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.9 0.05"
              numOctaves={3}
              seed={4}
              result="streaks"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="streaks"
              scale={10}
              xChannelSelector="R"
              yChannelSelector="G"
              result="rough"
            />
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.02 0.9"
              numOctaves={2}
              seed={8}
              result="bristles"
            />
            <feColorMatrix
              in="bristles"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.2 2.3"
              result="gaps"
            />
            <feComposite in="rough" in2="gaps" operator="in" />
          </filter>
        </defs>
        <motion.g
          className={styles.paint}
          style={{ originX: 0, originY: 0.5 }}
          filter={`url(#${filterId})`}
          initial={reduceMotion ? false : { scaleX: 0, opacity: 0 }}
          whileInView={{ scaleX: 1, opacity: 1 }}
          viewport={{ once: true, margin: "0px 0px -60px 0px" }}
          transition={{
            scaleX: { duration: 1.1, ease, delay },
            opacity: { duration: 0.7, ease: "easeOut", delay },
          }}
        >
          {bristles.map((b, i) => (
            <path
              key={i}
              d={b.d}
              strokeWidth={b.width}
              strokeOpacity={b.opacity}
              strokeDasharray={b.dash}
            />
          ))}
        </motion.g>
      </svg>
    </span>
  );
}
