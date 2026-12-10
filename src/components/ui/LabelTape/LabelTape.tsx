import type { ReactNode } from "react";
import { cx } from "src/lib/cx";
import styles from "./LabelTape.module.less";

type Props = {
  children: ReactNode;
  tone?: "ink" | "accent";
  tilt?: "left" | "right";
  font?: "serif" | "sans";
  className?: string;
};

/** Label-maker tape: solid strip with italic serif text and a slight tilt. Used instead of pills. */
export default function LabelTape({
  children,
  tone = "ink",
  tilt = "left",
  font = "serif",
  className,
}: Props) {
  return (
    <span className={cx(styles.tape, styles[tone], styles[tilt], styles[font], className)}>
      {children}
    </span>
  );
}
