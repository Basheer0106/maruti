# Maruthi Motors – workshop manager

React website + Node backend + SQLite database.

- **Website / admin panel:** React (Vite), built into `dist/`.
- **Backend:** one Node program (`server/index.js`, no extra packages) that serves the website and the API under `/api`.
- **Database:** SQLite file `server/data/maruthi.db` (Node's built-in `node:sqlite`, needs **Node 22.5 or newer**), designed in **third normal form** – see [docs/database.md](docs/database.md).

## Run it on your computer

```
npm install
npm run build        # builds the website into dist/
npm start            # http://localhost:8787  (website + API)
npm run seed:demo    # optional: 4 demo customers, 5 items, expenses and 10 staff
```

For development with auto-reload run two terminals: `npm run server` and `npm run dev` (website on http://localhost:5188, which forwards `/api` to the backend).

## First login
The first start creates two super admins: **admin1** and **admin2**, password **Maruthi@123** (or the value of `ADMIN_PASSWORD` if you set it before the first start). **Change both passwords right away** (sidebar > Change password). Every new password must have at least 8 characters with an uppercase letter, a lowercase letter, a number and a special character, and no spaces (existing passwords keep working until they are changed). The demo staff (`staff1a`…`staff2e`) use password `Staff@123` (`STAFF_PASSWORD` to change); delete them or reset their passwords before real use.

## Settings (environment variables, all optional)
| Name | Meaning |
|---|---|
| `PORT` | port to listen on (default 8787) |
| `DB_PATH` | where the SQLite file is kept (default `server/data/maruthi.db`) |
| `ADMIN_PASSWORD` | password for the two super admins created on the very first start |
| `COOKIE_SECURE` | `true` to mark the login cookie Secure (automatic behind an HTTPS proxy that sends `X-Forwarded-Proto: https`) |

## What the backend does
- Login with username + password (scrypt hashed), login cookie is `HttpOnly`, 30 days. Disabled users and password resets log the user out at once. Login attempts are limited.
- Everything is stored in normalized SQLite tables (customers, vehicles, jobs and their documents, payments, stock, purchases, expenses, users …). The browser keeps a copy only while the page is open and sends changes to the server; other people's changes show up within about 15 seconds.
- Access areas ticked for a user are enforced **on the server** (reading and changing). Only super admins can manage users, download or restore backups.
- Invoice / job card / estimate numbers are handed out by the server, so two staff never get the same number.
- Website contact form: `POST /api/enquiries` (public, limited to a few per visitor); the admin panel reads them under Website enquiries.

## Putting it on the internet
Run `npm start` on a server (VPS, Node hosting, Raspberry Pi…) and keep it alive with a process manager (for example `pm2 start npm --name maruthi -- start`). Put an HTTPS reverse proxy (nginx, Caddy…) in front and point **both** names to it:
- `maruthimotors.com` shows only the landing page.
- `admin.maruthimotors.com` shows only the login + admin panel.

(The same Node program answers both names; the website decides what to show from the address. On localhost or a free hosting address both live on one address, login at `#/login`.)
Example Caddy: `maruthimotors.com, www.maruthimotors.com, admin.maruthimotors.com { reverse_proxy localhost:8787 }`.

Plain shared hosting that cannot run Node (and Vercel/Netlify, which have no permanent disk for SQLite) will not work for this version.

## Backups of the database
- **Automatic:** the server saves a full, consistent copy of the database once a day (first one right after it starts) into `server/data/backups/` and keeps the newest 30 (`BACKUP_DIR`, `BACKUP_KEEP` to change).
- **In the app:** Settings > *Backup of the database* (super admins): **Backup now**, **Download** any copy (a normal SQLite `.db` file), **Delete**, plus *Download as JSON* / *Restore from JSON* for moving data between systems.
- **Command line:** `npm run backup` makes one now. To put one back, **stop the server**, run `npm run restore -- maruthi-2026-12-28-1012.db` (or a full path) and start the server again; the database you had before is kept next to it as `maruthi.db.before-restore`.
- Keep a copy somewhere else too (another disk, cloud drive): backups in the same folder do not help if the whole machine is lost.

## Downloads
- Invoices: PDF. Inventory Slip, Estimate, Job Card, Pre-Invoice: Excel built from `public/templates/maruthi-template.xlsx`.
- Every list has Download CSV / Excel; Reports can be printed or downloaded.
