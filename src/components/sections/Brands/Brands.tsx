import { ArrowUpRight } from "lucide-react";
import EditableImage from "src/components/admin/EditableImage";
import Reveal from "src/components/ui/Reveal/Reveal";
import SectionHeading from "src/components/ui/SectionHeading/SectionHeading";
import { site } from "src/data/site";
import styles from "./Brands.module.less";

const { brands } = site;

export default function Brands() {
  return (
    <section className={styles.brands} aria-labelledby="brands-title">
      <div className={styles.inner}>
        <SectionHeading
          eyebrow={brands.eyebrow}
          title={<span id="brands-title">{brands.title}</span>}
          description={brands.description}
        />
        <ul className={styles.grid}>
          {brands.items.map((b, i) => {
            const slot = `brand.${b.slug ?? b.name.toLowerCase().replace(/\s+/g, "-")}`;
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
                    controlsPosition="top-left"
                  />
                  <div className={styles.overlay}>
                    <span className={styles.arrow} aria-hidden>
                      <ArrowUpRight />
                    </span>
                    <ul className={styles.results}>
                      {b.results.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                    <h3>{b.name}</h3>
                    <p>{b.type}</p>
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
