import { ArrowUpRight } from "lucide-react";
import Reveal from "src/components/ui/Reveal/Reveal";
import { site } from "src/data/site";
import styles from "./Process.module.less";

const { process } = site;

export default function Process() {
  return (
    <section id="process" className={styles.section} aria-labelledby="process-title">
      <div className={styles.inner}>
        <div className={styles.sheet}>
          <div className={styles.left}>
            <Reveal preset="fadeUp">
              <div className={styles.eyebrow}>
                <span className={styles.rule} aria-hidden />
                <span>{process.eyebrow}</span>
              </div>
              <h2 id="process-title" className={styles.title}>
                {process.title} <em>{process.titleAccent}</em>
              </h2>
              <p className={styles.description}>{process.description}</p>
            </Reveal>

            <Reveal preset="fadeUp" delay={0.12} className={styles.leftFoot}>
              <ul className={styles.highlights}>
                {process.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
              <a href={process.cta.href} className={styles.cta}>
                <span>{process.cta.label}</span>
                <span className={styles.ctaArrow} aria-hidden>
                  <ArrowUpRight size={15} />
                </span>
              </a>
            </Reveal>
          </div>

          <ol className={styles.steps}>
            {process.steps.map((item, i) => (
              <Reveal
                as="li"
                key={item.step}
                preset="fadeUp"
                delay={i * 0.08}
                className={styles.row}
              >
                <span className={styles.num} aria-hidden>
                  {item.step}
                </span>
                <div className={styles.rowBody}>
                  <div className={styles.rowHead}>
                    <h3>{item.title}</h3>
                    <span className={styles.timing}>{item.timing}</span>
                  </div>
                  <p>{item.description}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
