// Builds the site and prepares two ready-to-upload folders for Hostinger:
//   hostinger-deploy/maruthimotors.com        -> upload into that domain's public_html
//   hostinger-deploy/admin.maruthimotors.com  -> upload into the admin subdomain's folder
// Usage: npm run package:hostinger [-- yourdomain.com]
import { execSync } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync, readFileSync, copyFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'

const domain = process.argv[2] || 'maruthimotors.com'
const out = 'hostinger-deploy'
const keyFile = 'hostinger/admin-key.txt' // stays on this computer (git-ignored)

let key = existsSync(keyFile) ? readFileSync(keyFile, 'utf8').trim() : ''
if (!key) { key = randomBytes(18).toString('base64url'); writeFileSync(keyFile, key) }
// the admin panel sends the key by itself, so nobody has to type it
execSync('npx vite build', { stdio: 'inherit', env: { ...process.env, VITE_API_URL: `https://${domain}`, VITE_SPLIT_DOMAINS: 'true', VITE_ADMIN_KEY: key } })
rmSync(out, { recursive: true, force: true })
const main = `${out}/${domain}`, admin = `${out}/admin.${domain}`
cpSync('dist', main, { recursive: true })
cpSync('dist', admin, { recursive: true })

// enquiry API goes only on the main domain; the admin panel talks to it from there
cpSync('hostinger/api', `${main}/api`, { recursive: true })
writeFileSync(`${main}/api/config.php`, `<?php
define('ADMIN_KEY', '${key}');
define('ALLOW_ORIGINS', ['https://${domain}', 'https://www.${domain}', 'https://admin.${domain}']);
`)
copyFileSync('hostinger/htaccess-main.txt', `${main}/.htaccess`)
copyFileSync('hostinger/htaccess-admin.txt', `${admin}/.htaccess`)
console.log(`\nReady: ${main}  and  ${admin}`)
