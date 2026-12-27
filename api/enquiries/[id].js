import { bodyOf, configured, isAdmin, loadAll, saveAll, send } from '../_store.js'

// PATCH = change status, DELETE = remove (admin only).
export default async function handler(req, res) {
  if (!configured()) return send(res, 503, { error: 'Enquiry storage is not set up yet.' })
  if (!isAdmin(req)) return send(res, 401, { error: 'Wrong admin key' })
  const id = String(req.query.id || '')
  try {
    const rows = await loadAll()
    if (req.method === 'PATCH') {
      const r = rows.find((x) => x.id === id)
      if (!r) return send(res, 404, { error: 'not found' })
      const b = bodyOf(req)
      if (['New', 'Called', 'Closed'].includes(b.status)) r.status = b.status
      await saveAll(rows)
      return send(res, 200, r)
    }
    if (req.method === 'DELETE') {
      await saveAll(rows.filter((x) => x.id !== id))
      return send(res, 200, { ok: true })
    }
    return send(res, 405, { error: 'method not allowed' })
  } catch (e) {
    return send(res, 500, { error: 'Server error' })
  }
}
