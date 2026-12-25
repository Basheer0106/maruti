import { useEffect, useState } from 'react'

export const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

export const money = (n, blankZero = false) => {
  if (blankZero && !n) return ''
  return Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export function nowLocal() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

export function fmtDateTime(v) {
  if (!v) return ''
  const d = new Date(v)
  if (isNaN(d)) return v
  const p = (n) => String(n).padStart(2, '0')
  const h = d.getHours() % 12 || 12
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()} ${p(h)}:${p(d.getMinutes())} ${d.getHours() >= 12 ? 'PM' : 'AM'}`
}

export function fmtDate(v) {
  if (!v) return ''
  const d = new Date(v)
  if (isNaN(d)) return v
  const p = (n) => String(n).padStart(2, '0')
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`
}

const U = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const T = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
const two = (n) => (n < 20 ? U[n] : T[Math.floor(n / 10)] + (n % 10 ? ' ' + U[n % 10] : ''))

function words(n) {
  let s = ''
  const cr = Math.floor(n / 1e7); n %= 1e7
  const lk = Math.floor(n / 1e5); n %= 1e5
  const th = Math.floor(n / 1e3); n %= 1e3
  const hu = Math.floor(n / 100); n %= 100
  if (cr) s += two(cr) + ' Crore '
  if (lk) s += two(lk) + ' Lakh '
  if (th) s += two(th) + ' Thousand '
  if (hu) s += U[hu] + ' Hundred '
  if (n) s += (s ? 'and ' : '') + two(n)
  return s.trim()
}

export function amountInWords(amount) {
  const a = Math.abs(Number(amount) || 0)
  const r = Math.floor(a)
  const p = Math.round((a - r) * 100)
  if (!r && !p) return ''
  let s = 'Rupees ' + (r ? words(r) : 'Zero')
  if (p) s += ' and ' + two(p) + ' Paisa'
  return s + ' Only'
}

export function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key)
      const v = raw ? JSON.parse(raw) : initial
      if (v === null || typeof v !== typeof initial || Array.isArray(v) !== Array.isArray(initial)) return initial
      return v
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch (e) {
      console.error('Could not save', key, e)
      alert('Browser storage is full – data could not be saved. Download a backup from Settings and clear site data for this address.')
    }
  }, [key, value])
  return [value, setValue]
}

// ---------- defaults ----------
export const DEFAULT_SETTINGS = {
  shopName: 'MARUTHI MOTORS',
  tagline: 'MULTI BRAND CAR SERVICE AND BODYSHOP',
  address: 'NATHIMADU FLYOVER NEAR, KAVERIPATTINAM, KRISHNAGIRI-635112.',
  phone: '9626440362, 7397175417',
  email: '',
  gstin: '',
  counters: { es: 10, jc: 40, inv: 1 },
}

export const ACCESSORIES = ['Jack & Handle', 'Tool Kit', 'Spare Wheel', 'Battery', 'Bulb', 'Stereo and Remote', 'Mats', 'Perfume', 'Idle', 'Wheel Cap', 'Alloy Wheel Cap']
export const SERVICE_TYPES = ['PMS', 'BODYSHOP', 'GENERAL SERVICE', 'REPAIR', 'ACCIDENT', 'INSURANCE CLAIM']
export const STATUSES = ['Open', 'In progress', 'Ready', 'Delivered']

const fy = () => {
  const d = new Date()
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1
  return { y, label: `${y}-${String((y + 1) % 100).padStart(2, '0')}` }
}
const pad = (n, l = 5) => String(n).padStart(l, '0')
export const nextNumbers = (c) => ({
  est: `${new Date().getFullYear()}-ES-${pad(c.es)}`,
  jc: `MM${fy().label}-${pad(c.jc)}`,
  inv: `MM/${fy().label}/${pad(c.inv, 4)}`,
})

const rows = (n, make) => Array.from({ length: n }, make)

