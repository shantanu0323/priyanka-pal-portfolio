export type MediaItem = {
  id: string;
  sectionId: string;
  type: "video" | "photo";
  mediaUrl: string;
  posterUrl: string | null;
  title: string;
  caption: string;
  locationTag: string;
  position: number;
  visible: boolean;
  createdAt: string;
  updatedAt: string;
};

export type LocationSection = {
  id: string;
  site: string;
  slug: string;
  title: string;
  subtitle: string;
  position: number;
  visible: boolean;
  items: MediaItem[];
};

export type SiteReview = {
  id: string;
  site: string;
  pagePath: string;
  sectionId: string;
  targetLabel: string;
  xPct: number;
  yPct: number;
  note: string;
  device: string;
  authorEmail: string;
  status: "open" | "resolved";
  planeIssueId: string | null;
  createdAt: string;
  resolvedAt: string | null;
};

export type AdminMe = {
  isAdmin: boolean;
  email: string | null;
};

export type AdminMode = "view" | "edit" | "review";

const LARGE_FILE_BYTES = 40 * 1024 * 1024;

export function getFileWarning(file: File): string | null {
  if (file.size > LARGE_FILE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `${file.name} is ${mb} MB. Exported MP4 reels under 40 MB play faster on mobile and save R2 space.`;
  }
  return null;
}

export function detectDevice(): string {
  if (typeof window === "undefined") return "desktop";
  const ua = navigator.userAgent;
  if (/iPhone|Android.*Mobile/i.test(ua)) return "mobile";
  if (/iPad|Tablet/i.test(ua)) return "tablet";
  return window.innerWidth < 768 ? "mobile" : "desktop";
}

/**
 * Captures a lightweight WebP poster frame from a local video File directly in the browser ($0).
 * Falls back cleanly to null if the browser cannot decode the codec (e.g. HEVC on some desktops).
 */
export async function captureVideoPoster(file: File): Promise<File | null> {
  if (!file.type.startsWith("video/") || typeof document === "undefined") return null;

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    let settled = false;
    const finish = (result: File | null) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      video.removeAttribute("src");
      video.load();
      resolve(result);
    };

    const timeout = window.setTimeout(() => finish(null), 6000);

    video.onloadeddata = () => {
      try {
        const target = Math.min(0.5, Number.isFinite(video.duration) ? video.duration * 0.1 : 0.2);
        video.currentTime = target;
      } catch {
        window.clearTimeout(timeout);
        finish(null);
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timeout);
      try {
        const width = Math.min(video.videoWidth || 720, 720);
        const ratio =
          video.videoHeight && video.videoWidth ? video.videoHeight / video.videoWidth : 16 / 9;
        const height = Math.round(width * ratio);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return finish(null);
        ctx.drawImage(video, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) return finish(null);
            finish(new File([blob], "poster.webp", { type: "image/webp" }));
          },
          "image/webp",
          0.8
        );
      } catch {
        finish(null);
      }
    };

    video.onerror = () => {
      window.clearTimeout(timeout);
      finish(null);
    };
  });
}

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = (await res.json()) as { error?: string };
      if (err.error) message = err.error;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function fetchMe(): Promise<AdminMe> {
  try {
    const res = await fetch("/api/me", { credentials: "same-origin" });
    if (!res.ok) return { isAdmin: false, email: null };
    return (await res.json()) as AdminMe;
  } catch {
    return { isAdmin: false, email: null };
  }
}

export async function fetchContent(
  site = "main",
  includeHidden = false
): Promise<LocationSection[]> {
  try {
    const qs = new URLSearchParams({ site });
    if (includeHidden) qs.set("includeHidden", "1");
    const res = await fetch(`/api/content?${qs.toString()}`, { credentials: "same-origin" });
    if (!res.ok) return [];
    const data = (await res.json()) as { sections?: LocationSection[] };
    return data.sections ?? [];
  } catch {
    return [];
  }
}

