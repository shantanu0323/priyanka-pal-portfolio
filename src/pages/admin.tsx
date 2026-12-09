import {
  Check,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  Loader2,
  MessageSquare,
  Pencil,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useState } from "react";
import { useAdmin } from "src/components/admin/AdminContext";
import ImageEditorModal from "src/components/admin/ImageEditorModal";
import {
  SITE_IMAGE_SLOTS,
  useSiteImages,
  type SiteImageSlotMeta,
} from "src/components/admin/SiteImagesContext";
import { useSiteSettings } from "src/components/admin/SiteSettingsContext";
import Backdrop from "src/components/layout/Backdrop/Backdrop";
import {
  deleteMedia,
  deleteReview,
  fetchAuditLogs,
  fetchContent,
  fetchReviews,
  replaceSiteImage,
  resetSiteImage,
  restoreAuditLog,
  updateMedia,
  updateReview,
  updateSiteImage,
  uploadMedia,
  type AuditLogItem,
  type LocationSection,
  type SiteReview,
} from "src/lib/cms";
import { cx } from "src/lib/cx";
import styles from "src/styles/Admin.module.less";

const OAUTH_ERRORS: Record<string, string> = {
  unauthorized: "This Google account is not authorized for admin access.",
  google_not_configured: "Google Sign-In is not configured yet (missing GOOGLE_CLIENT_ID/SECRET).",
  invalid_state: "Sign-in session expired. Please try again.",
  token_exchange_failed: "Google Sign-In failed. Please try again.",
  userinfo_failed: "Could not read your Google profile. Please try again.",
};