export function newJob(settings, base) {
  const nn = nextNumbers(settings.counters)
  const job = {
    id: uid(),
    createdAt: new Date().toISOString(),
    status: 'Open',
    customer: { title: 'Mr', name: '', address: '', pincode: '', state: 'TAMILNADU & 33', phone: '', email: '', gstin: '' },
    vehicle: { no: '', chassis: '', model: '', year: '', km: '', colour: '', service: 'PMS', insurance: '' },
    slip: {
      inDate: nowLocal(),
      accessories: {},
      voice: rows(9, () => ''),
      parts: rows(9, () => ({ desc: '', amount: '' })),
      labour: rows(9, () => ({ desc: '', amount: '' })),
    },
    estimate: {
      no: nn.est, date: nowLocal().slice(0, 10), taxPct: 0, note: '',
      items: rows(10, () => ({ name: '', qty: '', price: '', rr: '', tink: '', paint: '' })),
    },
    jobcard: {
      no: nn.jc, date: nowLocal(), technician: '', remark: '', promiseDate: '',
      process: { service: '', roadTest: '', washing: '', finalInspection: '' },
    },
    bill: {
      invoiceNo: nn.inv, invoiceDate: nowLocal(), taxPct: 0,
      parts: rows(12, () => ({ desc: '', hsn: '', qty: '', rate: '' })),
      labour: rows(6, () => ({ desc: '', hsn: '', amount: '' })),
      discountParts: '', discountLabour: '', remarks: '', insurance: '', ins: '', insEmail: '', pan: '',
    },
  }
  if (base) {
    job.customer = { ...base.customer }
    job.vehicle = { ...base.vehicle }
  }
  return job
}

// Make sure old saved records always have all fields.
export function normalizeJob(j, settings) {
  const f = newJob(settings)
  return {
    ...f, ...j,
    customer: { ...f.customer, ...j.customer },
    vehicle: { ...f.vehicle, ...j.vehicle },
    slip: { ...f.slip, ...j.slip },
    estimate: { ...f.estimate, ...j.estimate },
    jobcard: { ...f.jobcard, ...j.jobcard, process: { ...f.jobcard.process, ...(j.jobcard || {}).process } },
    bill: { ...f.bill, ...j.bill },
  }
}

// ---------- calculations ----------
export function calcEstimate(e) {
  const items = e.items.map((r) => ({ ...r, total: num(r.qty || 1) * num(r.price) }))
  const parts = items.reduce((s, r) => s + (r.name || r.price ? r.total : 0), 0)
  const rr = items.reduce((s, r) => s + num(r.rr), 0)
  const tink = items.reduce((s, r) => s + num(r.tink), 0)
  const paint = items.reduce((s, r) => s + num(r.paint), 0)
  const subLabour = rr + tink + paint
  const tax = (subLabour * num(e.taxPct)) / 100
  const labour = subLabour + tax
  return { parts, rr, tink, paint, subLabour, tax, labour, net: labour + parts }
}

export function calcBill(b) {
  const pct = num(b.taxPct)
  const partRows = b.parts.map((r) => {
    const taxable = num(r.qty) * num(r.rate)
    return { ...r, taxable, tax: (taxable * pct) / 100 }
  })
  const partsSub = partRows.reduce((s, r) => s + r.taxable, 0)
  const labourSub = b.labour.reduce((s, r) => s + num(r.amount), 0)
  const partsNet = Math.max(0, partsSub - num(b.discountParts))
  const labourNet = Math.max(0, labourSub - num(b.discountLabour))
  const half = pct / 2
  const partsCgst = (partsNet * half) / 100
  const labourCgst = (labourNet * half) / 100
  const partsTotal = partsNet + 2 * partsCgst
  const labourTotal = labourNet + 2 * labourCgst
  const net = Math.ceil(partsTotal + labourTotal - 1e-9)
  return { partRows, partsSub, labourSub, partsNet, labourNet, half, partsCgst, labourCgst, partsTotal, labourTotal, net, taxPaid: 2 * partsCgst }
}
