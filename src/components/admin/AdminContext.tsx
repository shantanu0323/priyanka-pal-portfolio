import dynamic from "next/dynamic";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { fetchMe, fetchReviews, type AdminMode, type SiteReview } from "src/lib/cms";

const AdminOverlay = dynamic(() => import("./AdminOverlay"), { ssr: false });

const GUIDE_SEEN_KEY = "pib_admin_guide_seen_v1";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

type AdminContextValue = {
  isAdmin: boolean;
  checked: boolean;
  email: string | null;
  mode: AdminMode;
  setMode: (mode: AdminMode) => void;
  reviews: SiteReview[];
  refreshReviews: () => Promise<void>;
  refreshAuth: (options?: { enterEdit?: boolean }) => Promise<void>;
  tourActive: boolean;
  startTour: () => void;
  closeTour: () => void;
  saveStatus: SaveStatus;
  saveMessage: string | null;
  trackSave: <T>(label: string, fn: () => Promise<T>) => Promise<T>;
};

const AdminContext = createContext<AdminContextValue>({
  isAdmin: false,
  checked: false,
  email: null,
  mode: "view",
  setMode: () => {},
  reviews: [],
  refreshReviews: async () => {},
  refreshAuth: async () => {},
  tourActive: false,
  startTour: () => {},
  closeTour: () => {},
  saveStatus: "idle",
  saveMessage: null,
  trackSave: async (_label, fn) => fn(),
});

export function AdminProvider({ children }: { children: ReactNode }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checked, setChecked] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [mode, setMode] = useState<AdminMode>("view");
  const [reviews, setReviews] = useState<SiteReview[]>([]);
  const [tourActive, setTourActive] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const pendingSavesRef = useRef(0);
  const clearTimerRef = useRef<number | null>(null);

  const trackSave = useCallback(async <T,>(label: string, fn: () => Promise<T>): Promise<T> => {
    if (clearTimerRef.current) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    pendingSavesRef.current += 1;
    setSaveStatus("saving");
    setSaveMessage(label);
    try {
      const result = await fn();
      pendingSavesRef.current = Math.max(0, pendingSavesRef.current - 1);
      if (pendingSavesRef.current === 0) {
        setSaveStatus("saved");
        setSaveMessage("All changes saved");
        clearTimerRef.current = window.setTimeout(() => {
          setSaveStatus("idle");
          setSaveMessage(null);
        }, 4000);
      }
      return result;
    } catch (err) {
      pendingSavesRef.current = Math.max(0, pendingSavesRef.current - 1);
      setSaveStatus("error");
      setSaveMessage(err instanceof Error ? err.message : "Could not save change");
      throw err;
    }
  }, []);

  useEffect(() => {
    if (saveStatus !== "saving") return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveStatus]);

  const startTour = useCallback(() => {
    setTourActive(true);
  }, []);

  const closeTour = useCallback(() => {
    setTourActive(false);
    try {
      window.localStorage.setItem(GUIDE_SEEN_KEY, "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshReviews = useCallback(async () => {
    try {
      const list = await fetchReviews("main");
      setReviews(list);
    } catch {
      // ignore if offline / non-admin
    }
  }, []);

  const refreshAuth = useCallback(
    async (options?: { enterEdit?: boolean }) => {
      const me = await fetchMe();
      setIsAdmin(me.isAdmin);
      setEmail(me.email);
      setChecked(true);
      if (me.isAdmin) {
        refreshReviews();
        if (options?.enterEdit) {
          setMode("edit");
          let seen = false;
          try {
            seen = window.localStorage.getItem(GUIDE_SEEN_KEY) === "1";
          } catch {
            // ignore storage errors
          }
          if (!seen) {
            setTourActive(true);
          }
        }
      }
    },
    [refreshReviews]
  );

  useEffect(() => {
    let active = true;
    fetchMe().then((me) => {
      if (!active) return;
      setIsAdmin(me.isAdmin);
      setEmail(me.email);
      setChecked(true);
      if (me.isAdmin) {
        refreshReviews();

        const params = new URLSearchParams(window.location.search);
        if (params.get("admin") === "1") {
          setMode("edit");
          params.delete("admin");
          const nextQs = params.toString();
          const cleanUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ""}${window.location.hash}`;
          window.history.replaceState({}, "", cleanUrl);

          let seen = false;
          try {
            seen = window.localStorage.getItem(GUIDE_SEEN_KEY) === "1";
          } catch {
            // ignore storage errors
          }
          if (!seen) {
            setTourActive(true);
          }
        }
      }
    });
    return () => {
      active = false;
    };
  }, [refreshReviews]);

  const value = useMemo<AdminContextValue>(
    () => ({
      isAdmin,
      checked,
      email,
      mode,
      setMode,
      reviews,
      refreshReviews,
      refreshAuth,
      tourActive,
      startTour,
      closeTour,
      saveStatus,
      saveMessage,
      trackSave,
    }),
    [
      isAdmin,
      checked,
      email,
      mode,
      reviews,
      refreshReviews,
      refreshAuth,
      tourActive,
      startTour,
      closeTour,
      saveStatus,
      saveMessage,
      trackSave,
    ]
  );

  return (
    <AdminContext.Provider value={value}>
      {children}
      {isAdmin && <AdminOverlay />}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  return useContext(AdminContext);
}
