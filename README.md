# Maruthi Motors – workshop manager

React + Vite. Run `npm install` then `npx vite` (port 5188). Build with `npm run build`.

## Login (demo)
Two super admins are created on first run: `admin1` and `admin2`, password `Maruthi@123`.
**Change both passwords after first login** (sidebar > Change password). Super admins can create staff and tick which pages each may open.

> Login and permissions are enforced in the browser only (data lives in localStorage). It keeps casual users out of pages but is not server-grade security.

## Hosting (Vercel etc.)
By default the landing page (`#/`) and the admin login (`#/login`) live on the SAME address, so a plain `*.vercel.app` link works: open `https://your-site.vercel.app/#/login`.

## Subdomain billing (optional)
Only if you own a domain: build with `VITE_SPLIT_DOMAINS=true`.

- `www.yourdomain.com` shows the single-page landing site.
- `billing.yourdomain.com` shows the login + admin panel (any host starting with `billing.`).
- Deploy the same `dist/` to both hosts and add the DNS records. Set `VITE_BILLING_URL` and `VITE_SITE_URL` at build time so the links point across.
- Note: localStorage is per host, so shop data entered on `billing.` stays on that browser.

## Website enquiries (contact form -> admin panel)
The landing-page form posts to a small server (`server/index.js`, no extra packages, Node 18+).
- Run it: `npm run server` (port 8787). `npm run dev` proxies `/api` to it.
- On first start it makes an **admin key** in `server/data/admin.key`. The admin panel sends it automatically, so nobody types it. In production set `ADMIN_KEY` for the server and the same value as `VITE_ADMIN_KEY` when building the site.
- Enquiries are stored in `server/data/enquiries.json` (back this file up).
- In production, host the server with the site (same domain, `/api` forwarded to it) or set `VITE_API_URL` at build time. Set `ALLOW_ORIGIN` to your website address.
- The key is built into the admin panel's code, so it only keeps out people who never open that panel. Do not reuse it anywhere else.
