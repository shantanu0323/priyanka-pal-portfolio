import { ArrowUpRight, Play } from "lucide-react";
import EditableImage from "src/components/admin/EditableImage";
import Button from "src/components/ui/Button/Button";
import Instagram from "src/components/ui/InstagramIcon/InstagramIcon";
import Reveal from "src/components/ui/Reveal/Reveal";
import SectionHeading from "src/components/ui/SectionHeading/SectionHeading";
import { site } from "src/data/site";
import styles from "./Reels.module.less";

const { reels } = site;

export default function Reels() {
  return (
    <section id="reels" className={styles.reels}>
      <div className={styles.head}>
        <SectionHeading
          eyebrow={reels.eyebrow}
          index="03"
          title={reels.title}
          description={reels.description}
        />
        <Reveal className={styles.more}>
          <Button href={reels.more.href} external variant="outline" icon={<Instagram />}>
            {reels.more.label}
          </Button>
        </Reveal>
      </div>

      <ul className={styles.track}>
        {reels.items.map((r, i) => {
          const url = `https://www.instagram.com/${r.kind}/${r.code}/`;
          return (
            <Reveal as="li" key={r.code} delay={i * 0.08} className={styles.item}>
              <a href={url} target="_blank" rel="noopener noreferrer" className={styles.card}>
                <div className={styles.thumb}>
                  <EditableImage
                    slot={`reel.${r.code}`}
                    defaultSrc={r.photo.src}
                    defaultAlt={r.photo.alt}
                    label={`Reels · ${r.title}`}
                    aspectRatio="4 / 5"
                    loading="lazy"
                    compact
                    controlsPosition="bottom-right"
                  />
                  <div className={styles.thumbTop}>
                    {r.brand && <span className={styles.brandPill}>{r.brand}</span>}
                    <span className={styles.arrow} aria-hidden>
                      <ArrowUpRight size={15} />
                    </span>
                  </div>
                  {r.kind === "reel" && (
                    <span className={styles.reelBadge} aria-hidden>
                      <Play size={11} fill="currentColor" />
                      <span>Reel</span>
                    </span>
                  )}
                </div>

                <div className={styles.cardBody}>
                  {r.meta && <span className={styles.metaLine}>{r.meta}</span>}
                  <h3>{r.title}</h3>
                  <p className={styles.caption}>{r.caption}</p>
                </div>

                <div className={styles.cardFooter}>
                  <Instagram />
                  <span>{r.kind === "reel" ? "Watch on Instagram" : "View on Instagram"}</span>
                  <ArrowUpRight size={13} className={styles.footerArrow} aria-hidden />
                </div>
              </a>
            </Reveal>
          );
        })}
      </ul>
    </section>
  );
}
