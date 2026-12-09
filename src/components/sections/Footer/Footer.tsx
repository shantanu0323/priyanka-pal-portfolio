import { ArrowUp } from "lucide-react";
import EditableText from "src/components/admin/EditableText";
import Instagram from "src/components/ui/InstagramIcon/InstagramIcon";
import Reveal from "src/components/ui/Reveal/Reveal";
import { site } from "src/data/site";
import styles from "./Footer.module.less";

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <Reveal preset="fadeIn" className={styles.inner}>
        <p>
          <EditableText copyKey="footer.copyright" fallback={site.footer.copyright} />
        </p>
        <div className={styles.links}>
          <a href={site.instagram} target="_blank" rel="noopener noreferrer">
            <Instagram aria-hidden /> {site.instagramHandle}
          </a>
          <a href="#top">
            {site.footer.backToTop} <ArrowUp aria-hidden />
          </a>
        </div>
      </Reveal>
    </footer>
  );
}
