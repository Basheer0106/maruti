import { useEffect, useState, useCallback } from 'react'
import { API_URL, waLink } from './config.js'
import { downloadCSV } from './ui.jsx'

const STATUSES = ['New', 'Called', 'Closed']
const BUILT_IN_KEY = typeof __ADMIN_KEY__ !== 'undefined' ? __ADMIN_KEY__ : ''

export default function Enquiries({ toast }) {
  const key = BUILT_IN_KEY
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState('All')

  const call = useCallback(async (method, id, body) => {
    const r = await fetch(`${API_URL}/api/enquiries${id ? '/' + id : ''}`, {
      method, headers: { 'content-type': 'application/json', 'x-admin-key': key }, body: body ? JSON.stringify(body) : undefined,
    })
    if (r.status === 401) throw new Error('The server did not accept this panel. ADMIN_KEY on the server and the one used to build the site must be the same; redeploy after changing it.')
    if (!r.ok) throw new Error('Server error (' + r.status + ')')
    return r.json()
  }, [key])

  const load = useCallback(async () => {
    setErr('')
    try { setRows(await call('GET')) } catch (e) {
      setRows(null)
      setErr(e.message === 'Failed to fetch' ? 'Cannot reach the enquiry server. Locally run "npm run server"; on Vercel check the Upstash storage and ADMIN_KEY (see README).' : e.message)
    }
  }, [call])

  useEffect(() => { if (key) load() }, [key, load])

  if (!key) {
    return (
      <div className="page">
        <div className="topbar"><div><h2>Website enquiries</h2><div className="hint">Messages sent from the contact form on your website.</div></div></div>
        <div className="card" style={{ padding: 20 }}>
          Enquiries are not set up yet. Add <b>ADMIN_KEY</b> in your hosting settings (same value for the server and for the build) and deploy again. See the README.
        </div>
      </div>
    )
  }

  const shown = (rows || []).filter((r) => filter === 'All' || r.status === filter)
  const setStatus = async (r, status) => { try { await call('PATCH', r.id, { status }); setRows(rows.map((x) => (x.id === r.id ? { ...x, status } : x))) } catch (e) { toast(e.message) } }
  const remove = async (r) => { if (!window.confirm(`Delete enquiry from ${r.name}?`)) return; try { await call('DELETE', r.id); setRows(rows.filter((x) => x.id !== r.id)); toast('Enquiry deleted') } catch (e) { toast(e.message) } }
  const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="page">
      <div className="topbar">
        <div><h2>Website enquiries</h2><div className="hint">Messages sent from the contact form on your website.</div></div>
        <div className="spacer" />
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>{['All', ...STATUSES].map((s) => <option key={s}>{s}</option>)}</select>
        <button className="btn" onClick={load}>Refresh</button>
        {rows && <button className="btn" onClick={() => downloadCSV('website-enquiries.csv', ['Received', 'Name', 'Phone', 'Vehicle', 'Service', 'Message', 'Status'], shown.map((r) => [r.createdAt, r.name, r.phone, r.vehicle, r.service, r.message, r.status]))}>Download CSV</button>}
      </div>
      {err && <div className="card" style={{ padding: 16, color: '#b3141c' }}>{err}</div>}
      {rows && (
        <div className="card tbl">
          <table>
            <thead><tr><th>Received</th><th>Name</th><th>Phone</th><th>Vehicle</th><th>Service</th><th>Message</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td className="nw">{when(r.createdAt)}</td>
                  <td><b>{r.name}</b></td>
                  <td><a href={'tel:' + r.phone}>{r.phone}</a></td>
                  <td>{r.vehicle}</td>
                  <td>{r.service}</td>
                  <td style={{ maxWidth: 260 }}>{r.message}</td>
                  <td><select value={r.status} onChange={(e) => setStatus(r, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                  <td className="acts">
                    <a className="btn small wa-btn" target="_blank" rel="noreferrer" href={waLink(`Hello ${r.name}, this is Maruthi Motors about your enquiry.`, '91' + r.phone.replace(/\D/g, '').slice(-10))}>WhatsApp</a>
                    <button className="btn small danger" onClick={() => remove(r)}>Delete</button>
                  </td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan="8" className="empty">No enquiries yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
