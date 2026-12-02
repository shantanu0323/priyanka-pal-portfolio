import type { ReactNode } from "react";
import { DM_Serif_Display, Plus_Jakarta_Sans } from "next/font/google";
import { cx } from "src/lib/cx";
import styles from "./AppShell.module.less";

const display = DM_Serif_Display({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});
const body = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

/** Root wrapper: provides font variables and base typography to the whole app. */
export default function AppShell({ children }: { children: ReactNode }) {
  return <div className={cx(styles.shell, display.variable, body.variable)}>{children}</div>;
}
