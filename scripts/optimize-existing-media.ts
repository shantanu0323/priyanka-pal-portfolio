import { execFile } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ORIGIN = "https://priyankainberlin.com";
const BUCKET = "priyanka-portfolio-media";
const DB_NAME = "priyanka-portfolio-db";
const TMP_DIR = "/private/var/folders/0v/srkd50c571d9n8b93f110mm80000gn/T/opencode/opt-media";
const CONCURRENCY = 6;

const WRANGLER_ENV = {
  ...process.env,
  NPM_CONFIG_REGISTRY: "https://registry.npmjs.org",
};

async function run(cmd: string[], env = process.env): Promise<string> {
  const [bin, ...args] = cmd;
  const { stdout } = await execFileAsync(bin, args, {
    env,
    maxBuffer: 20 * 1024 * 1024,
  });
  return stdout;
}

async function d1Query<T>(sql: string): Promise<T[]> {
  const out = await run(
    ["npx", "wrangler", "d1", "execute", DB_NAME, "--remote", "--json", "--command", sql],
    WRANGLER_ENV
  );
  const parsed = JSON.parse(out) as Array<{ results?: T[] }>;
  return parsed[0]?.results ?? [];
}

async function getDimensions(filePath: string): Promise<{ w: number; h: number }> {
  const out = await run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", filePath]);
  const wMatch = out.match(/pixelWidth:\s*(\d+)/);
  const hMatch = out.match(/pixelHeight:\s*(\d+)/);
  return {
    w: wMatch ? Number(wMatch[1]) : 0,
    h: hMatch ? Number(hMatch[1]) : 0,
  };
}

async function toWebp(
  inputPath: string,
  outWebpPath: string,
  maxDim: number,
  quality: number
): Promise<void> {
  const tmpJpg = `${outWebpPath}.tmp.jpg`;
  const { w, h } = await getDimensions(inputPath);
  const longest = Math.max(w, h);
  const sipsArgs = ["sips", "-s", "format", "jpeg", "-s", "formatOptions", "96"];
  if (longest > maxDim) {
    sipsArgs.push("-Z", String(maxDim));
  }
  sipsArgs.push(inputPath, "--out", tmpJpg);
  await run(sipsArgs);
  await run(["cwebp", "-quiet", "-q", String(quality), "-m", "4", tmpJpg, "-o", outWebpPath]);
  rmSync(tmpJpg, { force: true });
}

async function uploadToR2(key: string, filePath: string): Promise<void> {
  await run(
    [
      "npx",
      "wrangler",
      "r2",
      "object",
      "put",
      `${BUCKET}/${key}`,
      `--file=${filePath}`,
      "--content-type=image/webp",
      "--cache-control=public, max-age=31536000, immutable",
      "--remote",
    ],
    WRANGLER_ENV
  );
}

