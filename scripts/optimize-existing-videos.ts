import { execFile } from "node:child_process";
import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ORIGIN = "https://priyankainberlin.com";
const BUCKET = "priyanka-portfolio-media";
const DB_NAME = "priyanka-portfolio-db";
const TMP_DIR = "/private/var/folders/0v/srkd50c571d9n8b93f110mm80000gn/T/opencode/opt-videos";

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const FORCE = args.has("--force");
const REGEN_POSTERS = args.has("--regen-posters");

const WRANGLER_ENV = {
  ...process.env,
  NPM_CONFIG_REGISTRY: "https://registry.npmjs.org",
};

type MediaItemRow = {
  id: string;
  section_id: string;
  site: string;
  type: "video" | "photo";
  media_key: string;
  poster_key: string | null;
};

async function run(cmd: string[], env = process.env): Promise<string> {
  const [bin, ...rest] = cmd;
  const { stdout } = await execFileAsync(bin, rest, {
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

async function probeDuration(filePath: string): Promise<number> {
  try {
    const out = await run([
      "ffprobe",
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ]);
    const val = Number.parseFloat(out.trim());
    return Number.isFinite(val) ? val : 1;
  } catch {
    return 1;
  }
}

async function transcodeVideo(inputPath: string, outMp4Path: string): Promise<void> {
  // Fit within 1920x1080 (landscape) or 1080x1920 (portrait), never upscaling, always even dims
  const scaleFilter =
    "scale='if(gte(iw,ih),min(1920,iw),min(1080,iw))':'if(gte(iw,ih),min(1080,ih),min(1920,ih))':force_original_aspect_ratio=decrease:force_divisible_by=2";

  await run([
    "ffmpeg",
    "-y",
    "-v",
    "error",
    "-i",
    inputPath,
    "-map",
    "0:v:0",
    "-map",
    "0:a:0?",
    "-vf",
    scaleFilter,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-profile:v",
    "high",
    "-level",
    "4.1",
    "-crf",
    "24",
    "-preset",
    "medium",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-ac",
    "2",
    "-movflags",
    "+faststart",
    outMp4Path,
  ]);
}

async function generatePosterWebp(videoPath: string, outWebpPath: string): Promise<void> {
  const duration = await probeDuration(videoPath);
  const seekSec = Math.min(0.5, Math.max(0.1, duration * 0.1));
  const tmpJpg = `${outWebpPath}.tmp.jpg`;

  await run([
    "ffmpeg",
    "-y",
    "-v",
    "error",
    "-ss",
    seekSec.toFixed(2),
    "-i",
    videoPath,
    "-vframes",
    "1",
    "-vf",
    "scale='min(720,iw)':-2",
    "-q:v",
    "3",
    tmpJpg,
  ]);
  await run(["cwebp", "-quiet", "-q", "82", "-m", "4", tmpJpg, "-o", outWebpPath]);
  rmSync(tmpJpg, { force: true });
}

async function photoToWebp(inputPath: string, outWebpPath: string): Promise<void> {
  const tmpJpg = `${outWebpPath}.tmp.jpg`;
  const dimOut = await run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", inputPath]);
  const w = Number(dimOut.match(/pixelWidth:\s*(\d+)/)?.[1] ?? 0);
  const h = Number(dimOut.match(/pixelHeight:\s*(\d+)/)?.[1] ?? 0);
  const sipsArgs = ["sips", "-s", "format", "jpeg", "-s", "formatOptions", "96"];
  if (Math.max(w, h) > 2400) {
    sipsArgs.push("-Z", "2400");
  }
  sipsArgs.push(inputPath, "--out", tmpJpg);
  await run(sipsArgs);
  await run(["cwebp", "-quiet", "-q", "92", "-m", "4", tmpJpg, "-o", outWebpPath]);
  rmSync(tmpJpg, { force: true });
}

async function uploadToR2(key: string, filePath: string, contentType: string): Promise<void> {
  await run(
    [
      "npx",
      "wrangler",
      "r2",
      "object",
      "put",
      `${BUCKET}/${key}`,
      `--file=${filePath}`,
      `--content-type=${contentType}`,
      "--cache-control=public, max-age=31536000, immutable",
      "--remote",
    ],
    WRANGLER_ENV
  );
}

function sqlEscape(val: string): string {
  return val.replace(/'/g, "''");
}

function fmtMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function main() {
  mkdirSync(TMP_DIR, { recursive: true });

  const videoFilter = FORCE ? "" : "AND m.media_key NOT LIKE '%-opt.mp4'";
  const videoRows = await d1Query<MediaItemRow>(
    `SELECT m.id, m.section_id, s.site, m.type, m.media_key, m.poster_key
     FROM media_items m
     JOIN sections s ON s.id = m.section_id
     WHERE m.type = 'video' ${videoFilter}`
  );

  const photoRows = await d1Query<MediaItemRow>(
    `SELECT m.id, m.section_id, s.site, m.type, m.media_key, m.poster_key
     FROM media_items m
     JOIN sections s ON s.id = m.section_id
     WHERE m.type = 'photo' AND m.media_key NOT LIKE '%.webp'`
  );

  console.log(
    `Found ${videoRows.length} video(s) and ${photoRows.length} carousel photo(s) to optimize.${DRY_RUN ? " (dry-run)" : ""}`
  );

  if (DRY_RUN) {
    for (const row of [...videoRows, ...photoRows]) {
      console.log(
        `  [${row.type}] ${row.id}: ${row.media_key} (poster: ${row.poster_key ?? "none"})`
      );
    }
    return;
  }

  const sqlStatements: string[] = [];
  let totalBefore = 0;
  let totalAfter = 0;
  let doneVideos = 0;
  let donePhotos = 0;

  for (const row of videoRows) {
    const ext = row.media_key.split(".").pop() || "mp4";
    const srcPath = join(TMP_DIR, `${row.id}.${ext}`);
    const outPath = join(TMP_DIR, `${row.id}-opt.mp4`);
    const posterPath = join(TMP_DIR, `${row.id}-poster.webp`);

    try {
      const res = await fetch(`${ORIGIN}/media/${row.media_key}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${row.media_key}`);
      await writeFile(srcPath, Buffer.from(await res.arrayBuffer()));
      const beforeSize = statSync(srcPath).size;

      await transcodeVideo(srcPath, outPath);
      const afterSize = statSync(outPath).size;

      const newMediaKey = `${row.site}/${row.section_id}/${row.id}-opt.mp4`;
      await uploadToR2(newMediaKey, outPath, "video/mp4");

      let newPosterKey = row.poster_key;
      if (!newPosterKey || REGEN_POSTERS) {
        await generatePosterWebp(outPath, posterPath);
        newPosterKey = `${row.site}/${row.section_id}/${row.id}-poster.webp`;
        await uploadToR2(newPosterKey, posterPath, "image/webp");
      }

      const posterSql = newPosterKey ? `'${sqlEscape(newPosterKey)}'` : "NULL";
      sqlStatements.push(
        `UPDATE media_items SET media_key = '${sqlEscape(newMediaKey)}', poster_key = ${posterSql}, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = '${sqlEscape(row.id)}';`
      );

      totalBefore += beforeSize;
      totalAfter += afterSize;
      doneVideos += 1;
      const pct = beforeSize > 0 ? Math.round((1 - afterSize / beforeSize) * 100) : 0;
      console.log(
        `[video ${doneVideos}/${videoRows.length}] OK ${row.id}: ${fmtMb(beforeSize)} -> ${fmtMb(afterSize)} (${pct >= 0 ? `-${pct}%` : `+${-pct}%`})`
      );
    } catch (err) {
      console.error(
        `[video FAIL] ${row.id} (${row.media_key}):`,
        err instanceof Error ? err.message : String(err)
      );
    } finally {
      rmSync(srcPath, { force: true });
      rmSync(outPath, { force: true });
      rmSync(posterPath, { force: true });
    }
  }

  for (const row of photoRows) {
    const ext = row.media_key.split(".").pop() || "jpg";
    const srcPath = join(TMP_DIR, `${row.id}.${ext}`);
    const outPath = join(TMP_DIR, `${row.id}-opt.webp`);

    try {
      const res = await fetch(`${ORIGIN}/media/${row.media_key}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${row.media_key}`);
      await writeFile(srcPath, Buffer.from(await res.arrayBuffer()));
      const beforeSize = statSync(srcPath).size;

      await photoToWebp(srcPath, outPath);
      const afterSize = statSync(outPath).size;

      const newMediaKey = `${row.site}/${row.section_id}/${row.id}-opt.webp`;
      await uploadToR2(newMediaKey, outPath, "image/webp");

      sqlStatements.push(
        `UPDATE media_items SET media_key = '${sqlEscape(newMediaKey)}', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = '${sqlEscape(row.id)}';`
      );

      totalBefore += beforeSize;
      totalAfter += afterSize;
      donePhotos += 1;
      console.log(
        `[photo ${donePhotos}/${photoRows.length}] OK ${row.id}: ${fmtMb(beforeSize)} -> ${fmtMb(afterSize)}`
      );
    } catch (err) {
      console.error(
        `[photo FAIL] ${row.id} (${row.media_key}):`,
        err instanceof Error ? err.message : String(err)
      );
    } finally {
      rmSync(srcPath, { force: true });
      rmSync(outPath, { force: true });
    }
  }

  if (sqlStatements.length > 0) {
    const sqlFile = join(TMP_DIR, "update-videos.sql");
    writeFileSync(sqlFile, sqlStatements.join("\n") + "\n", "utf8");
    console.log(`Applying ${sqlStatements.length} D1 update(s)…`);
    await run(
      ["npx", "wrangler", "d1", "execute", DB_NAME, "--remote", `--file=${sqlFile}`],
      WRANGLER_ENV
    );
    rmSync(sqlFile, { force: true });
  }

  console.log(
    `Done! Optimized ${doneVideos} video(s) and ${donePhotos} carousel photo(s). Total: ${fmtMb(totalBefore)} -> ${fmtMb(totalAfter)}.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
