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
            <svg
              className={styles.mark}
              viewBox="0 0 64 64"
              width="30"
              height="30"
              aria-hidden="true"
            >
              <rect className={styles.markTile} width="64" height="64" rx="14" />
              <g className={styles.markPrimary}>
                <rect x="12" y="12" width="5.4" height="36" rx="0.5" />
                <rect x="9.5" y="12" width="10.4" height="1.6" rx="0.4" />
                <rect x="9.5" y="46.4" width="10.4" height="1.6" rx="0.4" />
                <path d="M17.2 12h9.2c8.4 0 13.2 4.1 13.2 10.6S34.8 33.2 26.4 33.2h-9.2v-2.3h8.4c5.2 0 8-3 8-8.3s-2.8-8.3-8-8.3h-8.4z" />
              </g>
              <rect className={styles.markCutout} x="23" y="21" width="8.6" height="33" />
              <path
                className={styles.markCutoutStroke}
                d="M29 22h11c7.5 0 12 3.8 12 9.8s-4.5 9.8-12 9.8H29"
                fill="none"
                strokeWidth="5.5"
              />
              <g className={styles.markAccent}>
                <rect x="24.6" y="22.5" width="5.2" height="29.5" rx="0.5" />
                <rect x="22.2" y="22.5" width="10" height="1.5" rx="0.4" />
                <rect x="22.2" y="50.5" width="10" height="1.5" rx="0.4" />
                <path d="M29.6 22.5h8.8c7.8 0 12.2 3.8 12.2 9.7s-4.4 9.7-12.2 9.7h-8.8v-2.2h8c4.8 0 7.4-2.7 7.4-7.5s-2.6-7.5-7.4-7.5h-8z" />
              </g>
              <circle className={styles.markPrimary} cx="51.2" cy="49.5" r="2.8" />
            </svg>
            <span className={styles.wordmark}>
              {site.name.first} <span>{site.name.last}</span>
              <i>.</i>
            </span>
          </a>
          <span className={styles.edition} aria-hidden>
            Berlin
          </span>
        </div>

        <nav aria-label="Main" className={styles.links}>
          {links.map((l) => {
            const isActive = active === l.href;
            return (
              <a
                key={l.href}
                href={l.href}
                className={cx(styles.link, isActive && styles.active)}
                aria-current={isActive ? "true" : undefined}
              >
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
