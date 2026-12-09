import type {
  Env,
  ExecutionContext,
  GalleryItemRow,
  MediaRow,
  ReviewRow,
  SectionRow,
  SiteImageRow,
  SiteSettingRow,
} from "./types";

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };

function json(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "section"
  );
}

function getExtension(filename: string, mime: string, fallback: string): string {
  const match = filename.match(/\.([a-zA-Z0-9]{2,5})$/);
  if (match) return match[1].toLowerCase();
  if (mime.includes("mp4")) return "mp4";
  if (mime.includes("quicktime")) return "mov";
  if (mime.includes("webm")) return "webm";
  if (mime.includes("webp")) return "webp";
  if (mime.includes("png")) return "png";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg";
  return fallback;
}

const SESSION_COOKIE = "pib_admin_session";
const OAUTH_STATE_COOKIE = "pib_oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSessionSecret(env: Env): string | null {
  return env.SESSION_SECRET || env.GOOGLE_CLIENT_SECRET || env.ADMIN_PASSWORD || null;
}

function getCookie(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

async function signSessionToken(email: string, exp: number, secret: string): Promise<string> {
  const payload = `${email}|${exp}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const sigHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return btoa(`${payload}|${sigHex}`);
}

async function verifySessionCookie(request: Request, env: Env): Promise<string | null> {
  const secret = getSessionSecret(env);
  if (!secret) return null;
  const raw = getCookie(request, SESSION_COOKIE);
  if (!raw) return null;
  try {
    const decoded = atob(raw);
    const parts = decoded.split("|");
    if (parts.length !== 3) return null;
    const [email, expStr] = parts;
    const exp = Number(expStr);
    if (!email || !Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return null;
    const expectedToken = await signSessionToken(email, exp, secret);
    if (atob(expectedToken) !== decoded) return null;
    return isAllowedEmail(email, env);
  } catch {
    return null;
  }
}

function decodeCfAccessCookieEmail(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;
  const match = cookieHeader.match(/(?:^|;\s*)CF_Authorization=([^;]+)/);
  if (!match) return null;
  const parts = match[1].split(".");
  if (parts.length < 2) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { email?: string; exp?: number };
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return payload.email?.trim().toLowerCase() || null;
  } catch {
    return null;
  }
}

function isAllowedEmail(email: string | null, env: Env): string | null {
  if (!email) return null;
  const allowlist = env.ALLOWED_ADMIN_EMAILS?.split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (allowlist && allowlist.length > 0 && !allowlist.includes(email)) {
    return null;
  }
  return email;
}

async function getAdminEmail(
  request: Request,
  env: Env,
  allowCookieHint = false
): Promise<string | null> {
  const sessionEmail = await verifySessionCookie(request, env);
  if (sessionEmail) return sessionEmail;

  const cfEmail = request.headers.get("Cf-Access-Authenticated-User-Email")?.trim().toLowerCase();
  const url = new URL(request.url);
  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  const cookieHeader = request.headers.get("cookie") || "";
  const localLoggedOut = isLocal && /(?:^|;\s*)dev_admin_logged_out=1(?:;|$)/.test(cookieHeader);
  const candidate =
    cfEmail ||
    (isLocal && !localLoggedOut ? env.DEV_ADMIN_EMAIL?.trim().toLowerCase() : undefined) ||
    (allowCookieHint ? decodeCfAccessCookieEmail(request) : null);
  return isAllowedEmail(candidate ?? null, env);
}

function mediaUrl(key: string | null): string | null {
  if (!key) return null;
  return `/media/${key}`;
}

function serializeMedia(row: MediaRow) {
  return {
    id: row.id,
    sectionId: row.section_id,
    type: row.type,
    mediaUrl: mediaUrl(row.media_key),
    posterUrl: mediaUrl(row.poster_key),
    title: row.title,
    caption: row.caption,
    locationTag: row.location_tag,
    position: row.position,
    visible: row.visible === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeSection(row: SectionRow, items: MediaRow[]) {
  return {
    id: row.id,
    site: row.site,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    position: row.position,
    visible: row.visible === 1,
    items: items.map(serializeMedia),
  };
}

function serializeReview(row: ReviewRow) {
  return {
    id: row.id,
    site: row.site,
    pagePath: row.page_path,
    sectionId: row.section_id,
    targetLabel: row.target_label,
    xPct: row.x_pct,
    yPct: row.y_pct,
    note: row.note,
    device: row.device,
    authorEmail: row.author_email,
    status: row.status,
    planeIssueId: row.plane_issue_id,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
  };
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function serializeSiteImage(row: SiteImageRow) {
  return {
    slot: row.slot,
    site: row.site,
    mediaUrl: mediaUrl(row.media_key),
    alt: row.alt,
    focalX: row.focal_x,
    focalY: row.focal_y,
    scale: row.scale,
    updatedAt: row.updated_at,
  };
}

function serializeGalleryItem(row: GalleryItemRow) {
  return {
    id: row.id,
    site: row.site,
    mediaUrl: mediaUrl(row.media_key),
    fallbackSrc: row.fallback_src,
    alt: row.alt,
    caption: row.caption,
    wide: row.wide === 1,
    focalX: row.focal_x,
    focalY: row.focal_y,
    scale: row.scale,
    position: row.position,
    visible: row.visible === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function handleGetSiteImages(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const site = url.searchParams.get("site") || "main";
  const includeHidden =
    url.searchParams.get("includeHidden") === "1" &&
    Boolean(await getAdminEmail(request, env, true));

  const cacheHeader = includeHidden ? "no-store" : "public, max-age=30, stale-while-revalidate=60";

  try {
    const { results: slotRows } = await env.DB.prepare("SELECT * FROM site_images WHERE site = ?")
      .bind(site)
      .all<SiteImageRow>();

    const slots: Record<string, ReturnType<typeof serializeSiteImage>> = {};
    for (const row of slotRows) {
      slots[row.slot] = serializeSiteImage(row);
    }

    const totalRow = await env.DB.prepare(
      "SELECT COUNT(*) as total FROM gallery_items WHERE site = ?"
    )
      .bind(site)
      .first<{ total: number }>();

    let gallery: Array<ReturnType<typeof serializeGalleryItem>> | null = null;
    if ((totalRow?.total ?? 0) > 0) {
      const gallerySql = includeHidden
        ? "SELECT * FROM gallery_items WHERE site = ? ORDER BY position ASC, created_at ASC"
        : "SELECT * FROM gallery_items WHERE site = ? AND visible = 1 ORDER BY position ASC, created_at ASC";
      const { results: galleryRows } = await env.DB.prepare(gallerySql)
        .bind(site)
        .all<GalleryItemRow>();
      gallery = galleryRows.map(serializeGalleryItem);
    }

    return json({ slots, gallery }, 200, { "cache-control": cacheHeader });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("no such table")) {
      return json({ slots: {}, gallery: null }, 200, { "cache-control": "no-store" });
    }
    throw err;
  }
}

async function handleGetSiteSettings(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const site = url.searchParams.get("site") || "main";
  const isAdmin = Boolean(await getAdminEmail(request, env, true));
  const cacheHeader = isAdmin ? "no-store" : "public, max-age=30, stale-while-revalidate=60";

  try {
    const { results } = await env.DB.prepare("SELECT * FROM site_settings WHERE site = ?")
      .bind(site)
      .all<SiteSettingRow>();
    const settings: Record<string, unknown> = {};
    for (const row of results) {
      try {
        settings[row.key] = JSON.parse(row.value_json);
      } catch {
        // skip corrupted json
      }
    }
    return json({ settings }, 200, { "cache-control": cacheHeader });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("no such table")) {
      return json({ settings: {} }, 200, { "cache-control": "no-store" });
    }
    throw err;
  }
}

async function handleMediaGet(request: Request, env: Env, key: string): Promise<Response> {
  const decodedKey = decodeURIComponent(key);
  if (!decodedKey || decodedKey.includes("..")) {
    return new Response("Bad Request", { status: 400 });
  }

  const rangeHeader = request.headers.get("range");
  const object = await env.MEDIA.get(
    decodedKey,
    rangeHeader ? { range: request.headers } : undefined
  );
  if (!object) {
    return new Response("Not Found", { status: 404 });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("accept-ranges", "bytes");
  headers.set("cache-control", "public, max-age=31536000, immutable");

  if (rangeHeader && object.range) {
    const offset = object.range.offset ?? 0;
    const length = object.range.length ?? object.size - offset;
    const end = Math.min(offset + length - 1, object.size - 1);
    headers.set("content-range", `bytes ${offset}-${end}/${object.size}`);
    headers.set("content-length", String(end - offset + 1));
    return new Response(object.body, { status: 206, headers });
  }

  headers.set("content-length", String(object.size));
  return new Response(object.body, { status: 200, headers });
}

async function handleGetContent(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const site = url.searchParams.get("site") || "main";
  const includeHidden =
    url.searchParams.get("includeHidden") === "1" &&
    Boolean(await getAdminEmail(request, env, true));

  const sectionsQuery = includeHidden
    ? env.DB.prepare(
        "SELECT * FROM sections WHERE site = ? ORDER BY position ASC, created_at ASC"
      ).bind(site)
    : env.DB.prepare(
        "SELECT * FROM sections WHERE site = ? AND visible = 1 ORDER BY position ASC, created_at ASC"
      ).bind(site);

  const { results: sections } = await sectionsQuery.all<SectionRow>();
  if (sections.length === 0) {
    return json({ sections: [] }, 200, {
      "cache-control": includeHidden ? "no-store" : "public, max-age=30, stale-while-revalidate=60",
    });
  }

  const placeholders = sections.map(() => "?").join(", ");
  const mediaSql = includeHidden
    ? `SELECT * FROM media_items WHERE section_id IN (${placeholders}) ORDER BY position ASC, created_at ASC`
    : `SELECT * FROM media_items WHERE section_id IN (${placeholders}) AND visible = 1 ORDER BY position ASC, created_at ASC`;

  const { results: media } = await env.DB.prepare(mediaSql)
    .bind(...sections.map((s) => s.id))
    .all<MediaRow>();

  const bySection = new Map<string, MediaRow[]>();
  for (const item of media) {
    const list = bySection.get(item.section_id) ?? [];
    list.push(item);
    bySection.set(item.section_id, list);
  }

  return json(
    {
      sections: sections.map((s) => serializeSection(s, bySection.get(s.id) ?? [])),
    },
    200,
    {
      "cache-control": includeHidden ? "no-store" : "public, max-age=30, stale-while-revalidate=60",
    }
  );
}

async function syncReviewToPlane(env: Env, review: ReviewRow): Promise<void> {
  if (!env.PLANE_API_KEY || !env.PLANE_WORKSPACE_SLUG || !env.PLANE_PROJECT_ID) {
    return;
  }

  const origin = env.SITE_ORIGIN || "https://priyankainberlin.com";
  const anchor = review.section_id ? `#${review.section_id}` : "";
  const link = `${origin}${review.page_path}${anchor}`;
  const shortNote = review.note.length > 72 ? `${review.note.slice(0, 69)}...` : review.note;
  const label = review.target_label || review.section_id || review.page_path;

  const res = await fetch(
    `https://api.plane.so/api/v1/workspaces/${env.PLANE_WORKSPACE_SLUG}/projects/${env.PLANE_PROJECT_ID}/issues/`,
    {
      method: "POST",
      headers: {
        "x-api-key": env.PLANE_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        name: `[Site Feedback · ${label}] ${shortNote}`,
        priority: "high",
        description_html: `<p><strong>Feedback from ${review.author_email || "Priyanka"}</strong></p><p>${escapeHtml(
          review.note
        )}</p><ul><li><strong>Section:</strong> ${escapeHtml(label)}</li><li><strong>Device:</strong> ${escapeHtml(
          review.device
        )}</li><li><strong>Direct link:</strong> <a href="${escapeHtml(link)}">${escapeHtml(link)}</a></li></ul>`,
      }),
    }
  );

  if (!res.ok) return;
  const created = (await res.json()) as { id?: string; sequence_id?: number };
  const ref = created.sequence_id ? `PIB-${created.sequence_id}` : (created.id ?? null);
  if (ref) {
    await env.DB.prepare("UPDATE site_reviews SET plane_issue_id = ? WHERE id = ?")
      .bind(ref, review.id)
      .run();
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function handleAdminApi(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  path: string
): Promise<Response> {
  const adminEmail = await getAdminEmail(request, env);
  if (!adminEmail) {
    return json({ error: "Unauthorized" }, 401);
  }

  const method = request.method.toUpperCase();

  // --- SECTIONS ---
  if (path === "/api/admin/sections" && method === "POST") {
    const body = (await request.json()) as {
      site?: string;
      title?: string;
      subtitle?: string;
      visible?: boolean;
    };
    const title = body.title?.trim();
    if (!title) return json({ error: "title is required" }, 400);

    const site = body.site?.trim() || "main";
    const id = crypto.randomUUID();
    const slug = slugify(title);
    const maxRow = await env.DB.prepare(
      "SELECT COALESCE(MAX(position), -1) as max_pos FROM sections WHERE site = ?"
    )
      .bind(site)
      .first<{ max_pos: number }>();
    const position = (maxRow?.max_pos ?? -1) + 1;
    const visible = body.visible === false ? 0 : 1;
    const subtitle = body.subtitle?.trim() || "";

    await env.DB.prepare(
      "INSERT INTO sections (id, site, slug, title, subtitle, position, visible) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
      .bind(id, site, slug, title, subtitle, position, visible)
      .run();

    const row = await env.DB.prepare("SELECT * FROM sections WHERE id = ?")
      .bind(id)
      .first<SectionRow>();
    return json({ section: row ? serializeSection(row, []) : null }, 201);
  }

  const sectionMatch = path.match(/^\/api\/admin\/sections\/([^/]+)$/);
  if (sectionMatch) {
    const sectionId = sectionMatch[1];
    if (method === "PATCH") {
      const body = (await request.json()) as {
        title?: string;
        subtitle?: string;
        visible?: boolean;
      };
      const existing = await env.DB.prepare("SELECT * FROM sections WHERE id = ?")
        .bind(sectionId)
        .first<SectionRow>();
      if (!existing) return json({ error: "Section not found" }, 404);

      const title = body.title !== undefined ? body.title.trim() || existing.title : existing.title;
      const subtitle = body.subtitle !== undefined ? body.subtitle.trim() : existing.subtitle;
      const visible = body.visible !== undefined ? (body.visible ? 1 : 0) : existing.visible;
      const slug = body.title !== undefined ? slugify(title) : existing.slug;

      await env.DB.prepare(
        "UPDATE sections SET title = ?, slug = ?, subtitle = ?, visible = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
      )
        .bind(title, slug, subtitle, visible, sectionId)
        .run();

      const updated = await env.DB.prepare("SELECT * FROM sections WHERE id = ?")
        .bind(sectionId)
        .first<SectionRow>();
      return json({ section: updated ? serializeSection(updated, []) : null });
    }

    if (method === "DELETE") {
      const { results: items } = await env.DB.prepare(
        "SELECT media_key, poster_key FROM media_items WHERE section_id = ?"
      )
        .bind(sectionId)
        .all<{ media_key: string; poster_key: string | null }>();

      const keysToDelete: string[] = [];
      for (const item of items) {
        if (item.media_key) keysToDelete.push(item.media_key);
        if (item.poster_key) keysToDelete.push(item.poster_key);
      }

      await env.DB.batch([
        env.DB.prepare("DELETE FROM media_items WHERE section_id = ?").bind(sectionId),
        env.DB.prepare("DELETE FROM sections WHERE id = ?").bind(sectionId),
      ]);

      if (keysToDelete.length > 0) {
        ctx.waitUntil(env.MEDIA.delete(keysToDelete));
      }
      return json({ deleted: true, id: sectionId });
    }
  }

  // --- MEDIA UPLOAD ---
  if (path === "/api/admin/media" && method === "POST") {
    const form = await request.formData();
    const file = form.get("file");
    const poster = form.get("poster");
    const sectionId = String(form.get("sectionId") || "").trim();
    if (!(file instanceof File) || !sectionId) {
      return json({ error: "file and sectionId are required" }, 400);
    }

    const section = await env.DB.prepare("SELECT * FROM sections WHERE id = ?")
      .bind(sectionId)
      .first<SectionRow>();
    if (!section) return json({ error: "Section not found" }, 404);

    const type: "video" | "photo" = file.type.startsWith("video/") ? "video" : "photo";
    const id = crypto.randomUUID();
    const ext = getExtension(file.name, file.type, type === "video" ? "mp4" : "jpg");
    const mediaKey = `${section.site}/${section.id}/${id}.${ext}`;

    await env.MEDIA.put(mediaKey, await file.arrayBuffer(), {
      httpMetadata: {
        contentType: file.type || (type === "video" ? "video/mp4" : "image/jpeg"),
        cacheControl: "public, max-age=31536000, immutable",
      },
    });

    let posterKey: string | null = null;
    if (poster instanceof File && poster.size > 0) {
      posterKey = `${section.site}/${section.id}/${id}-poster.webp`;
      await env.MEDIA.put(posterKey, await poster.arrayBuffer(), {
        httpMetadata: {
          contentType: poster.type || "image/webp",
          cacheControl: "public, max-age=31536000, immutable",
        },
      });
    }

    const maxRow = await env.DB.prepare(
      "SELECT COALESCE(MAX(position), -1) as max_pos FROM media_items WHERE section_id = ?"
    )
      .bind(sectionId)
      .first<{ max_pos: number }>();
    const position = (maxRow?.max_pos ?? -1) + 1;

    const title = String(form.get("title") || "").trim();
    const caption = String(form.get("caption") || "").trim();
    const locationTag = String(form.get("locationTag") || section.title).trim();

    await env.DB.prepare(
      "INSERT INTO media_items (id, section_id, type, media_key, poster_key, title, caption, location_tag, position, visible) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)"
    )
      .bind(id, sectionId, type, mediaKey, posterKey, title, caption, locationTag, position)
      .run();

    const row = await env.DB.prepare("SELECT * FROM media_items WHERE id = ?")
      .bind(id)
      .first<MediaRow>();
    return json({ item: row ? serializeMedia(row) : null }, 201);
  }

  // --- MEDIA REPLACE (safe swap: upload new -> update D1 -> delete old R2) ---
  const replaceMatch = path.match(/^\/api\/admin\/media\/([^/]+)\/replace$/);
  if (replaceMatch && method === "PUT") {
    const mediaId = replaceMatch[1];
    const existing = await env.DB.prepare("SELECT * FROM media_items WHERE id = ?")
      .bind(mediaId)
      .first<MediaRow>();
    if (!existing) return json({ error: "Media item not found" }, 404);

    const section = await env.DB.prepare("SELECT * FROM sections WHERE id = ?")
      .bind(existing.section_id)
      .first<SectionRow>();
    const site = section?.site || "main";

    const form = await request.formData();
    const file = form.get("file");
    const poster = form.get("poster");
    if (!(file instanceof File)) {
      return json({ error: "file is required" }, 400);
    }

    const type: "video" | "photo" = file.type.startsWith("video/") ? "video" : "photo";
    const versionId = crypto.randomUUID();
    const ext = getExtension(file.name, file.type, type === "video" ? "mp4" : "jpg");
    const newMediaKey = `${site}/${existing.section_id}/${versionId}.${ext}`;

    // 1. Upload new file first so the old one stays intact if upload fails
    await env.MEDIA.put(newMediaKey, await file.arrayBuffer(), {
      httpMetadata: {
        contentType: file.type || (type === "video" ? "video/mp4" : "image/jpeg"),
        cacheControl: "public, max-age=31536000, immutable",
      },
    });

    let newPosterKey: string | null = null;
    if (poster instanceof File && poster.size > 0) {
      newPosterKey = `${site}/${existing.section_id}/${versionId}-poster.webp`;
      await env.MEDIA.put(newPosterKey, await poster.arrayBuffer(), {
        httpMetadata: {
          contentType: poster.type || "image/webp",
          cacheControl: "public, max-age=31536000, immutable",
        },
      });
    }

    // 2. Atomically swap D1 row, preserving id, section_id, position, title, caption
    await env.DB.prepare(
      "UPDATE media_items SET type = ?, media_key = ?, poster_key = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    )
      .bind(type, newMediaKey, newPosterKey, mediaId)
      .run();

    // 3. Clean up old R2 objects in background
    const oldKeys = [existing.media_key, existing.poster_key].filter(Boolean) as string[];
    if (oldKeys.length > 0) {
      ctx.waitUntil(env.MEDIA.delete(oldKeys));
    }

    const updated = await env.DB.prepare("SELECT * FROM media_items WHERE id = ?")
      .bind(mediaId)
      .first<MediaRow>();
    return json({ item: updated ? serializeMedia(updated) : null });
  }

  // --- MEDIA PATCH / DELETE ---
  const mediaMatch = path.match(/^\/api\/admin\/media\/([^/]+)$/);
  if (mediaMatch) {
    const mediaId = mediaMatch[1];
    if (method === "PATCH") {
      const existing = await env.DB.prepare("SELECT * FROM media_items WHERE id = ?")
        .bind(mediaId)
        .first<MediaRow>();
      if (!existing) return json({ error: "Media item not found" }, 404);

      const body = (await request.json()) as {
        title?: string;
        caption?: string;
        locationTag?: string;
        visible?: boolean;
        sectionId?: string;
      };

      let sectionId = existing.section_id;
      let position = existing.position;
      if (body.sectionId && body.sectionId !== existing.section_id) {
        const target = await env.DB.prepare("SELECT id FROM sections WHERE id = ?")
          .bind(body.sectionId)
          .first<{ id: string }>();
        if (!target) return json({ error: "Target section not found" }, 404);
        const maxRow = await env.DB.prepare(
          "SELECT COALESCE(MAX(position), -1) as max_pos FROM media_items WHERE section_id = ?"
        )
          .bind(body.sectionId)
          .first<{ max_pos: number }>();
        sectionId = body.sectionId;
        position = (maxRow?.max_pos ?? -1) + 1;
      }

      const title = body.title !== undefined ? body.title.trim() : existing.title;
      const caption = body.caption !== undefined ? body.caption.trim() : existing.caption;
      const locationTag =
        body.locationTag !== undefined ? body.locationTag.trim() : existing.location_tag;
      const visible = body.visible !== undefined ? (body.visible ? 1 : 0) : existing.visible;

      await env.DB.prepare(
        "UPDATE media_items SET section_id = ?, position = ?, title = ?, caption = ?, location_tag = ?, visible = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
      )
        .bind(sectionId, position, title, caption, locationTag, visible, mediaId)
        .run();

      const updated = await env.DB.prepare("SELECT * FROM media_items WHERE id = ?")
        .bind(mediaId)
        .first<MediaRow>();
      return json({ item: updated ? serializeMedia(updated) : null });
    }

    if (method === "DELETE") {
      const existing = await env.DB.prepare(
        "SELECT media_key, poster_key FROM media_items WHERE id = ?"
      )
        .bind(mediaId)
        .first<{ media_key: string; poster_key: string | null }>();
      if (!existing) return json({ error: "Media item not found" }, 404);

      await env.DB.prepare("DELETE FROM media_items WHERE id = ?").bind(mediaId).run();
      const keys = [existing.media_key, existing.poster_key].filter(Boolean) as string[];
      if (keys.length > 0) {
        ctx.waitUntil(env.MEDIA.delete(keys));
      }
      return json({ deleted: true, id: mediaId });
    }
  }

  // --- BATCH REORDER ---
  if (path === "/api/admin/reorder" && method === "PATCH") {
    const body = (await request.json()) as {
      sections?: Array<{ id: string; position: number }>;
      media?: Array<{ id: string; sectionId: string; position: number }>;
    };

    const statements = [];
    for (const s of body.sections ?? []) {
      statements.push(
        env.DB.prepare(
          "UPDATE sections SET position = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
        ).bind(s.position, s.id)
      );
    }
    for (const m of body.media ?? []) {
      statements.push(
        env.DB.prepare(
          "UPDATE media_items SET section_id = ?, position = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
        ).bind(m.sectionId, m.position, m.id)
      );
    }

    if (statements.length > 0) {
      await env.DB.batch(statements);
    }
    return json({ updated: statements.length });
  }

  // --- SITE REVIEWS (PIB-2) ---
  if (path === "/api/admin/reviews" && method === "GET") {
    const url = new URL(request.url);
    const site = url.searchParams.get("site");
    const stmt = site
      ? env.DB.prepare(
          "SELECT * FROM site_reviews WHERE site = ? ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, created_at DESC"
        ).bind(site)
      : env.DB.prepare(
          "SELECT * FROM site_reviews ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, created_at DESC"
        );
    const { results } = await stmt.all<ReviewRow>();
    return json({ reviews: results.map(serializeReview) });
  }

  if (path === "/api/admin/reviews" && method === "POST") {
    const body = (await request.json()) as {
      site?: string;
      pagePath?: string;
      sectionId?: string;
      targetLabel?: string;
      xPct?: number;
      yPct?: number;
      note?: string;
      device?: string;
    };
    const note = body.note?.trim();
    if (!note) return json({ error: "note is required" }, 400);

    const id = crypto.randomUUID();
    const site = body.site?.trim() || "main";
    const pagePath = body.pagePath?.trim() || "/";
    const sectionId = body.sectionId?.trim() || "";
    const targetLabel = body.targetLabel?.trim() || sectionId || pagePath;
    const xPct = typeof body.xPct === "number" ? Math.max(2, Math.min(98, body.xPct)) : 50;
    const yPct = typeof body.yPct === "number" ? Math.max(2, Math.min(98, body.yPct)) : 50;
    const device = body.device?.trim() || "desktop";

    await env.DB.prepare(
      "INSERT INTO site_reviews (id, site, page_path, section_id, target_label, x_pct, y_pct, note, device, author_email, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')"
    )
      .bind(id, site, pagePath, sectionId, targetLabel, xPct, yPct, note, device, adminEmail)
      .run();

    const row = await env.DB.prepare("SELECT * FROM site_reviews WHERE id = ?")
      .bind(id)
      .first<ReviewRow>();
    if (row) {
      ctx.waitUntil(syncReviewToPlane(env, row));
    }
    return json({ review: row ? serializeReview(row) : null }, 201);
  }

  const reviewMatch = path.match(/^\/api\/admin\/reviews\/([^/]+)$/);
  if (reviewMatch) {
    const reviewId = reviewMatch[1];
    if (method === "PATCH") {
      const body = (await request.json()) as { status?: "open" | "resolved"; note?: string };
      const existing = await env.DB.prepare("SELECT * FROM site_reviews WHERE id = ?")
        .bind(reviewId)
        .first<ReviewRow>();
      if (!existing) return json({ error: "Review not found" }, 404);

      const status =
        body.status === "resolved" || body.status === "open" ? body.status : existing.status;
      const note = body.note !== undefined ? body.note.trim() || existing.note : existing.note;
      const resolvedAt = status === "resolved" ? new Date().toISOString() : null;

      await env.DB.prepare(
        "UPDATE site_reviews SET status = ?, note = ?, resolved_at = ? WHERE id = ?"
      )
        .bind(status, note, resolvedAt, reviewId)
        .run();

      const updated = await env.DB.prepare("SELECT * FROM site_reviews WHERE id = ?")
        .bind(reviewId)
        .first<ReviewRow>();
      return json({ review: updated ? serializeReview(updated) : null });
    }

    if (method === "DELETE") {
      await env.DB.prepare("DELETE FROM site_reviews WHERE id = ?").bind(reviewId).run();
      return json({ deleted: true, id: reviewId });
    }
  }

  // --- SITE IMAGE SLOTS (Hero, About, Brands) ---
  const siteImageMatch = path.match(/^\/api\/admin\/site-images\/([^/]+)$/);
  if (siteImageMatch) {
    const slot = decodeURIComponent(siteImageMatch[1]).trim();
    if (!slot || !/^[a-z0-9._-]+$/i.test(slot)) {
      return json({ error: "Invalid image slot" }, 400);
    }

    if (method === "PUT") {
      const existing = await env.DB.prepare("SELECT * FROM site_images WHERE slot = ?")
        .bind(slot)
        .first<SiteImageRow>();

      const contentType = request.headers.get("content-type") || "";
      if (contentType.includes("multipart/form-data")) {
        const form = await request.formData();
        const file = form.get("file");
        if (!(file instanceof File)) {
          return json({ error: "file is required" }, 400);
        }

        const site = String(form.get("site") || existing?.site || "main").trim() || "main";
        const versionId = crypto.randomUUID();
        const ext = getExtension(file.name, file.type, "jpg");
        const newKey = `${site}/slots/${slot}/${versionId}.${ext}`;

        await env.MEDIA.put(newKey, await file.arrayBuffer(), {
          httpMetadata: {
            contentType: file.type || "image/jpeg",
            cacheControl: "public, max-age=31536000, immutable",
          },
        });

        const altRaw = form.get("alt");
        const alt = altRaw !== null ? String(altRaw).trim() || null : (existing?.alt ?? null);
        const focalX =
          form.get("focalX") !== null
            ? clamp(Number(form.get("focalX")), 0, 100, existing?.focal_x ?? 50)
            : (existing?.focal_x ?? 50);
        const focalY =
          form.get("focalY") !== null
            ? clamp(Number(form.get("focalY")), 0, 100, existing?.focal_y ?? 50)
            : (existing?.focal_y ?? 50);
        const scale =
          form.get("scale") !== null
            ? clamp(Number(form.get("scale")), 1, 2.5, existing?.scale ?? 1)
            : (existing?.scale ?? 1);

        await env.DB.prepare(
          `INSERT INTO site_images (slot, site, media_key, alt, focal_x, focal_y, scale)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(slot) DO UPDATE SET
             media_key = excluded.media_key,
             alt = excluded.alt,
             focal_x = excluded.focal_x,
             focal_y = excluded.focal_y,
             scale = excluded.scale,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
          .bind(slot, site, newKey, alt, focalX, focalY, scale)
          .run();

        if (existing?.media_key && existing.media_key !== newKey) {
          ctx.waitUntil(env.MEDIA.delete(existing.media_key));
        }

        const updated = await env.DB.prepare("SELECT * FROM site_images WHERE slot = ?")
          .bind(slot)
          .first<SiteImageRow>();
        return json({ image: updated ? serializeSiteImage(updated) : null });
      }

      const body = (await request.json()) as {
        site?: string;
        alt?: string | null;
        focalX?: number;
        focalY?: number;
        scale?: number;
      };
      const site = body.site?.trim() || existing?.site || "main";
      const alt = body.alt !== undefined ? body.alt?.trim() || null : (existing?.alt ?? null);
      const focalX =
        body.focalX !== undefined
          ? clamp(body.focalX, 0, 100, existing?.focal_x ?? 50)
          : (existing?.focal_x ?? 50);
      const focalY =
        body.focalY !== undefined
          ? clamp(body.focalY, 0, 100, existing?.focal_y ?? 50)
          : (existing?.focal_y ?? 50);
      const scale =
        body.scale !== undefined
          ? clamp(body.scale, 1, 2.5, existing?.scale ?? 1)
          : (existing?.scale ?? 1);
      const mediaKey = existing?.media_key ?? null;

      await env.DB.prepare(
        `INSERT INTO site_images (slot, site, media_key, alt, focal_x, focal_y, scale)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(slot) DO UPDATE SET
           alt = excluded.alt,
           focal_x = excluded.focal_x,
           focal_y = excluded.focal_y,
           scale = excluded.scale,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
      )
        .bind(slot, site, mediaKey, alt, focalX, focalY, scale)
        .run();

      const updated = await env.DB.prepare("SELECT * FROM site_images WHERE slot = ?")
        .bind(slot)
        .first<SiteImageRow>();
      return json({ image: updated ? serializeSiteImage(updated) : null });
    }

    if (method === "DELETE") {
      const existing = await env.DB.prepare("SELECT media_key FROM site_images WHERE slot = ?")
        .bind(slot)
        .first<{ media_key: string | null }>();
      await env.DB.prepare("DELETE FROM site_images WHERE slot = ?").bind(slot).run();
      if (existing?.media_key) {
        ctx.waitUntil(env.MEDIA.delete(existing.media_key));
      }
      return json({ reset: true, slot });
    }
  }

  // --- GALLERY ITEMS ---
  if (path === "/api/admin/gallery/seed" && method === "POST") {
    const body = (await request.json()) as {
      site?: string;
      items?: Array<{
        id?: string;
        fallbackSrc: string;
        alt: string;
        caption: string;
        wide?: boolean;
      }>;
    };
    const site = body.site?.trim() || "main";
    const existingCount = await env.DB.prepare(
      "SELECT COUNT(*) as total FROM gallery_items WHERE site = ?"
    )
      .bind(site)
      .first<{ total: number }>();

    if ((existingCount?.total ?? 0) === 0 && Array.isArray(body.items) && body.items.length > 0) {
      const stmts = body.items.map((item, idx) => {
        const id = item.id?.trim() || crypto.randomUUID();
        return env.DB.prepare(
          "INSERT INTO gallery_items (id, site, media_key, fallback_src, alt, caption, wide, focal_x, focal_y, scale, position, visible) VALUES (?, ?, NULL, ?, ?, ?, ?, 50, 50, 1, ?, 1)"
        ).bind(
          id,
          site,
          item.fallbackSrc,
          item.alt ?? "",
          item.caption ?? "",
          item.wide ? 1 : 0,
          idx
        );
      });
      await env.DB.batch(stmts);
    }

    const { results } = await env.DB.prepare(
      "SELECT * FROM gallery_items WHERE site = ? ORDER BY position ASC, created_at ASC"
    )
      .bind(site)
      .all<GalleryItemRow>();
    return json({ gallery: results.map(serializeGalleryItem) });
  }

  if (path === "/api/admin/gallery/reorder" && method === "PATCH") {
    const body = (await request.json()) as {
      items?: Array<{ id: string; position: number }>;
    };
    const statements = (body.items ?? []).map((item) =>
      env.DB.prepare(
        "UPDATE gallery_items SET position = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
      ).bind(item.position, item.id)
    );
    if (statements.length > 0) {
      await env.DB.batch(statements);
    }
    return json({ updated: statements.length });
  }

  if (path === "/api/admin/gallery" && method === "POST") {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return json({ error: "file is required" }, 400);
    }

    const site = String(form.get("site") || "main").trim() || "main";
    const id = crypto.randomUUID();
    const ext = getExtension(file.name, file.type, "jpg");
    const mediaKey = `${site}/gallery/${id}.${ext}`;

    await env.MEDIA.put(mediaKey, await file.arrayBuffer(), {
      httpMetadata: {
        contentType: file.type || "image/jpeg",
        cacheControl: "public, max-age=31536000, immutable",
      },
    });

    const maxRow = await env.DB.prepare(
      "SELECT COALESCE(MAX(position), -1) as max_pos FROM gallery_items WHERE site = ?"
    )
      .bind(site)
      .first<{ max_pos: number }>();
    const position = (maxRow?.max_pos ?? -1) + 1;

    const caption = String(form.get("caption") || "").trim();
    const alt = String(form.get("alt") || caption || "Gallery photo").trim();
    const wide = form.get("wide") === "true" || form.get("wide") === "1" ? 1 : 0;

    await env.DB.prepare(
      "INSERT INTO gallery_items (id, site, media_key, fallback_src, alt, caption, wide, focal_x, focal_y, scale, position, visible) VALUES (?, ?, ?, NULL, ?, ?, ?, 50, 50, 1, ?, 1)"
    )
      .bind(id, site, mediaKey, alt, caption, wide, position)
      .run();

    const row = await env.DB.prepare("SELECT * FROM gallery_items WHERE id = ?")
      .bind(id)
      .first<GalleryItemRow>();
    return json({ item: row ? serializeGalleryItem(row) : null }, 201);
  }

  const galleryReplaceMatch = path.match(/^\/api\/admin\/gallery\/([^/]+)\/replace$/);
  if (galleryReplaceMatch && method === "PUT") {
    const itemId = decodeURIComponent(galleryReplaceMatch[1]);
    const existing = await env.DB.prepare("SELECT * FROM gallery_items WHERE id = ?")
      .bind(itemId)
      .first<GalleryItemRow>();
    if (!existing) return json({ error: "Gallery item not found" }, 404);

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return json({ error: "file is required" }, 400);
    }

    const versionId = crypto.randomUUID();
    const ext = getExtension(file.name, file.type, "jpg");
    const newKey = `${existing.site}/gallery/${versionId}.${ext}`;

    await env.MEDIA.put(newKey, await file.arrayBuffer(), {
      httpMetadata: {
        contentType: file.type || "image/jpeg",
        cacheControl: "public, max-age=31536000, immutable",
      },
    });

    await env.DB.prepare(
      "UPDATE gallery_items SET media_key = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    )
      .bind(newKey, itemId)
      .run();

    if (existing.media_key && existing.media_key !== newKey) {
      ctx.waitUntil(env.MEDIA.delete(existing.media_key));
    }

    const updated = await env.DB.prepare("SELECT * FROM gallery_items WHERE id = ?")
      .bind(itemId)
      .first<GalleryItemRow>();
    return json({ item: updated ? serializeGalleryItem(updated) : null });
  }

  const galleryMatch = path.match(/^\/api\/admin\/gallery\/([^/]+)$/);
  if (galleryMatch) {
    const itemId = decodeURIComponent(galleryMatch[1]);
    if (method === "PATCH") {
      const existing = await env.DB.prepare("SELECT * FROM gallery_items WHERE id = ?")
        .bind(itemId)
        .first<GalleryItemRow>();
      if (!existing) return json({ error: "Gallery item not found" }, 404);

      const body = (await request.json()) as {
        caption?: string;
        alt?: string;
        wide?: boolean;
        focalX?: number;
        focalY?: number;
        scale?: number;
        visible?: boolean;
        resetImage?: boolean;
      };

      const caption = body.caption !== undefined ? body.caption.trim() : existing.caption;
      const alt = body.alt !== undefined ? body.alt.trim() : existing.alt;
      const wide = body.wide !== undefined ? (body.wide ? 1 : 0) : existing.wide;
      const focalX =
        body.focalX !== undefined ? clamp(body.focalX, 0, 100, existing.focal_x) : existing.focal_x;
      const focalY =
        body.focalY !== undefined ? clamp(body.focalY, 0, 100, existing.focal_y) : existing.focal_y;
      const scale =
        body.scale !== undefined ? clamp(body.scale, 1, 2.5, existing.scale) : existing.scale;
      const visible = body.visible !== undefined ? (body.visible ? 1 : 0) : existing.visible;

      let mediaKey = existing.media_key;
      if (body.resetImage && existing.fallback_src) {
        if (existing.media_key) {
          ctx.waitUntil(env.MEDIA.delete(existing.media_key));
        }
        mediaKey = null;
      }

      await env.DB.prepare(
        "UPDATE gallery_items SET media_key = ?, alt = ?, caption = ?, wide = ?, focal_x = ?, focal_y = ?, scale = ?, visible = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
      )
        .bind(mediaKey, alt, caption, wide, focalX, focalY, scale, visible, itemId)
        .run();

      const updated = await env.DB.prepare("SELECT * FROM gallery_items WHERE id = ?")
        .bind(itemId)
        .first<GalleryItemRow>();
      return json({ item: updated ? serializeGalleryItem(updated) : null });
    }

    if (method === "DELETE") {
      const existing = await env.DB.prepare("SELECT media_key FROM gallery_items WHERE id = ?")
        .bind(itemId)
        .first<{ media_key: string | null }>();
      if (!existing) return json({ error: "Gallery item not found" }, 404);

      await env.DB.prepare("DELETE FROM gallery_items WHERE id = ?").bind(itemId).run();
      if (existing.media_key) {
        ctx.waitUntil(env.MEDIA.delete(existing.media_key));
      }
      return json({ deleted: true, id: itemId });
    }
  }

  // --- SITE SETTINGS (Stats, Packages, etc.) ---
  const settingMatch = path.match(/^\/api\/admin\/site-settings\/([^/]+)$/);
  if (settingMatch) {
    const key = decodeURIComponent(settingMatch[1]).trim();
    if (!key || !/^[a-z0-9._-]+$/i.test(key)) {
      return json({ error: "Invalid setting key" }, 400);
    }

    if (method === "PUT") {
      const body = (await request.json()) as { site?: string; value?: unknown };
      if (body.value === undefined) {
        return json({ error: "value is required" }, 400);
      }
      const site = body.site?.trim() || "main";
      const serialized = JSON.stringify(body.value);

      await env.DB.prepare(
        `INSERT INTO site_settings (site, key, value_json)
         VALUES (?, ?, ?)
         ON CONFLICT(site, key) DO UPDATE SET
           value_json = excluded.value_json,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
      )
        .bind(site, key, serialized)
        .run();

      return json({ key, value: body.value });
    }

    if (method === "DELETE") {
      const url = new URL(request.url);
      const site = url.searchParams.get("site") || "main";
      await env.DB.prepare("DELETE FROM site_settings WHERE site = ? AND key = ?")
        .bind(site, key)
        .run();
      return json({ reset: true, key });
    }
  }

  return json({ error: "Not Found" }, 404);
}

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (path.startsWith("/media/")) {
        if (request.method !== "GET" && request.method !== "HEAD") {
          return new Response("Method Not Allowed", { status: 405 });
        }
        return await handleMediaGet(request, env, path.slice("/media/".length));
      }

      if (path === "/api/me" && request.method === "GET") {
        const email = await getAdminEmail(request, env, true);
        return json({ isAdmin: Boolean(email), email }, 200, { "cache-control": "no-store" });
      }

      if (path === "/api/auth/google" && request.method === "GET") {
        if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
          return new Response(null, {
            status: 302,
            headers: {
              location: "/admin?error=google_not_configured",
              "cache-control": "no-store",
            },
          });
        }
        const state = crypto.randomUUID();
        const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
        const secure = isLocal ? "" : "; Secure";
        const redirectUri = `${url.origin}/api/auth/google/callback`;
        const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        authUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
        authUrl.searchParams.set("redirect_uri", redirectUri);
        authUrl.searchParams.set("response_type", "code");
        authUrl.searchParams.set("scope", "openid email profile");
        authUrl.searchParams.set("prompt", "select_account");
        authUrl.searchParams.set("state", state);

        return new Response(null, {
          status: 302,
          headers: {
            location: authUrl.toString(),
            "set-cookie": `${OAUTH_STATE_COOKIE}=${encodeURIComponent(state)}; Path=/; Max-Age=600; HttpOnly; SameSite=Lax${secure}`,
            "cache-control": "no-store",
          },
        });
      }

      if (path === "/api/auth/google/callback" && request.method === "GET") {
        const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
        const secure = isLocal ? "" : "; Secure";
        const clearState = `${OAUTH_STATE_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`;

        const fail = (code: string) =>
          new Response(null, {
            status: 302,
            headers: {
              location: `/admin?error=${encodeURIComponent(code)}`,
              "set-cookie": clearState,
              "cache-control": "no-store",
            },
          });

        if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
          return fail("google_not_configured");
        }

        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const storedState = getCookie(request, OAUTH_STATE_COOKIE);
        if (!code || !state || !storedState || state !== storedState) {
          return fail("invalid_state");
        }

        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: env.GOOGLE_CLIENT_ID,
            client_secret: env.GOOGLE_CLIENT_SECRET,
            redirect_uri: `${url.origin}/api/auth/google/callback`,
            grant_type: "authorization_code",
          }),
        });
        if (!tokenRes.ok) return fail("token_exchange_failed");
        const tokenData = (await tokenRes.json()) as { access_token?: string };
        if (!tokenData.access_token) return fail("token_exchange_failed");

        const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
          headers: { authorization: `Bearer ${tokenData.access_token}` },
        });
        if (!userRes.ok) return fail("userinfo_failed");
        const profile = (await userRes.json()) as { email?: string; email_verified?: boolean };
        const email = profile.email_verified
          ? isAllowedEmail(profile.email?.trim().toLowerCase() ?? null, env)
          : null;
        if (!email) return fail("unauthorized");

        const secret = getSessionSecret(env);
        if (!secret) return fail("session_not_configured");
        const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
        const token = await signSessionToken(email, exp, secret);

        const headers = new Headers({
          location: "/?admin=1",
          "cache-control": "no-store",
        });
        headers.append("set-cookie", clearState);
        headers.append(
          "set-cookie",
          `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; SameSite=Lax${secure}`
        );
        if (isLocal) {
          headers.append(
            "set-cookie",
            "dev_admin_logged_out=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax"
          );
        }
        return new Response(null, { status: 302, headers });
      }

      if (path === "/api/login" && request.method === "POST") {
        const body = (await request.json()) as { password?: string; email?: string };
        const expected = env.ADMIN_PASSWORD;
        if (!expected) {
          return json({ error: "ADMIN_PASSWORD is not configured on the Worker yet." }, 503);
        }
        if (!body.password || body.password !== expected) {
          return json({ error: "Incorrect passcode." }, 401);
        }
        const email = isAllowedEmail(
          body.email?.trim().toLowerCase() || "priyankapal0311@gmail.com",
          env
        );
        if (!email) {
          return json({ error: "This email is not authorized." }, 403);
        }
        const secret = getSessionSecret(env) || expected;
        const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
        const token = await signSessionToken(email, exp, secret);
        const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
        const secure = isLocal ? "" : "; Secure";
        const headers = new Headers({
          ...JSON_HEADERS,
          "cache-control": "no-store",
        });
        headers.append(
          "set-cookie",
          `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; SameSite=Lax${secure}`
        );
        if (isLocal) {
          headers.append(
            "set-cookie",
            "dev_admin_logged_out=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax"
          );
        }
        return new Response(JSON.stringify({ isAdmin: true, email }), { status: 200, headers });
      }

      if (path === "/api/logout" && request.method === "GET") {
        const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
        const secure = isLocal ? "" : "; Secure";
        const headers = new Headers({
          location: "/",
          "cache-control": "no-store",
        });
        headers.append(
          "set-cookie",
          `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`
        );
        if (isLocal) {
          headers.append("set-cookie", "dev_admin_logged_out=1; Path=/; HttpOnly; SameSite=Lax");
        }
        return new Response(null, { status: 302, headers });
      }

      if (path === "/api/dev-login" && request.method === "GET") {
        const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
        if (!isLocal) return new Response("Not Found", { status: 404 });
        return new Response(null, {
          status: 302,
          headers: {
            location: "/?admin=1",
            "set-cookie": "dev_admin_logged_out=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax",
            "cache-control": "no-store",
          },
        });
      }

      if (path === "/api/content" && request.method === "GET") {
        return await handleGetContent(request, env);
      }

      if (path === "/api/site-images" && request.method === "GET") {
        return await handleGetSiteImages(request, env);
      }

      if (path === "/api/site-settings" && request.method === "GET") {
        return await handleGetSiteSettings(request, env);
      }

      if (path.startsWith("/api/admin/")) {
        return await handleAdminApi(request, env, ctx, path);
      }

      return await env.ASSETS.fetch(request);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Internal Server Error";
      return json({ error: message }, 500);
    }
  },
};

export default worker;
