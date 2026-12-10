import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { site } from "src/data/site";
import { cx } from "src/lib/cx";
import { ease } from "src/lib/motion";
import styles from "./Nav.module.less";

const { links, cta } = site.nav;

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [overDark, setOverDark] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");
  const lastScrollY = useRef(0);

  useEffect(() => {
    lastScrollY.current = window.scrollY;

    const updateNav = () => {
      const y = window.scrollY;
      setScrolled(y > 24);

      const darkSections = document.querySelectorAll<HTMLElement>('[data-nav-surface="dark"]');
      let isOverDark = false;
      darkSections.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top <= 48 && rect.bottom >= 48) {
          isOverDark = true;
        }
      });
      setOverDark(isOverDark);

      const delta = y - lastScrollY.current;
      if (y <= 60) {
        setHidden(false);
      } else if (delta > 6) {
        setHidden(true);
      } else if (delta < -6) {
        setHidden(false);
      }
      lastScrollY.current = y;
    };

    updateNav();
    window.addEventListener("scroll", updateNav, { passive: true });
    window.addEventListener("resize", updateNav, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateNav);
      window.removeEventListener("resize", updateNav);
    };
  }, []);

  useEffect(() => {
    const sections = links
      .map((l) => document.querySelector(l.href))
      .filter((el): el is Element => el !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(`#${e.target.id}`);
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    document.body.classList.toggle("no-scroll", open);
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);

  return (
    <header
      className={cx(
        styles.nav,
        (scrolled || open) && styles.scrolled,
        scrolled && overDark && !open && styles.overDark,
        hidden && !open && styles.hidden
      )}
      onFocus={() => setHidden(false)}
    >
      <div className={styles.inner}>
        <div className={styles.brand}>
          <a href="#top" className={styles.logo} onClick={close}>
            {site.name.first} <span>{site.name.last}</span>
            <i>.</i>
          </a>
          <span className={styles.edition} aria-hidden>
            Berlin
          </span>
        </div>

        <nav aria-label="Main" className={styles.links}>
          {links.map((l, i) => {
            const isActive = active === l.href;
            return (
              <a
                key={l.href}
                href={l.href}
                className={cx(styles.link, isActive && styles.active)}
                aria-current={isActive ? "true" : undefined}
              >
                <span className={styles.index} aria-hidden>
                  0{i + 1}
                </span>
                <span>{l.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="nav-active-line"
                    className={styles.indicator}
                    transition={{ duration: 0.4, ease }}
                  />
                )}
              </a>
            );
          })}
        </nav>

        <a href={cta.href} className={styles.cta}>
          <span>{cta.label}</span>
          <span className={styles.ctaArrow} aria-hidden>
            <ArrowUpRight size={14} />
          </span>
        </a>

        <button
          type="button"
          className={styles.toggle}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-menu"
            aria-label="Mobile"
            className={styles.mobile}
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.35, ease }}
          >
            {links.map((l, i) => (
              <motion.a
                key={l.href}
                href={l.href}
                onClick={close}
                className={styles.mobileLink}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.05, duration: 0.4, ease }}
              >
                <span>0{i + 1}</span>
                {l.label}
              </motion.a>
            ))}
            <a href={cta.href} onClick={close} className={styles.mobileCta}>
              {cta.label} →
            </a>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
