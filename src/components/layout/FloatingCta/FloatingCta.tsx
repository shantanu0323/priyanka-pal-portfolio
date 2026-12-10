import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import { site } from "src/data/site";
import { ease } from "src/lib/motion";
import styles from "./FloatingCta.module.less";

const { cta } = site.nav;

export default function FloatingCta() {
  const [pastHero, setPastHero] = useState(false);
  const [contactInView, setContactInView] = useState(false);

  useEffect(() => {
    const onScroll = () => setPastHero(window.scrollY > window.innerHeight * 0.85);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const contact = document.querySelector(cta.href);
    const observer = contact
      ? new IntersectionObserver(([entry]) => setContactInView(entry.isIntersecting), {
          rootMargin: "0px 0px -20% 0px",
        })
      : null;
    if (contact) observer?.observe(contact);

    return () => {
      window.removeEventListener("scroll", onScroll);
      observer?.disconnect();
    };
  }, []);

  const visible = pastHero && !contactInView;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className={styles.wrap}
          initial={{ opacity: 0, y: 24, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.92 }}
          transition={{ duration: 0.45, ease }}
          whileTap={{ scale: 0.96 }}
        >
          <a href={cta.href} className={styles.cta}>
            <span className={styles.dot} aria-hidden />
            <span>{cta.label}</span>
            <span className={styles.arrow} aria-hidden>
              <ArrowUpRight size={15} />
            </span>
          </a>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