function sqlEscape(val: string): string {
  return val.replace(/'/g, "''");
}

async function mapPool<T, R>(items: T[], limit: number, fn: (item: T, idx: number) => Promise<R>) {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  mkdirSync(TMP_DIR, { recursive: true });

  const galleryRows = await d1Query<{
    id: string;
    site: string;
    media_key: string;
    thumb_key: string | null;
  }>(
    "SELECT id, site, media_key, thumb_key FROM gallery_items WHERE media_key IS NOT NULL AND (thumb_key IS NULL OR thumb_key = '')"
  );

  const slotRows = await d1Query<{
    slot: string;
    site: string;
    media_key: string;
  }>(
    "SELECT slot, site, media_key FROM site_images WHERE media_key IS NOT NULL AND media_key NOT LIKE '%.webp'"
  );

  const locationPhotoRows = await d1Query<{
    id: string;
    section_id: string;
    media_key: string;
  }>(
    "SELECT id, section_id, media_key FROM media_items WHERE type = 'photo' AND media_key IS NOT NULL AND media_key NOT LIKE '%.webp'"
  );

  console.log(
    `Found ${galleryRows.length} gallery item(s), ${slotRows.length} site slot(s), and ${locationPhotoRows.length} location photo(s) to optimize.`
  );

  const sqlStatements: string[] = [];
  let doneGallery = 0;
  let failedGallery = 0;

  await mapPool(galleryRows, CONCURRENCY, async (row) => {
    const ext = row.media_key.split(".").pop() || "bin";
    const srcPath = join(TMP_DIR, `${row.id}.${ext}`);
    const fullPath = join(TMP_DIR, `${row.id}-full.webp`);
    const thumbPath = join(TMP_DIR, `${row.id}-thumb.webp`);

    try {
      const res = await fetch(`${ORIGIN}/media/${row.media_key}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${row.media_key}`);
      await writeFile(srcPath, Buffer.from(await res.arrayBuffer()));

      await toWebp(srcPath, fullPath, 2400, 92);
      await toWebp(srcPath, thumbPath, 960, 90);

      const newMediaKey = `${row.site}/gallery/${row.id}-opt.webp`;
      const newThumbKey = `${row.site}/gallery/${row.id}-thumb.webp`;

      await Promise.all([uploadToR2(newMediaKey, fullPath), uploadToR2(newThumbKey, thumbPath)]);

      sqlStatements.push(
        `UPDATE gallery_items SET media_key = '${sqlEscape(newMediaKey)}', thumb_key = '${sqlEscape(newThumbKey)}', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = '${sqlEscape(row.id)}';`
      );
      doneGallery += 1;
      console.log(`[gallery ${doneGallery}/${galleryRows.length}] OK ${row.id} (${ext} -> webp)`);
    } catch (err) {
      failedGallery += 1;
      console.error(
        `[gallery FAIL] ${row.id} (${row.media_key}):`,
        err instanceof Error ? err.message : String(err)
      );
    } finally {
      rmSync(srcPath, { force: true });
      rmSync(fullPath, { force: true });
      rmSync(thumbPath, { force: true });
    }
  });

  for (const row of slotRows) {
    const safeSlot = row.slot.replace(/[^a-z0-9._-]/gi, "_");
    const ext = row.media_key.split(".").pop() || "bin";
    const srcPath = join(TMP_DIR, `slot-${safeSlot}.${ext}`);
    const fullPath = join(TMP_DIR, `slot-${safeSlot}.webp`);
    try {
      const res = await fetch(`${ORIGIN}/media/${row.media_key}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${row.media_key}`);
      await writeFile(srcPath, Buffer.from(await res.arrayBuffer()));
      await toWebp(srcPath, fullPath, 2400, 92);

      const newMediaKey = `${row.site}/slots/${row.slot}/${crypto.randomUUID()}.webp`;
      await uploadToR2(newMediaKey, fullPath);
      sqlStatements.push(
        `UPDATE site_images SET media_key = '${sqlEscape(newMediaKey)}', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE slot = '${sqlEscape(row.slot)}';`
      );
      console.log(`[slot] OK ${row.slot} (${ext} -> webp)`);
    } catch (err) {
      console.error(`[slot FAIL] ${row.slot}:`, err instanceof Error ? err.message : String(err));
    } finally {
      rmSync(srcPath, { force: true });
      rmSync(fullPath, { force: true });
    }
  }

  let doneLocations = 0;
  let failedLocations = 0;

  await mapPool(locationPhotoRows, CONCURRENCY, async (row) => {
    const ext = row.media_key.split(".").pop() || "bin";
    const srcPath = join(TMP_DIR, `loc-${row.id}.${ext}`);
    const outPath = join(TMP_DIR, `loc-${row.id}.webp`);
    try {
      const res = await fetch(`${ORIGIN}/media/${row.media_key}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${row.media_key}`);
      const rawBuf = Buffer.from(await res.arrayBuffer());
      await writeFile(srcPath, rawBuf);

      await toWebp(srcPath, outPath, 1200, 86);

      const newMediaKey = `main/${row.section_id}/${row.id}-opt.webp`;
      await uploadToR2(newMediaKey, outPath);

      sqlStatements.push(
        `UPDATE media_items SET media_key = '${sqlEscape(newMediaKey)}', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = '${sqlEscape(row.id)}';`
      );
      doneLocations += 1;
      console.log(
        `[location ${doneLocations}/${locationPhotoRows.length}] OK ${row.id} (${(rawBuf.length / 1024).toFixed(0)} KB ${ext} -> webp)`
      );
    } catch (err) {
      failedLocations += 1;
      console.error(
        `[location FAIL] ${row.id} (${row.media_key}):`,
        err instanceof Error ? err.message : String(err)
      );
    } finally {
      rmSync(srcPath, { force: true });
      rmSync(outPath, { force: true });
    }
  });

  if (sqlStatements.length > 0) {
    const sqlFile = join(TMP_DIR, "update-media.sql");
    writeFileSync(sqlFile, sqlStatements.join("\n") + "\n", "utf8");
    console.log(`Applying ${sqlStatements.length} D1 updates…`);
    await run(
      ["npx", "wrangler", "d1", "execute", DB_NAME, "--remote", `--file=${sqlFile}`],
      WRANGLER_ENV
    );
    rmSync(sqlFile, { force: true });
  }

  console.log(
    `Done! Optimized ${doneGallery} gallery photo(s) (${failedGallery} failed), ${slotRows.length} site slot(s), and ${doneLocations} location photo(s) (${failedLocations} failed).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
