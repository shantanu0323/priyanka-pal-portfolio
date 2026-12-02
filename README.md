# Priyanka Pal Portfolio

Next.js (static export) + Less, deployed to GitHub Pages via `.github/workflows/nextjs.yml`.

## Develop

```bash
bun install
bun dev
```

## Cloudflare Admin Mode, D1 & R2 ($0 Free Tier)

Inline Edit Mode (upload/replace/reorder videos & photos), Location Video Carousels, and Direct Review Pins run on Cloudflare Workers + D1 + R2 + Cloudflare Access:

1. **Create D1 database & apply schema:**
   ```bash
   bunx wrangler d1 create priyanka-portfolio-db
   # Paste the returned database_id into wrangler.jsonc
   bunx wrangler d1 execute priyanka-portfolio-db --remote --file=worker/schema.sql
   ```
2. **Create R2 bucket:**
   ```bash
   bunx wrangler r2 bucket create priyanka-portfolio-media
   ```
3. **Protect admin routes with Cloudflare Access (Zero Trust → Access → Applications):**
   - Protect `/admin` and `/api/admin/*` (and `/api/me` with optional bypass or session cookie) allowing only Priyanka's and Shantanu's emails.
   - Optionally set `ALLOWED_ADMIN_EMAILS` as a Worker secret/var for an extra allowlist check.
4. **Optional — Auto-sync site reviews to Plane (`PIB`):**
   ```bash
   bunx wrangler secret put PLANE_API_KEY
   bunx wrangler secret put PLANE_WORKSPACE_SLUG
   ```
5. **Local testing:** Add `DEV_ADMIN_EMAIL=you@example.com` to `.dev.vars`, apply `worker/schema.sql` with `--local`, build (`bun run build`), and run `bunx wrangler dev`.

## Deploy

1. Push this repo to GitHub.
2. In the repo: **Settings → Pages → Source: GitHub Actions**.
3. Every push to `main` builds and deploys. The base path is taken from the repo name automatically.