export default function AdminDashboard() {
  const router = useRouter();
  const { isAdmin, checked, email, refreshReviews, refreshAuth } = useAdmin();
  const { resolveSlot, refreshImages } = useSiteImages();
  const { refreshSettings } = useSiteSettings();
  const [tab, setTab] = useState<"activity" | "feedback" | "media">("activity");
  const [filter, setFilter] = useState<"open" | "resolved" | "all">("open");
  const [reviews, setReviews] = useState<SiteReview[]>([]);
  const [sections, setSections] = useState<LocationSection[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadingSec, setUploadingSec] = useState<string | null>(null);
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [editingSlot, setEditingSlot] = useState<SiteImageSlotMeta | null>(null);
  const [loginEmail, setLoginEmail] = useState("priyankapal0311@gmail.com");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const queryErrorCode = typeof router.query.error === "string" ? router.query.error : null;
  const displayError =
    loginError || (queryErrorCode ? OAUTH_ERRORS[queryErrorCode] || "Sign-in failed." : null);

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
      await refreshAuth({ enterEdit: true });
      await router.push("/");
    } catch {
      setLoginError("Could not reach server.");
    } finally {
      setLoggingIn(false);
    }
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [revs, secs, logs] = await Promise.all([
        fetchReviews(),
        fetchContent("main", true),
        fetchAuditLogs("main", 100).catch(() => [] as AuditLogItem[]),
      ]);
      setReviews(revs);
      setSections(secs);
      setAuditLogs(logs);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    Promise.all([
      fetchReviews(),
      fetchContent("main", true),
      fetchAuditLogs("main", 100).catch(() => [] as AuditLogItem[]),
    ])
      .then(([revs, secs, logs]) => {
        if (!active) return;
        setReviews(revs);
        setSections(secs);
        setAuditLogs(logs);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const handleRestore = async (log: AuditLogItem) => {
    if (!window.confirm(`Restore state from before "${log.summary}"?`)) return;
    setRestoringId(log.id);
    try {
      await restoreAuditLog(log.id);
      await Promise.all([loadAll(), refreshImages(), refreshSettings()]);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Could not restore change.");
    } finally {
      setRestoringId(null);
    }
  };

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
          <div className={styles.headerActions}>
            {isAdmin && (
              <a href="/api/admin/export" className={styles.backBtn} download>
                <Download size={14} />
                Export backup
              </a>
            )}
            <Link href="/" className={styles.backBtn}>
              <ExternalLink size={14} />
              Open live site
            </Link>
          </div>
        </header>

        {!checked ? (
          <div className={styles.stateCard}>
            <Loader2 size={20} className={styles.spin} />
            <span>Checking Cloudflare Access session…</span>
          </div>
        ) : !isAdmin ? (
          <div className={styles.loginCard}>
            <h2>Sign in to Admin</h2>
            <p className={styles.loginSub}>
              Sign in with an authorized Google account to edit carousels or leave site feedback.
            </p>
            {displayError && <p className={styles.loginError}>{displayError}</p>}
            <a href="/api/auth/google" className={styles.googleBtn}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.11A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.6H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.4l3.99-3.11z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l3.99 3.11c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              <span>Continue with Google</span>
            </a>

            <details className={styles.passcodeDetails}>
              <summary>Or sign in with passcode</summary>
              <form className={styles.passcodeForm} onSubmit={handleLogin}>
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
                  />
                </label>
                <button
                  type="submit"
                  className={styles.loginBtn}
                  disabled={loggingIn || !loginPassword.trim()}
                >
                  {loggingIn ? "Signing in…" : "Sign in"}
                </button>
              </form>
            </details>
          </div>
        ) : (
          <>
            <div className={styles.tabs}>
              <button
                type="button"
                className={cx(styles.tab, tab === "activity" && styles.tabActive)}
                onClick={() => setTab("activity")}
              >
                <History size={15} />
                <span>Activity Log</span>
                {auditLogs.length > 0 && <span className={styles.count}>{auditLogs.length}</span>}
              </button>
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
            ) : tab === "activity" ? (
              <section className={styles.panel}>
                <div className={styles.secCard}>
                  <div className={styles.secHead}>
                    <div>
                      <h3>Change History &amp; Recovery</h3>
                      <p>
                        Every text, theme, and photo edit is logged here. Replaced or deleted photos
                        stay safely archived in R2 so you can restore anytime.
                      </p>
                    </div>
                    <button type="button" className={styles.actionBtn} onClick={loadAll}>
                      <RefreshCw size={13} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {auditLogs.length === 0 ? (
                    <div className={styles.stateCard}>
                      <p>No admin changes recorded yet.</p>
                    </div>
                  ) : (
                    <ul className={styles.auditList}>
                      {auditLogs.map((log) => {
                        const canRestore =
                          log.action !== "audit.restore" &&
                          (log.entityType === "site_setting" ||
                            log.entityType === "site_image" ||
                            log.entityType === "gallery_item");
                        const isRestoring = restoringId === log.id;
                        return (
                          <li key={log.id} className={styles.auditRow}>
                            <div className={styles.auditMain}>
                              <div className={styles.auditTop}>
                                <span className={styles.sectionBadge}>{log.action}</span>
                                <strong className={styles.auditSummary}>{log.summary}</strong>
                              </div>
                              <div className={styles.reviewMeta}>
                                <span>{log.actorEmail}</span>
                                <span>·</span>
                                <span>{new Date(log.createdAt).toLocaleString()}</span>
                              </div>
                            </div>
                            {canRestore && (
                              <button
                                type="button"
                                className={styles.actionBtn}
                                disabled={isRestoring}
                                onClick={() => handleRestore(log)}
                                title="Restore previous state"
                              >
                                {isRestoring ? (
                                  <Loader2 size={13} className={styles.spin} />
                                ) : (
                                  <RotateCcw size={13} />
                                )}
                                <span>{isRestoring ? "Restoring…" : "Restore"}</span>
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </section>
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
                <div className={styles.secCard}>
                  <div className={styles.secHead}>
                    <div>
                      <h3>Site Photos (Hero, About &amp; Brands)</h3>
                      <p>
                        Replace or adjust framing here, or edit directly on the{" "}
                        <Link href="/">live site in Edit mode</Link>.
                      </p>
                    </div>
                  </div>
                  <div className={styles.slotGrid}>
                    {SITE_IMAGE_SLOTS.map((meta) => {
                      const resolved = resolveSlot(meta.slot, meta.defaultSrc, meta.defaultAlt);
                      const isBusy = busySlot === meta.slot;
                      return (
                        <div key={meta.slot} className={styles.slotCard}>
                          <div className={styles.slotThumb}>
                            <img
                              src={resolved.src}
                              alt={resolved.alt}
                              style={{
                                objectPosition: `${resolved.focalX}% ${resolved.focalY}%`,
                                ...(resolved.scale !== 1
                                  ? {
                                      transform: `scale(${resolved.scale})`,
                                      transformOrigin: `${resolved.focalX}% ${resolved.focalY}%`,
                                    }
                                  : {}),
                              }}
                            />
                          </div>
                          <div className={styles.slotMeta}>
                            <strong>{meta.label}</strong>
                            <span>{resolved.isCustom ? "Customized" : "Default photo"}</span>
                          </div>
                          <div className={styles.slotActions}>
                            <label className={styles.uploadBtn}>
                              <input
                                type="file"
                                accept="image/*"
                                hidden
                                disabled={isBusy}
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = "";
                                  if (!file) return;
                                  setBusySlot(meta.slot);
                                  try {
                                    await replaceSiteImage(meta.slot, file);
                                    await refreshImages();
                                  } finally {
                                    setBusySlot(null);
                                  }
                                }}
                              />
                              {isBusy ? (
                                <Loader2 size={13} className={styles.spin} />
                              ) : (
                                <RefreshCw size={13} />
                              )}
                              <span>Replace</span>
                            </label>
                            <button
                              type="button"
                              className={styles.actionBtn}
                              disabled={isBusy}
                              onClick={() => setEditingSlot(meta)}
                            >
                              <Pencil size={13} />
                              <span>Edit</span>
                            </button>
                            {resolved.isCustom && (
                              <button
                                type="button"
                                className={cx(styles.actionBtn, styles.danger)}
                                disabled={isBusy}
                                onClick={async () => {
                                  if (!window.confirm(`Reset "${meta.label}" to default?`)) return;
                                  setBusySlot(meta.slot);
                                  try {
                                    await resetSiteImage(meta.slot);
                                    await refreshImages();
                                  } finally {
                                    setBusySlot(null);
                                  }
                                }}
                                aria-label={`Reset ${meta.label}`}
                                title="Reset to default"
                              >
                                <RotateCcw size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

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

      {editingSlot &&
        (() => {
          const resolved = resolveSlot(
            editingSlot.slot,
            editingSlot.defaultSrc,
            editingSlot.defaultAlt
          );
          return (
            <ImageEditorModal
              title={editingSlot.label}
              src={resolved.src}
              aspectRatio={editingSlot.aspectRatio}
              initialAlt={resolved.alt}
              initialFocalX={resolved.focalX}
              initialFocalY={resolved.focalY}
              initialScale={resolved.scale}
              canReset={resolved.isCustom}
              onReplaceFile={async (file) => {
                await replaceSiteImage(editingSlot.slot, file);
                await refreshImages();
              }}
              onSave={async (values) => {
                await updateSiteImage(editingSlot.slot, {
                  alt: values.alt,
                  focalX: values.focalX,
                  focalY: values.focalY,
                  scale: values.scale,
                });
                await refreshImages();
              }}
              onReset={async () => {
                await resetSiteImage(editingSlot.slot);
                await refreshImages();
              }}
              onClose={() => setEditingSlot(null)}
            />
          );
        })()}
    </>
  );
}
