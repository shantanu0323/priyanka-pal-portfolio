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

export type SiteImageOverride = {
  slot: string;
  site: string;
  mediaUrl: string | null;
  alt: string | null;
  focalX: number;
  focalY: number;
  scale: number;
  updatedAt: string;
};

export type GalleryItem = {
  id: string;
  site: string;
  mediaUrl: string | null;
  thumbUrl: string | null;
  fallbackSrc: string | null;
  alt: string;
  caption: string;
  wide: boolean;
  focalX: number;
  focalY: number;
  scale: number;
  position: number;
  visible: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AuditLogItem = {
  id: string;
  site: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  before: unknown;
  after: unknown;
  createdAt: string;
};

export type SiteImagesPayload = {
  slots: Record<string, SiteImageOverride>;
  gallery: GalleryItem[] | null;
};

export type StatItem = {
  value: number;
  decimals?: number;
  suffix?: string;
  label: string;
};

export type StatsSettings = {
  items: StatItem[];
  note: string;
};

export type PackageItem = {
  name: string;
  price: string;
  priceNote: string;
  features: string[];
  highlight?: boolean;
  cta: string;
};

export type PackagesSettings = {
  description: string;
  highlightLabel: string;
  items: PackageItem[];
};

export type ReelSettingsItem = {
  id: string;
  url: string;
  kind: "reel" | "p";
  title: string;
  brand?: string;
  meta?: string;
  caption: string;
  defaultPhotoSrc?: string;
  defaultPhotoAlt?: string;
};

export type ReelsSettings = {
  items: ReelSettingsItem[];
};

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

export function isImageFile(file: File): boolean {
  return (
    file.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp|avif|gif)$/i.test(file.name)
  );
}

export function isVideoFile(file: File): boolean {
  return file.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv|avi|3gp)$/i.test(file.name);
}

