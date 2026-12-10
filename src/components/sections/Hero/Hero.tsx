import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowDown, ArrowUpRight, Play } from "lucide-react";
import { useRef } from "react";
import EditableImage from "src/components/admin/EditableImage";
import EditableText from "src/components/admin/EditableText";
import { useSiteSettings } from "src/components/admin/SiteSettingsContext";
import BrushStroke from "src/components/ui/BrushStroke/BrushStroke";
import Button from "src/components/ui/Button/Button";
import HoloSheet from "src/components/ui/HoloSheet/HoloSheet";
import LabelTape from "src/components/ui/LabelTape/LabelTape";
import { useRevealGroup } from "src/components/ui/PhotoLoader/PhotoLoader";
import TiltCard from "src/components/ui/TiltCard/TiltCard";
import { site } from "src/data/site";
import { ease, fadeUp, lineReveal, stagger } from "src/lib/motion";
import styles from "./Hero.module.less";

const { hero, name } = site;

export default function Hero() {
  const { stats } = useSiteSettings();
  const heroReveal = useRevealGroup();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const yBack = useTransform(scrollYProgress, [0, 1], [0, -120]);
  const yFront = useTransform(scrollYProgress, [0, 1], [0, 60]);
  const [main, second, third] = hero.photos;

  const formatStat = (idx: number, fallback: string) => {
    const item = stats.items[idx];
    if (!item) return fallback;
    const dec = item.decimals ?? 0;
    return `${item.value.toFixed(dec)}${item.suffix ?? ""}`;
  };
  const badgePrimaryValue = formatStat(0, hero.badge.value);
  const followersValue = formatStat(3, "");

  return (
    <section id="top" ref={ref} className={styles.hero}>
      <motion.div
        className={styles.copy}
        variants={stagger(0.1, 0.1)}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={fadeUp}>
          <LabelTape tone="accent">
            <EditableText copyKey="hero.eyebrow" fallback={hero.eyebrow} />
          </LabelTape>
        </motion.div>

        <h1 className={styles.title}>
          <span className={styles.mask}>
            <motion.span className={styles.line} variants={lineReveal}>
              <EditableText copyKey="name.first" fallback={name.first} />
            </motion.span>
          </span>
          <span className={styles.mask}>
            <motion.span className={styles.line} variants={lineReveal}>
              <BrushStroke delay={1.1}>
                <em>
                  <EditableText copyKey="name.last" fallback={name.last} />
                </em>
                .
              </BrushStroke>
            </motion.span>
          </span>
        </h1>

        <motion.p className={styles.headline} variants={fadeUp}>
          <EditableText copyKey="hero.headline" fallback={hero.headline} multiline />
        </motion.p>
        <motion.p className={styles.supporting} variants={fadeUp}>
          <EditableText copyKey="hero.supporting" fallback={hero.supporting} multiline />
        </motion.p>

        <motion.div className={styles.ctas} variants={fadeUp}>
          <Button href={hero.primaryCta.href} magnetic icon={<ArrowUpRight />}>
            <EditableText copyKey="hero.primaryCta" fallback={hero.primaryCta.label} />
          </Button>
          <Button href={hero.secondaryCta.href} variant="ghost" magnetic icon={<Play />}>
            <EditableText copyKey="hero.secondaryCta" fallback={hero.secondaryCta.label} />
          </Button>
        </motion.div>
      </motion.div>

      <div className={styles.visual}>
        <motion.div
          className={styles.back}
          style={{ y: yBack }}
          initial={{ opacity: 0, rotate: -14, x: 40 }}
          animate={{ opacity: 1, rotate: -8, x: 0 }}
          transition={{ duration: 1.1, delay: 0.5, ease }}
        >
          <HoloSheet>
            <EditableImage
              slot="hero.back-left"
              defaultSrc={second.src}
              defaultAlt={second.alt}
              label="Hero · Back Left Photo"
              aspectRatio="3 / 4"
              className={styles.photo}
              loading="eager"
              fetchPriority="auto"
              compact
              controlsPosition="top-left"
              revealGroup={heroReveal}
              revealOrder={1}
            />
          </HoloSheet>
        </motion.div>
        <motion.div
          className={styles.backRight}
          style={{ y: yBack }}
          initial={{ opacity: 0, rotate: 14, x: -40 }}
          animate={{ opacity: 1, rotate: 7, x: 0 }}
          transition={{ duration: 1.1, delay: 0.6, ease }}
        >
          <HoloSheet>
            <EditableImage
              slot="hero.back-right"
              defaultSrc={third.src}
              defaultAlt={third.alt}
              label="Hero · Back Right Photo"
              aspectRatio="3 / 4"
              className={styles.photo}
              loading="eager"
              fetchPriority="auto"
              compact
              controlsPosition="bottom-right"
              revealGroup={heroReveal}
              revealOrder={2}
            />
          </HoloSheet>
        </motion.div>
        <motion.div
          className={styles.front}
          style={{ y: yFront }}
          initial={{ opacity: 0, y: 60, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 1.1, delay: 0.3, ease }}
        >
          <TiltCard className={styles.card}>
            <HoloSheet>
              <EditableImage
                slot="hero.main"
                defaultSrc={main.src}
                defaultAlt={main.alt}
                label="Hero · Front Photo"
                aspectRatio="4 / 5"
                className={styles.photo}
                loading="eager"
                fetchPriority="high"
                controlsPosition="top-left"
                revealGroup={heroReveal}
                revealOrder={0}
              />
            </HoloSheet>
          </TiltCard>
        </motion.div>

        <motion.div
          className={styles.badge}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1, ease }}
        >
          <div className={styles.badgeTicket}>
            {followersValue && (
              <>
                <span className={styles.badgeFrom}>
                  <strong>{followersValue}</strong>
                  <span>
                    <EditableText
                      copyKey="hero.badgeFollowers.label"
                      fallback={hero.badgeFollowers.label}
                    />
                  </span>
                </span>
              </>
            )}
            <span className={styles.badgeTo}>
              <strong>
                <EditableText copyKey="hero.badge.value" fallback={badgePrimaryValue} />
              </strong>
              <span>
                <EditableText copyKey="hero.badge.label" fallback={hero.badge.label} />
              </span>
            </span>
          </div>
        </motion.div>
      </div>

      <a href="#about" className={styles.scroll} aria-label="Scroll to About">
        <ArrowDown />
      </a>
    </section>
  );
}
