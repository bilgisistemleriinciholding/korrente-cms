# Korrente CMS

Strapi 5 backend for the Korrente site. This is **not** deployed to Strapi Cloud — it runs on a self-managed VPS. This document covers local development and, primarily, how to deploy and maintain it on that VPS.

## Stack

- Strapi 5.50.0 (TypeScript)
- Database: SQLite by default (`better-sqlite3`), file at `.tmp/data.db`. PostgreSQL and MySQL are also supported out of the box via env vars (`config/database.ts`) with no code changes needed — see [Database](#database-sqlite-vs-postgresql).
- Node.js: `>=20.0.0 <=26.x.x` (see `package.json` → `engines`). Node 20 or 22 LTS is recommended — those are what Strapi 5 is actually tested against.

## Local development

```bash
npm ci
cp .env.example .env   # then fill in real secrets, see below
npm run develop
```

Admin panel: http://localhost:1337/admin

---

## Deploying to a VPS

### Why Linux, not Windows

Use a **Linux VPS** — Ubuntu 22.04 or 24.04 LTS is the safe default. Every mainstream VPS provider (Hetzner, DigitalOcean, OVH, Contabo, etc.) is cheapest and best-supported on Linux, and all the standard Node.js production tooling (PM2, systemd, nginx, certbot) assumes it. Windows Server is technically capable of running Node, but it costs more, has a smaller license footprint on VPS providers, and every guide/tool you'll reach for (including this one) assumes a Linux shell. There's no upside here — go with Ubuntu.

### What you need on the server

- A Linux VPS (Ubuntu 22.04/24.04 LTS), reachable via SSH, with a non-root sudo user.
- A domain or subdomain pointed at the VPS's IP (e.g. `cms.korrente.com`), for HTTPS.
- Node.js 20.x or 22.x LTS
- npm (ships with Node)
- git
- nginx (reverse proxy + TLS termination)
- PM2 (process manager, keeps Strapi alive across crashes/reboots)
- certbot (free TLS certificate via Let's Encrypt)
- ufw (firewall) — optional but recommended

### 1. Base server setup

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git nginx ufw

# Firewall: only SSH, HTTP, HTTPS reach the outside. Strapi's own port (1337)
# stays internal — nginx proxies to it, it should never be exposed directly.
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

### 2. Install Node.js

Use NodeSource (or `nvm` if you'd rather manage versions per-project):

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # confirm v22.x
```

### 3. Get the code

```bash
sudo mkdir -p /var/www/korrente-cms
sudo chown $USER:$USER /var/www/korrente-cms
git clone https://github.com/bilgisistemleriinciholding/korrente-cms.git /var/www/korrente-cms
cd /var/www/korrente-cms
```

Use an SSH deploy key or a fine-scoped PAT for this clone if the repo is private — don't put a personal token with broad access on the server.

### 4. Environment variables

```bash
cp .env.example .env
```

Fill in `.env` with real values — **never commit this file** (`.env` is already gitignored). Generate strong random secrets rather than leaving the placeholder text:

```bash
# run once per secret, paste the output into .env
openssl rand -base64 32
```

| Variable | Purpose |
|---|---|
| `HOST` | Keep `0.0.0.0` — nginx proxies to it locally. |
| `PORT` | Keep `1337` unless you have a reason to change it. |
| `APP_KEYS` | Comma-separated list of random strings (generate 2–4, see above). |
| `API_TOKEN_SALT` | Random string, `openssl rand -base64 32`. |
| `ADMIN_JWT_SECRET` | Random string, same method. |
| `TRANSFER_TOKEN_SALT` | Random string, same method. |
| `JWT_SECRET` | Random string, same method. |
| `ENCRYPTION_KEY` | Random string, same method. |

If you go with PostgreSQL instead of the SQLite default (see below), also set `DATABASE_CLIENT=postgres` plus `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` (and `DATABASE_SSL=true` if your Postgres requires it).

### Database: SQLite vs PostgreSQL

The repo defaults to SQLite (`.tmp/data.db`), which is genuinely fine for a low-to-moderate-traffic single-server marketing-site CMS like this — it's one file, zero extra services to run, and trivial to back up. Stick with it unless you have a specific reason not to (e.g. multiple app instances behind a load balancer, or expected concurrent-write load).

If you do want PostgreSQL, `config/database.ts` already supports it — no code changes required, just install Postgres, create a database/user, and set the `DATABASE_*` env vars above.

**Whichever you choose, back it up** (see [Backups](#backups)) — it is not part of the git repo and lives only on the server.

### 5. Install dependencies and build

```bash
npm ci
npm run build
```

### 6. Run with PM2

```bash
sudo npm install -g pm2
pm2 start npm --name korrente-cms -- start
pm2 save
pm2 startup   # follow the printed instructions to enable start-on-boot
```

Useful PM2 commands:

```bash
pm2 status
pm2 logs korrente-cms
pm2 restart korrente-cms
```

### 7. Nginx reverse proxy

Create `/etc/nginx/sites-available/korrente-cms`:

```nginx
server {
    listen 80;
    server_name cms.korrente.com;

    client_max_body_size 50M;   # allow larger media uploads

    location / {
        proxy_pass http://127.0.0.1:1337;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/korrente-cms /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 8. HTTPS via Let's Encrypt

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d cms.korrente.com
```

Certbot edits the nginx config to redirect HTTP → HTTPS and sets up auto-renewal.

### 9. Create the first admin user

Visit `https://cms.korrente.com/admin` and follow the setup screen to create the first super-admin account.

### 10. Lock down CORS and cross-origin media for production

The repo ships with Strapi's *default* CORS/security middleware (`config/middlewares.ts` just lists `'strapi::cors'` and `'strapi::security'` with no custom config), which is permissive and meant for local development. Since the frontend is served from a different origin than this CMS (whatever host it ends up on — Vercel, GitHub Pages, a custom domain, etc.), before going live restrict CORS to that real origin, and explicitly allow the frontend to load uploaded media (images/PDFs) — by default Strapi sends a `Cross-Origin-Resource-Policy: same-origin` header that blocks exactly that. Update `config/middlewares.ts`:

```ts
export default [
  'strapi::logger',
  'strapi::errors',
  {
    name: 'strapi::security',
    config: {
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    },
  },
  {
    name: 'strapi::cors',
    config: {
      origin: ['https://www.korrente.com'],   // replace with the actual frontend domain(s)
    },
  },
  'strapi::poweredBy',
  'strapi::query',
  'strapi::body',
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];
```

Set `origin` to whichever domain(s) actually serve the frontend once that's decided (add both during any transition period, e.g. an old and new host). Rebuild and restart (`npm run build && pm2 restart korrente-cms`) after this change.

### 11. Migrate your existing content

**A fresh `git clone` on the VPS does *not* bring your content with it.** Everything you've created through the local admin panel — entries, pages, and uploaded media — lives in `.tmp/data.db` (SQLite) and `public/uploads/`, both of which are gitignored and were never pushed to GitHub. Only the *code* (content-type schemas under `src/api`) is in git. Without an explicit migration step, the VPS boots with an empty database and no media.

Two ways to move it over, once the VPS instance is otherwise up and running:

**Option A — Strapi's built-in transfer tool** (recommended; works over the network, no server file access needed). From your local machine, after creating a transfer token on the VPS instance (admin panel → Settings → Transfer Tokens):

```bash
npm run strapi transfer -- --to https://cms.korrente.com/admin
```

**Option B — copy the SQLite file and uploads directly** (simpler for a one-time initial deploy, since both sides use SQLite). Do this *before* Strapi has started on the VPS for the first time, so it doesn't create its own empty DB that then gets clobbered mid-write:

```bash
scp .tmp/data.db user@vps-host:/var/www/korrente-cms/.tmp/data.db
rsync -avz public/uploads/ user@vps-host:/var/www/korrente-cms/public/uploads/
```

Either way, back up the destination database before overwriting it if it already has any real content on it.

### Backups

Nothing on the server is covered by git. Back up, on a schedule:

- **Database**: `.tmp/data.db` if using SQLite (a plain file — copy it), or a `pg_dump` if using PostgreSQL.
- **Uploaded media**: `public/uploads/` — every image/file editors upload through the admin panel lives here, not in git.
- **`.env`**: keep a secure copy of the secrets somewhere other than the server itself (password manager, not git).

A simple approach: a nightly cron job that tars `.tmp/data.db` + `public/uploads/` and pushes it somewhere off-server (S3, Backblaze, etc.).

### Updating / redeploying

```bash
cd /var/www/korrente-cms
git pull origin main        # or `client`, whichever remote you deploy from
npm ci
npm run build
pm2 restart korrente-cms
```

Strapi reconciles the database schema against your content-type definitions automatically on boot, so a normal content-type change needs no separate migration step — just build and restart as above.
