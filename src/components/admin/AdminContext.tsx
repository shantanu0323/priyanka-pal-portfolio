import dynamic from "next/dynamic";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { fetchMe, fetchReviews, type AdminMode, type SiteReview } from "src/lib/cms";

const AdminOverlay = dynamic(() => import("./AdminOverlay"), { ssr: false });

const GUIDE_SEEN_KEY = "pib_admin_guide_seen_v1";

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
});

export function AdminProvider({ children }: { children: ReactNode }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checked, setChecked] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [mode, setMode] = useState<AdminMode>("view");
  const [reviews, setReviews] = useState<SiteReview[]>([]);
  const [tourActive, setTourActive] = useState(false);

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
