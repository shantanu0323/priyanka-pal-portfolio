import { ArrowUpRight } from "lucide-react";
import EditableText from "src/components/admin/EditableText";
import LabelTape from "src/components/ui/LabelTape/LabelTape";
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
                <span>
                  <EditableText copyKey="process.eyebrow" fallback={process.eyebrow} />
                </span>
              </div>
              <h2 id="process-title" className={styles.title}>
                <EditableText copyKey="process.title" fallback={process.title} />{" "}
                <em>
                  <EditableText copyKey="process.titleAccent" fallback={process.titleAccent} />
                </em>
              </h2>
              <p className={styles.description}>
                <EditableText
                  copyKey="process.description"
                  fallback={process.description}
                  multiline
                />
              </p>
            </Reveal>

            <Reveal preset="fadeUp" delay={0.12} className={styles.leftFoot}>
              <ul className={styles.highlights}>
                {process.highlights.map((h, i) => (
                  <li key={i}>
                    <EditableText copyKey={`process.highlight.${i}`} fallback={h} />
                  </li>
                ))}
              </ul>
              <a href={process.cta.href} className={styles.cta}>
                <span>
                  <EditableText copyKey="process.cta" fallback={process.cta.label} />
                </span>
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
                    <h3>
                      <EditableText copyKey={`process.step.${i}.title`} fallback={item.title} />
                    </h3>
                    <LabelTape
                      tone="accent"
                      tilt={i % 2 ? "right" : "left"}
                      className={styles.timing}
                    >
                      <EditableText copyKey={`process.step.${i}.timing`} fallback={item.timing} />
                    </LabelTape>
                  </div>
                  <p>
                    <EditableText
                      copyKey={`process.step.${i}.description`}
                      fallback={item.description}
                      multiline
                    />
                  </p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
