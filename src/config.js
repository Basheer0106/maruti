// Shop + hosting configuration.
export const SHOP_PHONES = ['9342040362', '9952475123']
export const SHOP_WA = '919342040362' // WhatsApp number (country code + number)
export const waLink = (text = '', number = SHOP_WA) =>
  `https://wa.me/${number}${text ? '?text=' + encodeURIComponent(text) : ''}`

// Hosting:
//  - Your own domain (e.g. maruthimotors.com): the main address shows the landing page only and
//    admin.maruthimotors.com (or billing.…) shows the login + admin panel only. This is automatic.
//  - localhost and free hosting addresses (*.vercel.app, *.netlify.app, *.github.io): ONE address,
//    landing page at "#/" and admin login at "#/login".
//  - Override: VITE_SPLIT_DOMAINS=true forces two addresses, =false forces one.
const host = typeof window !== 'undefined' ? window.location.hostname : ''
export const IS_LOCAL = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host) || /^\d+\.\d+\.\d+\.\d+$/.test(host)
const FREE_HOST = /\.(vercel\.app|netlify\.app|github\.io|pages\.dev)$/.test(host)
export const IS_ADMIN_HOST = /^(admin|billing)\./.test(host)
const forced = import.meta.env.VITE_SPLIT_DOMAINS
const SPLIT = IS_ADMIN_HOST || (forced === 'true') || (forced !== 'false' && !IS_LOCAL && !FREE_HOST)
export const IS_BILLING_HOST = IS_ADMIN_HOST
export const SHOW_LANDING = !IS_ADMIN_HOST
export const SHOW_APP = IS_ADMIN_HOST || !SPLIT
const root = host.replace(/^(www|admin|billing)\./, '')
export const BILLING_URL = import.meta.env.VITE_BILLING_URL || `https://admin.${root}/#/login`
export const SITE_URL = import.meta.env.VITE_SITE_URL || `https://${root}/`
// where the "Staff login" / "Back to website" links go
export const LOGIN_HREF = SPLIT && !IS_ADMIN_HOST ? BILLING_URL : '#/login'
export const HOME_HREF = SPLIT && IS_ADMIN_HOST ? SITE_URL : '#/'

// Enquiry server (see server/index.js). Same origin by default; set VITE_API_URL if hosted elsewhere.
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
