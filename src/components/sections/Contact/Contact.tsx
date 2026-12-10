import { ArrowUpRight, Check, Copy, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useAdmin } from "src/components/admin/AdminContext";
import EditableText from "src/components/admin/EditableText";
import { useSiteSettings } from "src/components/admin/SiteSettingsContext";
import Instagram from "src/components/ui/InstagramIcon/InstagramIcon";
import Magnetic from "src/components/ui/Magnetic/Magnetic";
import Reveal from "src/components/ui/Reveal/Reveal";
import WordReveal from "src/components/ui/WordReveal/WordReveal";
import { mailto, site } from "src/data/site";
import { cx } from "src/lib/cx";
import styles from "./Contact.module.less";

const { contact, email, instagram, instagramHandle: handle } = site;

export default function Contact() {
  const { isAdmin, mode } = useAdmin();
  const { getCopy } = useSiteSettings();
  const editMode = isAdmin && mode === "edit";
  const [copied, setCopied] = useState(false);

  const contactTitle = getCopy("contact.title", contact.title);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
    } catch {
      window.location.href = mailto(contact.emailSubject, contact.emailBody);
    }
  };

  return (
    <section id="contact" className={styles.contact}>
      <div className={styles.panel} data-nav-surface="dark">
        <Reveal>
          <p className={styles.eyebrow}>
            <EditableText copyKey="contact.eyebrow" fallback={contact.eyebrow} />
          </p>
        </Reveal>
        {editMode ? (
          <h2 className={styles.title}>
            <EditableText copyKey="contact.title" fallback={contact.title} />
          </h2>
        ) : (
          <WordReveal
            text={contactTitle}
            className={styles.title}
            delay={0.05}
            brushWord="memorable"
          />
        )}
        <Reveal delay={0.1}>
          <p className={styles.description}>
            <EditableText copyKey="contact.description" fallback={contact.description} multiline />
          </p>
        </Reveal>

        <div className={styles.ornament} aria-hidden="true">
          <span className={styles.ornamentLine} />
          <Sparkles size={14} className={styles.ornamentStar} />
          <span className={styles.ornamentLine} />
        </div>

        <Reveal delay={0.15} className={styles.correspondence}>
          <div className={styles.emailRow}>
            <Magnetic strength={0.2}>
              <a
                href={mailto(contact.emailSubject, contact.emailBody)}
                className={styles.emailDisplay}
              >
                <span>{email}</span>
                <span className={styles.emailArrow} aria-hidden>
                  <ArrowUpRight size={20} />
                </span>
              </a>
            </Magnetic>

            <button
              type="button"
              onClick={copy}
              className={cx(styles.copyPill, copied && styles.copyPillDone)}
              aria-label={copied ? contact.copiedLabel : contact.copyLabel}
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>
                {copied ? (
                  contact.copiedLabel
                ) : (
                  <EditableText copyKey="contact.copyLabel" fallback={contact.copyLabel} />
                )}
              </span>
            </button>
          </div>

          <a
            href={instagram}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.socialLink}
          >
            <Instagram />
            <span className={styles.socialLabel}>
              <EditableText copyKey="contact.instagramLabel" fallback={contact.instagramLabel} />
            </span>
            <span className={styles.socialHandle}>{handle}</span>
            <ArrowUpRight size={14} className={styles.socialArrow} aria-hidden />
          </a>
        </Reveal>

        <Reveal delay={0.2}>
          <p className={styles.colophon}>
            <span>Berlin, Germany</span>
            <span aria-hidden>·</span>
            <span>Available worldwide</span>
            <span aria-hidden>·</span>
            <strong>Replies within 24h</strong>
          </p>
        </Reveal>

        <span className={styles.status} role="status" aria-live="polite">
          {copied ? contact.copiedLabel : ""}
        </span>
      </div>
    </section>
  );
}
