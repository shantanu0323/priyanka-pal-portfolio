import { motion, useScroll, useTransform } from "framer-motion";
import { Clapperboard, MapPin, Plane, Quote, UtensilsCrossed } from "lucide-react";
import { useRef } from "react";
import EditableImage from "src/components/admin/EditableImage";
import EditableText from "src/components/admin/EditableText";
import { useRevealGroup } from "src/components/ui/PhotoLoader/PhotoLoader";
import Reveal from "src/components/ui/Reveal/Reveal";
import SectionHeading from "src/components/ui/SectionHeading/SectionHeading";
import { site } from "src/data/site";
import HoloSheet from "src/components/ui/HoloSheet/HoloSheet";
import LabelTape from "src/components/ui/LabelTape/LabelTape";
import styles from "./About.module.less";

const { about } = site;
const factIcons = [MapPin, Plane, Clapperboard, UtensilsCrossed];

export default function About() {
  const aboutReveal = useRevealGroup();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [40, -40]);
  const ySmall = useTransform(scrollYProgress, [0, 1], [-30, 50]);

  return (
    <section id="about" className={styles.about}>
      <div className={styles.grid}>
        <div ref={ref} className={styles.media}>
          <Reveal>
            <motion.div className={styles.portrait} style={{ y }}>
              <HoloSheet>
                <EditableImage
                  slot="about.portrait"
                  defaultSrc={about.photo.src}
                  defaultAlt={about.photo.alt}
                  label="About · Main Portrait"
                  aspectRatio="3 / 4"
                  loading="lazy"
                  fetchPriority="auto"
                  controlsPosition="top-right"
                  revealGroup={aboutReveal}
                  revealOrder={0}
                />
              </HoloSheet>
            </motion.div>
          </Reveal>
          <Reveal delay={0.3} className={styles.polaroidWrap}>
            <motion.div className={styles.polaroid} style={{ y: ySmall }}>
              <div className={styles.polaroidPhoto}>
                <HoloSheet>
                  <EditableImage
                    slot="about.polaroid"
                    defaultSrc={about.photoSecondary.src}
                    defaultAlt={about.photoSecondary.alt}
                    label="About · Polaroid Photo"
                    aspectRatio="1 / 1"
                    loading="lazy"
                    fetchPriority="low"
                    compact
                    controlsPosition="top-right"
                    revealGroup={aboutReveal}
                    revealOrder={1}
                  />
                </HoloSheet>
              </div>
            </motion.div>
          </Reveal>
        </div>

        <div className={styles.text}>
          <SectionHeading eyebrow={about.eyebrow} title={about.title} copyPrefix="about" />
          <div className={styles.paragraphs}>
            {about.paragraphs.map((p, i) => (
              <Reveal key={i} delay={i * 0.08}>
                <p className={i === 0 ? styles.lead : undefined}>
                  <EditableText copyKey={`about.paragraph.${i}`} fallback={p} multiline />
                </p>
              </Reveal>
            ))}
          </div>

          <Reveal delay={0.2}>
            <blockquote className={styles.quote}>
              <Quote aria-hidden />
              <EditableText copyKey="about.quote" fallback={about.quote} multiline />
            </blockquote>
          </Reveal>

          <Reveal delay={0.25}>
            <ul className={styles.facts} aria-label="Quick facts">
              {about.facts.map((f, i) => {
                const Icon = factIcons[i % factIcons.length];
                return (
                  <li key={i}>
                    <LabelTape font="sans" tilt={i % 2 ? "right" : "left"}>
                      <Icon aria-hidden />
                      <EditableText copyKey={`about.fact.${i}`} fallback={f} />
                    </LabelTape>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
