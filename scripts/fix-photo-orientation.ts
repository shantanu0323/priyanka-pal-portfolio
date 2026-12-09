import { execFile } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ORIGIN = "https://priyankainberlin.com";
const BUCKET = "priyanka-portfolio-media";
const DB_NAME = "priyanka-portfolio-db";
const TMP_DIR = "/private/var/folders/0v/srkd50c571d9n8b93f110mm80000gn/T/opencode/ori-fix";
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

  const rows = await d1Query<{ id: string; site: string; media_key: string }>(
    "SELECT id, site, media_key FROM gallery_items WHERE media_key IS NOT NULL"
  );
  console.log(`Checking orientation of ${rows.length} gallery photo(s)…`);

  const sqlStatements: string[] = [];
  let fixedCount = 0;
  let checkedCount = 0;

  await mapPool(rows, CONCURRENCY, async (row) => {
    let srcPath = "";
    let origExt = "";
    for (const ext of ["heic", "jpg", "jpeg", "png"]) {
      try {
        const r = await fetch(`${ORIGIN}/media/${row.site}/gallery/${row.id}.${ext}`, {
          signal: AbortSignal.timeout(25000),
        });
        if (!r.ok) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        origExt = ext;
        srcPath = join(TMP_DIR, `${row.id}.${ext}`);
        await writeFile(srcPath, buf);
        break;
      } catch {
        continue;
      }
    }
    if (!srcPath) return;

    const jpgPath = join(TMP_DIR, `${row.id}.src.jpg`);
    const uprightFullJpg = join(TMP_DIR, `${row.id}.full.jpg`);
    const uprightThumbJpg = join(TMP_DIR, `${row.id}.thumb.jpg`);
    const fullWebp = join(TMP_DIR, `${row.id}.full.webp`);
    const thumbWebp = join(TMP_DIR, `${row.id}.thumb.webp`);

    try {
      await run([
        "sips",
        "-s",
        "format",
        "jpeg",
        "-s",
        "formatOptions",
        "96",
        srcPath,
        "--out",
        jpgPath,
      ]);
      const fileInfo = await run(["file", jpgPath]);
      const match = fileInfo.match(/orientation=([^,\]]+)/);
      const orientation = match ? match[1].trim() : "upper-left";
      checkedCount += 1;

      if (orientation === "upper-left") {
        return;
      }

      // Bake EXIF orientation into upright pixels + resize cleanly with ffmpeg
      await run([
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-i",
        jpgPath,
        "-vf",
        "scale='min(2400,iw)':'min(2400,ih)':force_original_aspect_ratio=decrease",
        "-q:v",
        "2",
        uprightFullJpg,
      ]);
      await run([
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-i",
        jpgPath,
        "-vf",
        "scale='min(960,iw)':'min(960,ih)':force_original_aspect_ratio=decrease",
        "-q:v",
        "2",
        uprightThumbJpg,
      ]);

      await run(["cwebp", "-quiet", "-q", "92", "-m", "4", uprightFullJpg, "-o", fullWebp]);
      await run(["cwebp", "-quiet", "-q", "90", "-m", "4", uprightThumbJpg, "-o", thumbWebp]);

      const newMediaKey = `${row.site}/gallery/${row.id}-opt2.webp`;
      const newThumbKey = `${row.site}/gallery/${row.id}-thumb2.webp`;

      await Promise.all([uploadToR2(newMediaKey, fullWebp), uploadToR2(newThumbKey, thumbWebp)]);

      sqlStatements.push(
        `UPDATE gallery_items SET media_key = '${sqlEscape(newMediaKey)}', thumb_key = '${sqlEscape(newThumbKey)}', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = '${sqlEscape(row.id)}';`
      );
      fixedCount += 1;
      console.log(`[FIXED #${fixedCount}] ${row.id} (${origExt}, was ${orientation})`);
    } catch (err) {
      console.error(`[FAIL] ${row.id}:`, err instanceof Error ? err.message : String(err));
    } finally {
      for (const p of [srcPath, jpgPath, uprightFullJpg, uprightThumbJpg, fullWebp, thumbWebp]) {
        rmSync(p, { force: true });
      }
    }
  });

  if (sqlStatements.length > 0) {
    const sqlFile = join(TMP_DIR, "fix-orientation.sql");
    writeFileSync(sqlFile, sqlStatements.join("\n") + "\n", "utf8");
    console.log(`Applying ${sqlStatements.length} D1 updates…`);
    await run(
      ["npx", "wrangler", "d1", "execute", DB_NAME, "--remote", `--file=${sqlFile}`],
      WRANGLER_ENV
    );
    rmSync(sqlFile, { force: true });
  }

  console.log(
    `Done! Checked ${checkedCount} photo(s), fixed orientation on ${fixedCount} photo(s).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
