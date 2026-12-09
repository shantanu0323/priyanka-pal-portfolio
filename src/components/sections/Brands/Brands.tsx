import { ArrowUpRight } from "lucide-react";
import EditableImage from "src/components/admin/EditableImage";
import EditableText from "src/components/admin/EditableText";
import { useRevealGroup } from "src/components/ui/PhotoLoader/PhotoLoader";
import Reveal from "src/components/ui/Reveal/Reveal";
import SectionHeading from "src/components/ui/SectionHeading/SectionHeading";
import { site } from "src/data/site";
import styles from "./Brands.module.less";

const { brands } = site;

export default function Brands() {
  const brandsReveal = useRevealGroup();

  return (
    <section className={styles.brands} aria-labelledby="brands-title">
      <div className={styles.inner}>
        <SectionHeading
          eyebrow={brands.eyebrow}
          title={
            <span id="brands-title">
              <EditableText copyKey="brands.title" fallback={brands.title} />
            </span>
          }
          description={brands.description}
          copyPrefix="brands"
        />
        <ul className={styles.grid}>
          {brands.items.map((b, i) => {
            const slug = b.slug ?? b.name.toLowerCase().replace(/\s+/g, "-");
            const slot = `brand.${slug}`;
            return (
              <Reveal as="li" key={b.name} preset="fadeUp" delay={i * 0.12}>
                <a href={b.url} target="_blank" rel="noopener noreferrer" className={styles.card}>
                  <EditableImage
                    slot={slot}
                    defaultSrc={b.photo.src}
                    defaultAlt={b.photo.alt}
                    label={`Brands · ${b.name}`}
                    aspectRatio="4 / 5"
                    loading="lazy"
                    fetchPriority={i === 0 ? "auto" : "low"}
                    controlsPosition="top-left"
                    loaderTone="dark"
                    loaderBehindOverlay
                    revealGroup={brandsReveal}
                    revealOrder={i}
                  />
                  <div className={styles.overlay}>
                    <span className={styles.arrow} aria-hidden>
                      <ArrowUpRight />
                    </span>
                    <ul className={styles.results}>
                      {b.results.map((r, ri) => (
                        <li key={ri}>
                          <EditableText copyKey={`brands.${slug}.result.${ri}`} fallback={r} />
                        </li>
                      ))}
                    </ul>
                    <h3>
                      <EditableText copyKey={`brands.${slug}.name`} fallback={b.name} />
                    </h3>
                    <p>
                      <EditableText copyKey={`brands.${slug}.type`} fallback={b.type} />
                    </p>
                  </div>
                </a>
              </Reveal>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
