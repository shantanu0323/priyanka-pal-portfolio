import {
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import Head from "next/head";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAdmin } from "src/components/admin/AdminContext";
import Backdrop from "src/components/layout/Backdrop/Backdrop";
import {
  deleteMedia,
  deleteReview,
  fetchContent,
  fetchReviews,
  updateMedia,
  updateReview,
  uploadMedia,
  type LocationSection,
  type SiteReview,
} from "src/lib/cms";
import { cx } from "src/lib/cx";
import styles from "src/styles/Admin.module.less";

export default function AdminDashboard() {
  const { isAdmin, checked, email, refreshReviews } = useAdmin();
  const [tab, setTab] = useState<"feedback" | "media">("feedback");
  const [filter, setFilter] = useState<"open" | "resolved" | "all">("open");
  const [reviews, setReviews] = useState<SiteReview[]>([]);
  const [sections, setSections] = useState<LocationSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingSec, setUploadingSec] = useState<string | null>(null);
  const [loginEmail, setLoginEmail] = useState("priyankapal0311@gmail.com");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginPassword.trim() || loggingIn) return;
    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setLoginError(data.error || "Sign in failed.");
        return;
      }
      window.location.reload();
    } catch {
      setLoginError("Could not reach server.");
    } finally {
      setLoggingIn(false);
    }
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [revs, secs] = await Promise.all([fetchReviews(), fetchContent("main", true)]);
      setReviews(revs);
      setSections(secs);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    Promise.all([fetchReviews(), fetchContent("main", true)])
      .then(([revs, secs]) => {
        if (!active) return;
        setReviews(revs);
        setSections(secs);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const filteredReviews = reviews.filter((r) => (filter === "all" ? true : r.status === filter));
  const openCount = reviews.filter((r) => r.status === "open").length;

  const toggleReviewStatus = async (r: SiteReview) => {
    const next = r.status === "open" ? "resolved" : "open";
    await updateReview(r.id, { status: next });
    await Promise.all([loadAll(), refreshReviews()]);
  };

  const handleDeleteReview = async (id: string) => {
    if (!window.confirm("Delete this feedback note?")) return;
    await deleteReview(id);
    await Promise.all([loadAll(), refreshReviews()]);
  };

  const handleQuickUpload = async (sectionId: string, files: FileList | null) => {
    if (!files?.length) return;
    setUploadingSec(sectionId);
    try {
      for (const file of Array.from(files)) {
        await uploadMedia({ sectionId, file });
      }
      await loadAll();
    } finally {
      setUploadingSec(null);
    }
  };

  return (
    <>
      <Head>
        <title>Admin · priyankainberlin</title>
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      <Backdrop />
      <main className={styles.page}>
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>priyankainberlin OS · Admin</span>
            <h1>Dashboard</h1>
            {email && <p className={styles.sub}>Signed in as {email}</p>}
          </div>
          <Link href="/" className={styles.backBtn}>
            <ExternalLink size={14} />
            Open live site
          </Link>
        </header>

        {!checked ? (
          <div className={styles.stateCard}>
            <Loader2 size={20} className={styles.spin} />
            <span>Checking Cloudflare Access session…</span>
          </div>
        ) : !isAdmin ? (
          <form className={styles.loginCard} onSubmit={handleLogin}>
            <h2>Sign in to Admin</h2>
            <p className={styles.loginSub}>
              Enter your email and admin passcode to edit carousels or leave site feedback.
            </p>
            <label className={styles.field}>
              <span>Email</span>
              <input
                type="email"
                autoComplete="username"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
            </label>
            <label className={styles.field}>
              <span>Passcode</span>
              <input
                type="password"
                autoComplete="current-password"
                placeholder="Enter admin passcode"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
                autoFocus
              />
            </label>
            {loginError && <p className={styles.loginError}>{loginError}</p>}
            <button
              type="submit"
              className={styles.loginBtn}
              disabled={loggingIn || !loginPassword.trim()}
            >
              {loggingIn ? "Signing in…" : "Sign in"}
            </button>
          </form>
        ) : (
          <>
            <div className={styles.tabs}>
              <button
                type="button"
                className={cx(styles.tab, tab === "feedback" && styles.tabActive)}
                onClick={() => setTab("feedback")}
              >
                <MessageSquare size={15} />
                <span>Feedback Inbox</span>
                {openCount > 0 && <span className={styles.count}>{openCount}</span>}
              </button>
              <button
                type="button"
                className={cx(styles.tab, tab === "media" && styles.tabActive)}
                onClick={() => setTab("media")}
              >
                <Upload size={15} />
                <span>Media &amp; Drafts</span>
              </button>
            </div>

            {loading ? (
              <div className={styles.stateCard}>
                <Loader2 size={20} className={styles.spin} />
                <span>Loading…</span>
              </div>
            ) : tab === "feedback" ? (
              <section className={styles.panel}>
                <div className={styles.filterBar}>
                  {(["open", "resolved", "all"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={cx(styles.filterBtn, filter === f && styles.filterActive)}
                      onClick={() => setFilter(f)}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                {filteredReviews.length === 0 ? (
                  <div className={styles.stateCard}>
                    <p>No {filter === "all" ? "" : filter} feedback notes yet.</p>
                  </div>
                ) : (
                  <ul className={styles.reviewList}>
                    {filteredReviews.map((r) => {
                      const jumpHref = `${r.pagePath}${r.sectionId ? `#${r.sectionId}` : ""}`;
                      return (
                        <li
                          key={r.id}
                          className={cx(
                            styles.reviewCard,
                            r.status === "resolved" && styles.reviewResolved
                          )}
                        >
                          <div className={styles.reviewTop}>
                            <span className={styles.sectionBadge}>
                              {r.targetLabel || r.pagePath}
                            </span>
                            <div className={styles.reviewMeta}>
                              <span>{r.device}</span>
                              <span>·</span>
                              <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                              {r.planeIssueId && (
                                <span className={styles.planeBadge}>{r.planeIssueId}</span>
                              )}
                            </div>
                          </div>
                          <p className={styles.reviewNote}>{r.note}</p>
                          <div className={styles.reviewActions}>
                            <Link href={jumpHref} className={styles.actionLink}>
                              <ExternalLink size={13} />
                              Jump to section
                            </Link>
                            <button
                              type="button"
                              className={styles.actionBtn}
                              onClick={() => toggleReviewStatus(r)}
                            >
                              {r.status === "open" ? (
                                <>
                                  <Check size={13} /> Mark resolved
                                </>
                              ) : (
                                <>
                                  <RotateCcw size={13} /> Reopen
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              className={cx(styles.actionBtn, styles.danger)}
                              onClick={() => handleDeleteReview(r.id)}
                              aria-label="Delete feedback"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            ) : (
              <section className={styles.panel}>
                {sections.length === 0 ? (
                  <div className={styles.stateCard}>
                    <p>
                      No location sections yet. Open the{" "}
                      <Link href="/">live site in Edit mode</Link> to add your first location
                      carousel.
                    </p>
                  </div>
                ) : (
                  <div className={styles.sectionGrid}>
                    {sections.map((sec) => (
                      <div key={sec.id} className={styles.secCard}>
                        <div className={styles.secHead}>
                          <div>
                            <h3>
                              {sec.title}{" "}
                              {!sec.visible && <span className={styles.draftTag}>Hidden</span>}
                            </h3>
                            <p>{sec.items.length} item(s)</p>
                          </div>
                          <label className={styles.uploadBtn}>
                            <input
                              type="file"
                              accept="video/*,image/*"
                              multiple
                              hidden
                              disabled={uploadingSec === sec.id}
                              onChange={(e) => {
                                handleQuickUpload(sec.id, e.target.files);
                                e.target.value = "";
                              }}
                            />
                            {uploadingSec === sec.id ? (
                              <Loader2 size={14} className={styles.spin} />
                            ) : (
                              <Upload size={14} />
                            )}
                            <span>Upload</span>
                          </label>
                        </div>

                        <ul className={styles.mediaList}>
                          {sec.items.map((m) => (
                            <li key={m.id} className={styles.mediaRow}>
                              <span className={styles.mediaTitle}>
                                {m.title ||
                                  m.caption ||
                                  `${m.type.toUpperCase()} #${m.position + 1}`}
                                {!m.visible && <span className={styles.draftTag}>Hidden</span>}
                              </span>
                              <div className={styles.rowActions}>
                                <button
                                  type="button"
                                  className={styles.actionBtn}
                                  onClick={async () => {
                                    await updateMedia(m.id, { visible: !m.visible });
                                    await loadAll();
                                  }}
                                >
                                  {m.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                                </button>
                                <button
                                  type="button"
                                  className={cx(styles.actionBtn, styles.danger)}
                                  onClick={async () => {
                                    if (!window.confirm("Delete this item?")) return;
                                    await deleteMedia(m.id);
                                    await loadAll();
                                  }}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}
