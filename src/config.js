// Shop + hosting configuration.
export const SHOP_PHONES = ['9342040362', '9952475123']
export const SHOP_WA = '919342040362' // WhatsApp number (country code + number)
export const waLink = (text = '', number = SHOP_WA) =>
  `https://wa.me/${number}${text ? '?text=' + encodeURIComponent(text) : ''}`

// Two ways to host:
//  1) ONE address (default; localhost, *.vercel.app, any single domain): landing page at "#/", admin login at "#/login".
//  2) TWO addresses: build with VITE_SPLIT_DOMAINS=true. Then
//       maruthimotors.com          -> landing page only
//       billing.maruthimotors.com  -> login + billing app only
const host = typeof window !== 'undefined' ? window.location.hostname : ''
export const IS_LOCAL = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host) || /^\d+\.\d+\.\d+\.\d+$/.test(host)
export const IS_BILLING_HOST = host.startsWith('billing.')
const SPLIT = IS_BILLING_HOST || import.meta.env.VITE_SPLIT_DOMAINS === 'true'
export const SHOW_LANDING = !IS_BILLING_HOST
export const SHOW_APP = IS_BILLING_HOST || !SPLIT
const root = host.replace(/^(www|billing)\./, '')
export const BILLING_URL = import.meta.env.VITE_BILLING_URL || `https://billing.${root}/#/login`
export const SITE_URL = import.meta.env.VITE_SITE_URL || `https://${root}/`
// where the "Staff login" / "Back to website" links go
export const LOGIN_HREF = SPLIT && !IS_BILLING_HOST ? BILLING_URL : '#/login'
export const HOME_HREF = SPLIT && IS_BILLING_HOST ? SITE_URL : '#/'

// Enquiry server (see server/index.js). Same origin by default; set VITE_API_URL if hosted elsewhere.
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
