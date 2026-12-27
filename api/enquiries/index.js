import { bodyOf, clean, configured, isAdmin, loadAll, newId, saveAll, send, tooMany } from '../_store.js'

// POST = website contact form (public). GET = admin panel (needs the admin key).
export default async function handler(req, res) {
  if (!configured()) return send(res, 503, { error: 'Enquiry storage is not set up yet.' })
  try {
    if (req.method === 'POST') {
      const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'x').split(',')[0].trim()
      if (await tooMany(ip)) return send(res, 429, { error: 'Too many enquiries, please call us.' })
      const b = bodyOf(req)
      const name = clean(b.name, 80)
      const phone = clean(b.phone, 20)
      if (!name || phone.replace(/\D/g, '').length < 10) return send(res, 400, { error: 'Name and a 10-digit mobile number are required.' })
      const row = { id: newId(), createdAt: new Date().toISOString(), name, phone, vehicle: clean(b.vehicle, 80), service: clean(b.service, 60), message: clean(b.message, 1000), status: 'New' }
      const rows = await loadAll()
      rows.unshift(row)
      await saveAll(rows)
      return send(res, 201, { ok: true })
    }
    if (!isAdmin(req)) return send(res, 401, { error: 'Wrong admin key' })
    if (req.method === 'GET') return send(res, 200, await loadAll())
    return send(res, 405, { error: 'method not allowed' })
  } catch (e) {
    return send(res, 500, { error: 'Server error' })
  }
}