export async function createSection(input: {
  site?: string;
  title: string;
  subtitle?: string;
}): Promise<LocationSection> {
  const res = await fetch("/api/admin/sections", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ section: LocationSection }>(res);
  return data.section;
}

export async function updateSection(
  id: string,
  patch: { title?: string; subtitle?: string; visible?: boolean }
): Promise<LocationSection> {
  const res = await fetch(`/api/admin/sections/${encodeURIComponent(id)}`, {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  });
  const data = await parseJson<{ section: LocationSection }>(res);
  return data.section;
}

export async function deleteSection(id: string): Promise<void> {
  const res = await fetch(`/api/admin/sections/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  await parseJson(res);
}

export async function uploadMedia(input: {
  sectionId: string;
  file: File;
  title?: string;
  caption?: string;
  locationTag?: string;
}): Promise<MediaItem> {
  const poster = await captureVideoPoster(input.file);
  const form = new FormData();
  form.set("sectionId", input.sectionId);
  form.set("file", input.file);
  if (poster) form.set("poster", poster);
  if (input.title) form.set("title", input.title);
  if (input.caption) form.set("caption", input.caption);
  if (input.locationTag) form.set("locationTag", input.locationTag);

  const res = await fetch("/api/admin/media", {
    method: "POST",
    credentials: "same-origin",
    body: form,
  });
  const data = await parseJson<{ item: MediaItem }>(res);
  return data.item;
}

export async function replaceMedia(id: string, file: File): Promise<MediaItem> {
  const poster = await captureVideoPoster(file);
  const form = new FormData();
  form.set("file", file);
  if (poster) form.set("poster", poster);

  const res = await fetch(`/api/admin/media/${encodeURIComponent(id)}/replace`, {
    method: "PUT",
    credentials: "same-origin",
    body: form,
  });
  const data = await parseJson<{ item: MediaItem }>(res);
  return data.item;
}

export async function updateMedia(
  id: string,
  patch: {
    title?: string;
    caption?: string;
    locationTag?: string;
    visible?: boolean;
    sectionId?: string;
  }
): Promise<MediaItem> {
  const res = await fetch(`/api/admin/media/${encodeURIComponent(id)}`, {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  });
  const data = await parseJson<{ item: MediaItem }>(res);
  return data.item;
}

export async function deleteMedia(id: string): Promise<void> {
  const res = await fetch(`/api/admin/media/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  await parseJson(res);
}

export async function reorderContent(payload: {
  sections?: Array<{ id: string; position: number }>;
  media?: Array<{ id: string; sectionId: string; position: number }>;
}): Promise<void> {
  const res = await fetch("/api/admin/reorder", {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  await parseJson(res);
}

export async function fetchReviews(site?: string): Promise<SiteReview[]> {
  const qs = site ? `?site=${encodeURIComponent(site)}` : "";
  const res = await fetch(`/api/admin/reviews${qs}`, { credentials: "same-origin" });
  const data = await parseJson<{ reviews: SiteReview[] }>(res);
  return data.reviews ?? [];
}

export async function createReview(input: {
  site?: string;
  pagePath: string;
  sectionId: string;
  targetLabel: string;
  xPct: number;
  yPct: number;
  note: string;
  device?: string;
}): Promise<SiteReview> {
  const res = await fetch("/api/admin/reviews", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...input, device: input.device ?? detectDevice() }),
  });
  const data = await parseJson<{ review: SiteReview }>(res);
  return data.review;
}

export async function updateReview(
  id: string,
  patch: { status?: "open" | "resolved"; note?: string }
): Promise<SiteReview> {
  const res = await fetch(`/api/admin/reviews/${encodeURIComponent(id)}`, {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  });
  const data = await parseJson<{ review: SiteReview }>(res);
  return data.review;
}

export async function deleteReview(id: string): Promise<void> {
  const res = await fetch(`/api/admin/reviews/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  await parseJson(res);
}
