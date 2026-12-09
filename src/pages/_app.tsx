import "src/styles/globals.less";
import { MotionConfig } from "framer-motion";
import type { AppProps } from "next/app";
import { AdminProvider } from "src/components/admin/AdminContext";
import { SiteImagesProvider } from "src/components/admin/SiteImagesContext";
import { SiteSettingsProvider } from "src/components/admin/SiteSettingsContext";
import AppShell from "src/components/layout/AppShell/AppShell";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <MotionConfig reducedMotion="user">
      <SiteSettingsProvider>
        <AdminProvider>
          <SiteImagesProvider>
            <AppShell>
              <Component {...pageProps} />
            </AppShell>
          </SiteImagesProvider>
        </AdminProvider>
      </SiteSettingsProvider>
    </MotionConfig>
  );
}
