import { useEffect, useSyncExternalStore } from "react";
import styles from "./ThemeSwitcher.module.less";

type ThemeId = "burgundy" | "amalfi" | "sea" | "olive" | "gallery" | "como";

const THEMES: Array<{ id: ThemeId; label: string; swatches: [string, string, string] }> = [
  {
    id: "burgundy",
    label: "Burgundy & Champagne",
    swatches: ["#f0ddc3", "#290a17", "#ce593b"],
  },
  {
    id: "amalfi",
    label: "Amalfi Sunshine",
    swatches: ["#fff8dc", "#154c79", "#f07126"],
  },
  {
    id: "sea",
    label: "Mediterranean Sea",
    swatches: ["#e6f4f3", "#0b4f56", "#0e9aa7"],
  },
  {
    id: "olive",
    label: "Botanical Olive & Honey",
    swatches: ["#edf2ea", "#1b3b2b", "#c88a1e"],
  },
  {
    id: "gallery",
    label: "Crisp Gallery White",
    swatches: ["#ffffff", "#241e1c", "#c13554"],
  },
  {
    id: "como",
    label: "Como Morning (Soft)",
    swatches: ["#f6f2eb", "#465955", "#c98165"],
  },
];

const STORAGE_KEY = "priyanka-theme-preview";
const CHANGE_EVENT = "priyanka-theme-change";

const readTheme = (): ThemeId => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
    if (saved && THEMES.some((t) => t.id === saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return "burgundy";
};

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(CHANGE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(CHANGE_EVENT, cb);
  };
};

/** Temporary floating theme dropdown so themes can be compared live on the page. */
export default function ThemeSwitcher() {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "burgundy" as ThemeId);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const onChange = (next: ThemeId) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    document.documentElement.dataset.theme = next;
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };

  const active = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  return (
    <div className={styles.wrap} role="region" aria-label="Theme preview switcher">
      <span className={styles.swatches} aria-hidden>
        {active.swatches.map((hex) => (
          <span key={hex} className={styles.dot} style={{ background: hex }} />
        ))}
      </span>
      <label htmlFor="theme-switcher-select" className={styles.label}>
        Theme
      </label>
      <select
        id="theme-switcher-select"
        className={styles.select}
        value={theme}
        onChange={(e) => onChange(e.target.value as ThemeId)}
      >
        {THEMES.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </select>
    </div>
  );
}
