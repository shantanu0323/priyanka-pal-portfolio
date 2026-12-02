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

type AdminContextValue = {
  isAdmin: boolean;
  checked: boolean;
  email: string | null;
  mode: AdminMode;
  setMode: (mode: AdminMode) => void;
  reviews: SiteReview[];
  refreshReviews: () => Promise<void>;
};

const AdminContext = createContext<AdminContextValue>({
  isAdmin: false,
  checked: false,
  email: null,
  mode: "view",
  setMode: () => {},
  reviews: [],
  refreshReviews: async () => {},
});

export function AdminProvider({ children }: { children: ReactNode }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checked, setChecked] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [mode, setMode] = useState<AdminMode>("view");
  const [reviews, setReviews] = useState<SiteReview[]>([]);

  const refreshReviews = useCallback(async () => {
    try {
      const list = await fetchReviews("main");
      setReviews(list);
    } catch {
      // ignore if offline / non-admin
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchMe().then((me) => {
      if (!active) return;
      setIsAdmin(me.isAdmin);
      setEmail(me.email);
      setChecked(true);
      if (me.isAdmin) {
        refreshReviews();
      }
    });
    return () => {
      active = false;
    };
  }, [refreshReviews]);

  const value = useMemo<AdminContextValue>(
    () => ({ isAdmin, checked, email, mode, setMode, reviews, refreshReviews }),
    [isAdmin, checked, email, mode, reviews, refreshReviews]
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