function isHeicFile(file: File): boolean {
  return /image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

async function decodeHeicToJpeg(file: File): Promise<File> {
  try {
    const mod = await import("heic2any");
    const heic2any = mod.default;
    const converted = await heic2any({
      blob: file,
      toType: "image/jpeg",
      quality: 0.95,
    });
    const blob = Array.isArray(converted) ? converted[0] : converted;
    const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

/**
 * Resizes an image only if larger than `maxDimension` and encodes a crisp WebP (fallback JPEG).
 * Also auto-converts iPhone HEIC/HEIF photos (which Chrome cannot render in <img>) to WebP.
 */
export async function optimizeImageFile(
  file: File,
  maxDimension = 2400,
  quality = 0.92
): Promise<File> {
  if (
    typeof document === "undefined" ||
    !isImageFile(file) ||
    file.type === "image/svg+xml" ||
    file.type === "image/gif"
  ) {
    return file;
  }

  const renderToWebp = (sourceFile: File): Promise<File | null> =>
    new Promise((resolve) => {
      const url = URL.createObjectURL(sourceFile);
      const img = new Image();
      img.decoding = "async";

      const cleanup = () => URL.revokeObjectURL(url);

      img.onload = () => {
        cleanup();
        try {
          const srcW = img.naturalWidth || img.width;
          const srcH = img.naturalHeight || img.height;
          if (!srcW || !srcH) return resolve(null);

          const longest = Math.max(srcW, srcH);
          const ratio = longest > maxDimension ? maxDimension / longest : 1;
          const targetW = Math.max(1, Math.round(srcW * ratio));
          const targetH = Math.max(1, Math.round(srcH * ratio));

          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          if (!ctx) return resolve(null);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, 0, 0, targetW, targetH);

          const baseName = sourceFile.name.replace(/\.[^.]+$/, "") || "photo";
          canvas.toBlob(
            (webpBlob) => {
              if (webpBlob && webpBlob.type === "image/webp" && webpBlob.size > 0) {
                if (ratio === 1 && !isHeicFile(file) && webpBlob.size >= sourceFile.size) {
                  return resolve(sourceFile);
                }
                return resolve(new File([webpBlob], `${baseName}.webp`, { type: "image/webp" }));
              }
              canvas.toBlob(
                (jpgBlob) => {
                  if (
                    !jpgBlob ||
                    (ratio === 1 && !isHeicFile(file) && jpgBlob.size >= sourceFile.size)
                  ) {
                    return resolve(sourceFile);
                  }
                  resolve(new File([jpgBlob], `${baseName}.jpg`, { type: "image/jpeg" }));
                },
                "image/jpeg",
                quality
              );
            },
            "image/webp",
            quality
          );
        } catch {
          resolve(null);
        }
      };

      img.onerror = () => {
        cleanup();
        resolve(null);
      };

      img.src = url;
    });

  // First try native decoding (fast in Safari for HEIC, and in all browsers for JPEG/PNG/WebP).
  const direct = await renderToWebp(file);
  if (direct) return direct;

  // Fallback for Chrome/Firefox on HEIC/HEIF: decode via heic2any then encode crisp WebP.
  if (isHeicFile(file)) {
    const decoded = await decodeHeicToJpeg(file);
    if (decoded !== file) {
      const converted = await renderToWebp(decoded);
      if (converted) return converted;
      return decoded;
    }
  }

  return file;
}

/**
 * Loads an image from a URL, rotates it by a multiple of 90 degrees on a canvas,
 * and returns a crisp WebP File ready for upload.
 */
export async function rotateImageFromUrl(
  src: string,
  degrees: number,
  filename = "photo-rotated.webp"
): Promise<File> {
  const normalized = ((degrees % 360) + 360) % 360;
  if (normalized === 0) {
    throw new Error("No rotation applied.");
  }

  const res = await fetch(src, { credentials: "same-origin" });
  if (!res.ok) {
    throw new Error(`Could not load photo for rotation (${res.status})`);
  }
  const sourceBlob = await res.blob();
  const objectUrl = URL.createObjectURL(sourceBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.decoding = "async";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode photo for rotation."));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const swap = normalized === 90 || normalized === 270;
    const canvas = document.createElement("canvas");
    canvas.width = swap ? srcH : srcW;
    canvas.height = swap ? srcW : srcH;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((normalized * Math.PI) / 180);
    ctx.drawImage(img, -srcW / 2, -srcH / 2);

    const outBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(
        (b) => {
          if (b && b.size > 0) return resolve(b);
          canvas.toBlob((jpg) => resolve(jpg), "image/jpeg", 0.95);
        },
        "image/webp",
        0.95
      );
    });
    if (!outBlob) throw new Error("Could not encode rotated photo.");
    const ext = outBlob.type === "image/webp" ? "webp" : "jpg";
    const safeName = filename.replace(/\.[^.]+$/, "") + `.${ext}`;
    return new File([outBlob], safeName, { type: outBlob.type || "image/webp" });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Transcodes / compresses a video in the browser via WebCodecs (Mediabunny, $0) to a
 * web-ready H.264 + AAC MP4 with Fast Start (moov atom at the start) and max 1080p resolution.
 * Falls back cleanly to the original file if WebCodecs is unavailable or the codec cannot be decoded.
 */
export async function optimizeVideoFile(file: File): Promise<File> {
  if (
    typeof window === "undefined" ||
    !isVideoFile(file) ||
    typeof VideoEncoder === "undefined" ||
    typeof VideoDecoder === "undefined"
  ) {
    return file;
  }

  let input: { dispose: () => void } | null = null;
  try {
    const {
      ALL_FORMATS,
      BlobSource,
      BufferTarget,
      Conversion,
      Input,
      Mp4OutputFormat,
      Output,
      QUALITY_MEDIUM,
    } = await import("mediabunny");

    const mbInput = new Input({
      source: new BlobSource(file),
      formats: ALL_FORMATS,
    });
    input = mbInput;

    const videoTrack = await mbInput.getPrimaryVideoTrack();
    if (!videoTrack) return file;

    const [displayW, displayH, codec] = await Promise.all([
      videoTrack.getDisplayWidth(),
      videoTrack.getDisplayHeight(),
      videoTrack.getCodec(),
    ]);

    const isLandscape = displayW >= displayH;
    const maxW = isLandscape ? 1920 : 1080;
    const maxH = isLandscape ? 1080 : 1920;
    const scale = Math.min(1, maxW / (displayW || maxW), maxH / (displayH || maxH));
    const needsResize = scale < 0.99;

    const targetW = needsResize ? Math.max(2, Math.round((displayW * scale) / 2) * 2) : undefined;
    const targetH = needsResize ? Math.max(2, Math.round((displayH * scale) / 2) * 2) : undefined;

    const isMp4 = file.type === "video/mp4" || /\.mp4$/i.test(file.name);
    const isAvc = codec === "avc";
    const forceTranscode = needsResize || !isAvc || file.size > 12 * 1024 * 1024;

    const target = new BufferTarget();
    const output = new Output({
      format: new Mp4OutputFormat({ fastStart: "in-memory" }),
      target,
    });

    const conversion = await Conversion.init({
      input: mbInput,
      output,
      tracks: "primary",
      showWarnings: false,
      video: {
        codec: "avc",
        quality: QUALITY_MEDIUM,
        ...(targetW && targetH ? { width: targetW, height: targetH, fit: "contain" as const } : {}),
        forceTranscode,
      },
      audio: {
        codec: "aac",
        quality: QUALITY_MEDIUM,
      },
    });

    if (!conversion.isValid) {
      return file;
    }

    await conversion.execute();

    const buffer = target.buffer;
    if (!buffer || buffer.byteLength === 0) {
      return file;
    }

    // Keep the original if it was already a compact H.264 MP4 and re-encoding made it larger
    if (isMp4 && isAvc && !needsResize && buffer.byteLength >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "video";
    return new File([buffer], `${baseName}.mp4`, { type: "video/mp4" });
  } catch {
    return file;
  } finally {
    input?.dispose();
  }
}

/**
 * Captures a lightweight WebP poster frame from a local video File directly in the browser ($0).
 * Falls back cleanly to null if the browser cannot decode the codec (e.g. HEVC on some desktops).
 */
export async function captureVideoPoster(file: File): Promise<File | null> {
  if (!isVideoFile(file) || typeof document === "undefined") return null;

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

async function prepareCarouselMedia(file: File): Promise<{ file: File; poster: File | null }> {
  if (isImageFile(file)) {
    const optimized = await optimizeImageFile(file, 1200, 0.86);
    return { file: optimized, poster: null };
  }
  if (isVideoFile(file)) {
    const optimized = await optimizeVideoFile(file);
    const poster =
      (await captureVideoPoster(optimized)) ??
      (optimized !== file ? await captureVideoPoster(file) : null);
    return { file: optimized, poster };
  }
  return { file, poster: null };
}

export async function uploadMedia(input: {
  sectionId: string;
  file: File;
  title?: string;
  caption?: string;
  locationTag?: string;
}): Promise<MediaItem> {
  const { file, poster } = await prepareCarouselMedia(input.file);
  const form = new FormData();
  form.set("sectionId", input.sectionId);
  form.set("file", file);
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

export async function replaceMedia(id: string, inputFile: File): Promise<MediaItem> {
  const { file, poster } = await prepareCarouselMedia(inputFile);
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

export async function fetchSiteImages(
  site = "main",
  includeHidden = false
): Promise<SiteImagesPayload> {
  try {
    const qs = new URLSearchParams({ site });
    if (includeHidden) qs.set("includeHidden", "1");
    const res = await fetch(`/api/site-images?${qs.toString()}`, { credentials: "same-origin" });
    if (!res.ok) return { slots: {}, gallery: null };
    const data = (await res.json()) as Partial<SiteImagesPayload>;
    return {
      slots: data.slots ?? {},
      gallery: data.gallery ?? null,
    };
  } catch {
    return { slots: {}, gallery: null };
  }
}

export async function replaceSiteImage(
  slot: string,
  file: File,
  meta?: { alt?: string; focalX?: number; focalY?: number; scale?: number; site?: string }
): Promise<SiteImageOverride> {
  const optimized = await optimizeImageFile(file, 2400, 0.92);
  const form = new FormData();
  form.set("file", optimized);
  if (meta?.site) form.set("site", meta.site);
  if (meta?.alt !== undefined) form.set("alt", meta.alt);
  if (meta?.focalX !== undefined) form.set("focalX", String(meta.focalX));
  if (meta?.focalY !== undefined) form.set("focalY", String(meta.focalY));
  if (meta?.scale !== undefined) form.set("scale", String(meta.scale));

  const res = await fetch(`/api/admin/site-images/${encodeURIComponent(slot)}`, {
    method: "PUT",
    credentials: "same-origin",
    body: form,
  });
  const data = await parseJson<{ image: SiteImageOverride }>(res);
  return data.image;
}

export async function updateSiteImage(
  slot: string,
  patch: { alt?: string | null; focalX?: number; focalY?: number; scale?: number; site?: string }
): Promise<SiteImageOverride> {
  const res = await fetch(`/api/admin/site-images/${encodeURIComponent(slot)}`, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  });
  const data = await parseJson<{ image: SiteImageOverride }>(res);
  return data.image;
}

export async function resetSiteImage(slot: string): Promise<void> {
  const res = await fetch(`/api/admin/site-images/${encodeURIComponent(slot)}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  await parseJson(res);
}

export async function seedGallery(
  items: Array<{ id?: string; fallbackSrc: string; alt: string; caption: string; wide?: boolean }>,
  site = "main"
): Promise<GalleryItem[]> {
  const res = await fetch("/api/admin/gallery/seed", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ site, items }),
  });
  const data = await parseJson<{ gallery: GalleryItem[] }>(res);
  return data.gallery;
}

export async function uploadGalleryItem(input: {
  file: File;
  caption?: string;
  alt?: string;
  wide?: boolean;
  site?: string;
}): Promise<GalleryItem> {
  const [fullFile, thumbFile] = await Promise.all([
    optimizeImageFile(input.file, 2400, 0.92),
    optimizeImageFile(input.file, 960, 0.9),
  ]);
  const form = new FormData();
  form.set("file", fullFile);
  form.set("thumb", thumbFile);
  if (input.site) form.set("site", input.site);
  if (input.caption) form.set("caption", input.caption);
  if (input.alt) form.set("alt", input.alt);
  if (input.wide !== undefined) form.set("wide", input.wide ? "1" : "0");

  const res = await fetch("/api/admin/gallery", {
    method: "POST",
    credentials: "same-origin",
    body: form,
  });
  const data = await parseJson<{ item: GalleryItem }>(res);
  return data.item;
}

export async function replaceGalleryItem(id: string, file: File): Promise<GalleryItem> {
  const [fullFile, thumbFile] = await Promise.all([
    optimizeImageFile(file, 2400, 0.92),
    optimizeImageFile(file, 960, 0.9),
  ]);
  const form = new FormData();
  form.set("file", fullFile);
  form.set("thumb", thumbFile);
  const res = await fetch(`/api/admin/gallery/${encodeURIComponent(id)}/replace`, {
    method: "PUT",
    credentials: "same-origin",
    body: form,
  });
  const data = await parseJson<{ item: GalleryItem }>(res);
  return data.item;
}

export async function updateGalleryItem(
  id: string,
  patch: {
    caption?: string;
    alt?: string;
    wide?: boolean;
    focalX?: number;
    focalY?: number;
    scale?: number;
    visible?: boolean;
    resetImage?: boolean;
  }
): Promise<GalleryItem> {
  const res = await fetch(`/api/admin/gallery/${encodeURIComponent(id)}`, {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  });
  const data = await parseJson<{ item: GalleryItem }>(res);
  return data.item;
}

export async function reorderGalleryItems(
  items: Array<{ id: string; position: number }>
): Promise<void> {
  const res = await fetch("/api/admin/gallery/reorder", {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ items }),
  });
  await parseJson(res);
}

export async function deleteGalleryItem(id: string): Promise<void> {
  const res = await fetch(`/api/admin/gallery/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  await parseJson(res);
}

export async function fetchSiteSettings(site = "main"): Promise<Record<string, unknown>> {
  try {
    const qs = new URLSearchParams({ site });
    const res = await fetch(`/api/site-settings?${qs.toString()}`, { credentials: "same-origin" });
    if (!res.ok) return {};
    const data = (await res.json()) as { settings?: Record<string, unknown> };
    return data.settings ?? {};
  } catch {
    return {};
  }
}

export async function saveSiteSetting<T>(key: string, value: T, site = "main"): Promise<T> {
  const res = await fetch(`/api/admin/site-settings/${encodeURIComponent(key)}`, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ site, value }),
  });
  const data = await parseJson<{ value: T }>(res);
  return data.value;
}

export async function resetSiteSetting(key: string, site = "main"): Promise<void> {
  const qs = new URLSearchParams({ site });
  const res = await fetch(`/api/admin/site-settings/${encodeURIComponent(key)}?${qs.toString()}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  await parseJson(res);
}

export async function fetchAuditLogs(site = "main", limit = 100): Promise<AuditLogItem[]> {
  const qs = new URLSearchParams({ site, limit: String(limit) });
  const res = await fetch(`/api/admin/audit?${qs.toString()}`, { credentials: "same-origin" });
  const data = await parseJson<{ logs: AuditLogItem[] }>(res);
  return data.logs ?? [];
}

export async function restoreAuditLog(id: string): Promise<void> {
  const res = await fetch(`/api/admin/audit/${encodeURIComponent(id)}/restore`, {
    method: "POST",
    credentials: "same-origin",
  });
  await parseJson(res);
}
