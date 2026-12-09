import { motion } from "framer-motion";
import type { ReactNode } from "react";
import EditableText from "src/components/admin/EditableText";
import { cx } from "src/lib/cx";
import { fadeUp, lineReveal, stagger, viewportOnce } from "src/lib/motion";
import styles from "./SectionHeading.module.less";

type Props = {
  eyebrow: string;
  index?: string;
  title: ReactNode;
  description?: ReactNode;
  copyPrefix?: string;
  align?: "left" | "center";
  className?: string;
};

export default function SectionHeading({
  eyebrow,
  index,
  title,
  description,
  copyPrefix,
  align = "left",
  className,
}: Props) {
  const renderedEyebrow = copyPrefix ? (
    <EditableText copyKey={`${copyPrefix}.eyebrow`} fallback={eyebrow} />
  ) : (
    eyebrow
  );
  const renderedTitle =
    copyPrefix && typeof title === "string" ? (
      <EditableText copyKey={`${copyPrefix}.title`} fallback={title} />
    ) : (
      title
    );
  const renderedDescription =
    copyPrefix && typeof description === "string" ? (
      <EditableText copyKey={`${copyPrefix}.description`} fallback={description} multiline />
    ) : (
      description
    );

  return (
    <motion.header
      className={cx(styles.heading, styles[align], className)}
      variants={stagger(0.12)}
      initial="hidden"
      whileInView="visible"
      viewport={viewportOnce}
    >
      <motion.p className={styles.eyebrow} variants={fadeUp}>
        {index && <span className={styles.index}>{index}</span>}
        <span className={styles.rule} />
        {renderedEyebrow}
      </motion.p>
      <h2 className={styles.title}>
        <span className={styles.mask}>
          <motion.span className={styles.line} variants={lineReveal}>
            {renderedTitle}
          </motion.span>
        </span>
      </h2>
      {renderedDescription && (
        <motion.p className={styles.description} variants={fadeUp}>
          {renderedDescription}
        </motion.p>
      )}
    </motion.header>
  );
}
