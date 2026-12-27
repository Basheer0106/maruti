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
**On your computer:** run `npm run server` (port 8787). `npm run dev` forwards `/api` to it and the admin panel uses the key automatically.

**On Vercel (live site):** the `api/` folder holds serverless functions that store enquiries in Upstash Redis (free).
1. Vercel project > **Storage** > create / connect **Upstash Redis** (Marketplace). This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` automatically.
2. Project > **Settings > Environment Variables**: add `ADMIN_KEY` = a long random text of your own.
3. **Redeploy.**
4. In the admin panel open *Website enquiries*, paste the same key once. It is remembered on that computer (press *Forget key* to clear it).
Do not put the key in a `VITE_` variable on a public site: that would publish it inside the website's code.

Enquiries are stored as JSON (local: `server/data/enquiries.json`, back it up). Visitors can send 5 enquiries per 10 minutes.



## Your own domain (maruthimotors.com + admin.maruthimotors.com)
No settings needed in the code: on a custom domain the main address shows only the landing page and `admin.` (or `billing.`) shows only the login + admin panel.
1. Vercel > your project > Settings > Domains: add `maruthimotors.com`, `www.maruthimotors.com` and `admin.maruthimotors.com`.
2. At your domain registrar add the DNS records Vercel shows (normally `A  @  76.76.21.21` and `CNAME  www` and `CNAME  admin` -> `cname.vercel-dns.com`).
3. Wait for Vercel to show "Valid Configuration" (a few minutes up to a few hours).
Note: admin data (customers, bills, users) is stored in the browser of the address it was entered on, so data entered on `*.vercel.app` will not appear on `admin.maruthimotors.com`. Use Settings > Download backup and Restore backup to move it.


## Hosting on Hostinger (instead of Vercel)
`npm run package:hostinger` builds the site and makes two ready-to-upload folders in `hostinger-deploy/`:
- `maruthimotors.com/` -> upload into that domain's `public_html` (site + `api/` enquiry backend + `.htaccess`)
- `admin.maruthimotors.com/` -> upload into the admin subdomain's folder (site + `.htaccess`)

The enquiry backend is plain PHP (`hostinger/api/enquiries.php`), no database. Run it with `ADMIN_KEY=somevalue` first if you want to lock the enquiry list (optional).


## Enquiries and the (optional) admin key
The Website enquiries page opens straight to the list, with no key. Anyone who knows the address `/api/enquiries` can then read and delete enquiries (names and phone numbers), so this is only a light protection.
To lock it, set the same value as `ADMIN_KEY` on the server and as `VITE_ADMIN_KEY` where the site is built, then deploy again; the admin panel then sends the key by itself (still nothing to type).
On Vercel the enquiries are saved in an Upstash Redis database: add it in the project's Storage tab.
