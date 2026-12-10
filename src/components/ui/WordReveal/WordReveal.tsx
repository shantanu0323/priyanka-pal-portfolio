import { motion } from "framer-motion";
import BrushStroke from "src/components/ui/BrushStroke/BrushStroke";
import { lineReveal, stagger, viewportOnce } from "src/lib/motion";
import styles from "./WordReveal.module.less";

type Props = {
  text: string;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  delay?: number;
  /** A word (matched without trailing punctuation) to paint a dry-brush swash behind. */
  brushWord?: string;
  brushTone?: "light" | "dark";
};

const bare = (word: string) => word.replace(/[^\p{L}\p{N}'-]/gu, "").toLowerCase();

/** Splits text into words that slide up one after another from behind a mask. */
export default function WordReveal({
  text,
  as = "h2",
  className,
  delay = 0,
  brushWord,
  brushTone = "dark",
}: Props) {
  const Tag = motion[as];
  const words = text.split(" ");
  return (
    <Tag
      className={className}
      aria-label={text}
      variants={stagger(0.06, delay)}
      initial="hidden"
      whileInView="visible"
      viewport={viewportOnce}
    >
      {words.map((word, i) => {
        const masked = (
          <span key={`${word}-${i}`} className={styles.mask} aria-hidden>
            <motion.span className={styles.word} variants={lineReveal}>
              {word}
            </motion.span>
          </span>
        );
        const space = i < words.length - 1 ? " " : null;
        if (brushWord && bare(word) === bare(brushWord)) {
          return (
            <span key={`${word}-${i}`}>
              <BrushStroke tone={brushTone} delay={delay + i * 0.06 + 0.5}>
                {masked}
              </BrushStroke>
              {space}
            </span>
          );
        }
        return (
          <span key={`${word}-${i}`}>
            {masked}
            {space}
          </span>
        );
      })}
    </Tag>
  );
}
