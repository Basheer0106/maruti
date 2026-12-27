// React hooks that keep data in the server database but behave like normal state:
//   const [jobs, setJobs] = useCollection('jobs')       // same setState style (value or function)
// Changes are sent to the server in the background (only the records that changed), and the
// data is refreshed every few seconds so several people see each other's changes.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from './api.js'

let notifyError = () => {}
export const setErrorHandler = (fn) => { notifyError = fn }

const POLL_MS = 15000
const DEBOUNCE_MS = 350

export function useCollection(name) {
  const [value, setValue] = useState([])
  const [loaded, setLoaded] = useState(false)
  const cur = useRef([])
  const up = useRef(new Map())
  const del = useRef(new Set())
  const timer = useRef(null)
  const inflight = useRef(false)

  const hasPending = () => up.current.size > 0 || del.current.size > 0 || inflight.current

  const flush = useCallback(async (opts) => {
    if (inflight.current || (!up.current.size && !del.current.size)) return
    const ups = [...up.current.values()], dels = [...del.current]
    up.current = new Map(); del.current = new Set()
    inflight.current = true
    try {
      await api.sync(name, ups, dels, opts)
    } catch (e) {
      // put the changes back so they are tried again
      ups.forEach((d) => { if (!up.current.has(d.id) && !del.current.has(d.id)) up.current.set(d.id, d) })
      dels.forEach((id) => { if (!up.current.has(id)) del.current.add(id) })
      notifyError(e, name)
      if (e.status === 403 || e.status === 400 || e.status === 413) { up.current = new Map(); del.current = new Set(); load() } // refused: drop and reload the server copy
    } finally { inflight.current = false }
    if (up.current.size || del.current.size) schedule()
  }, [name]) // eslint-disable-line

  const schedule = () => { clearTimeout(timer.current); timer.current = setTimeout(() => flush(), DEBOUNCE_MS) }

  const apply = (rows) => { cur.current = rows; setValue(rows) }
  const load = useCallback(async (initial) => {
    try {
      const rows = await api.list(name)
      if (initial || !hasPending()) {
        // only replace when something really differs (so typing is never interrupted)
        const a = new Map(cur.current.map((d) => [d.id, JSON.stringify(d)]))
        const same = rows.length === a.size && rows.every((d) => a.get(d.id) === JSON.stringify(d))
        if (!same) apply(rows)
      }
    } catch (e) {
      if (e.status === 403) apply([]) // this user has no access to this data
      else if (initial) notifyError(e, name)
    }
    if (initial) setLoaded(true)
  }, [name]) // eslint-disable-line

  useEffect(() => {
    load(true)
    const t = setInterval(() => load(false), POLL_MS)
    const vis = () => { if (document.visibilityState === 'visible') load(false) }
    const bye = () => { if (hasPending()) flush({ keepalive: true }) }
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('pagehide', bye)
    return () => { clearInterval(t); clearTimeout(timer.current); document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', bye); bye() }
  }, [name]) // eslint-disable-line

  const set = useCallback((next) => {
    const prev = cur.current
    const n = typeof next === 'function' ? next(prev) : next
    if (n === prev) return
    const before = new Map(prev.map((d) => [d.id, d]))
    const now = new Set()
    n.forEach((d) => {
      now.add(d.id)
      if (before.get(d.id) !== d) { up.current.set(d.id, d); del.current.delete(d.id) }
    })
    prev.forEach((d) => { if (!now.has(d.id)) { del.current.add(d.id); up.current.delete(d.id) } })
    apply(n)
    schedule()
  }, []) // eslint-disable-line

  return [value, set, loaded, () => cur.current]
}

// stock items + purchases together, shaped like the old { items, purchases } object
export function useInventory() {
  const [items, setItems, l1, getItems] = useCollection('items')
  const [purchases, setPurchases, l2, getPurchases] = useCollection('purchases')
  const inv = useMemo(() => ({ items, purchases }), [items, purchases])
  const setInv = useCallback((next) => {
    const n = typeof next === 'function' ? next({ items: getItems(), purchases: getPurchases() }) : next
    setItems(n.items); setPurchases(n.purchases)
  }, []) // eslint-disable-line
  return [inv, setInv, l1 && l2]
}

// shop details, terms and running numbers
export function useSettings(defaults) {
  const [value, setValue] = useState(defaults)
  const [loaded, setLoaded] = useState(false)
  const cur = useRef(defaults)
  const dirty = useRef(false)
  const timer = useRef(null)

  const save = useCallback(async (opts) => {
    if (!dirty.current) return
    dirty.current = false
    try { await api.putSettings(cur.current, opts) } catch (e) { dirty.current = true; notifyError(e, 'settings') }
  }, [])
  const load = useCallback(async (initial) => {
    try {
      const s = await api.getSettings()
      if (s && (initial || !dirty.current) && JSON.stringify(s) !== JSON.stringify(cur.current)) { cur.current = { ...defaults, ...s }; setValue(cur.current) }
      if (!s && initial) { dirty.current = true; save() } // first start: store the default shop details
    } catch (e) { if (initial) notifyError(e, 'settings') }
    if (initial) setLoaded(true)
  }, []) // eslint-disable-line
  useEffect(() => {
    load(true)
    const t = setInterval(() => load(false), POLL_MS)
    const bye = () => save({ keepalive: true })
    window.addEventListener('pagehide', bye)
    return () => { clearInterval(t); clearTimeout(timer.current); window.removeEventListener('pagehide', bye); bye() }
  }, []) // eslint-disable-line
  const set = useCallback((next) => {
    const n = typeof next === 'function' ? next(cur.current) : next
    cur.current = n; setValue(n); dirty.current = true
    clearTimeout(timer.current); timer.current = setTimeout(() => save(), DEBOUNCE_MS)
  }, [save])
  return [value, set, loaded]
}

// the list of users (names for everybody, full details for super admins)
export function useUsers() {
  const [users, setUsers] = useState([])
  const refresh = useCallback(() => api.users().then(setUsers).catch(() => {}), [])
  useEffect(() => { refresh(); const t = setInterval(refresh, 60000); return () => clearInterval(t) }, [refresh])
  return [users, refresh]
}
