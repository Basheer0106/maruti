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
export const DEFAULT_TERMS = [
  'No credit. Full payment must be made before the vehicle is delivered.',
  'For insurance vehicles an additional 2% service charge is applicable.',
  'No warranty is given on spare parts. Any manufacturer warranty is handled by the manufacturer.',
  'Estimate amounts are approximate. Any extra work will be informed to the customer and charged separately.',
  'Vehicles must be collected within 3 days of intimation; parking charges apply after that.',
  'The workshop is not responsible for valuables or personal belongings left inside the vehicle.',
  'All disputes are subject to Krishnagiri jurisdiction.',
].join('\n')

export const DEFAULT_SETTINGS = {
  v: 2,
  shopName: 'MARUTHI MOTORS',
  tagline: 'MULTI BRAND CAR SERVICE & REPAIR',
  address: '251/2C, NARIMEDU, KAVERIPATTINAM, KRISHNAGIRI, TAMIL NADU - 635112.',
  phone: '9342040362, 9952475123',
  email: 'maruthimotorskrpm@gmail.com',
  gstin: '',
  bank: { accountName: 'MARUTHI MOTORS', bankName: 'City Union Bank', branch: 'Kaveripattinam (732)', accountNo: '510909010430187', accountType: 'Current Account', ifsc: 'CIUB0000732', upiId: 'BHARATPE2B0Z0Y9O6W64932@unitype' },
  terms: DEFAULT_TERMS,
  counters: { es: 10, jc: 40, inv: 1, pi: 1, sl: 1 },
}

export const ACCESSORIES = ['Jack & Handle', 'Tool Kit', 'Spare Wheel', 'Battery', 'Bulb', 'Stereo and Remote', 'Mats', 'Perfume', 'Idle', 'Wheel Cap', 'Alloy Wheel Cap']
export const SERVICE_TYPES = ['PMS', 'BODYSHOP', 'GENERAL SERVICE', 'WATER WASH', 'RUNNING REPAIR (RR)', 'ACCIDENT', 'INSURANCE CLAIM']
export const JOB_TYPES = ['Water wash', 'Running repair (RR)', 'Periodic service (PMS)', 'Denting & painting', 'AC service', 'Brake service', 'Wheel alignment & balancing', 'Engine work', 'Electrical work', 'Insurance claim work']
export const PAY_MODES = ['Cash', 'UPI']
export const EXPENSE_CATEGORIES = ['Shop expense', 'Salary', 'Rent', 'Electricity', 'Water', 'Tools & equipment', 'Consumables (paint, thinner, etc.)', 'Transport', 'Food & tea', 'Other']

export function todayStr() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}
export const STATUSES = ['Open', 'In progress', 'Ready', 'Delivered']

const fy = () => {
  const d = new Date()
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1
  return { y, label: `${y}-${String((y + 1) % 100).padStart(2, '0')}` }
}
const pad = (n, l = 5) => String(n).padStart(l, '0')
export const nextNumbers = (c) => ({
  est: `${new Date().getFullYear()}-ES-${pad(c.es)}`,
  jc: `JC-MM/${fy().label}/${pad(c.jc)}`,
  inv: `INV-MM/${fy().label}/${pad(c.inv, 4)}`,
  pi: `PI-MM/${fy().label}/${pad(c.pi || 1, 4)}`,
  sl: `IS-MM/${fy().label}/${pad(c.sl || 1, 4)}`,
})

const rows = (n, make) => Array.from({ length: n }, make)

export function newJob(settings, base) {
  const nn = nextNumbers(settings.counters)
  const job = {
    id: uid(),
    createdAt: new Date().toISOString(),
    status: 'Open',
    payments: [],
    soldBy: '',
    soldById: '',
    customer: { title: 'Mr', name: '', address: '', pincode: '', state: 'TAMILNADU & 33', phone: '', email: '', gstin: '' },
    vehicle: { no: '', chassis: '', model: '', year: '', km: '', colour: '', service: 'PMS', insurance: '' },
    slip: {
      no: nn.sl, inDate: nowLocal(),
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
      invoiceNo: nn.inv, preNo: nn.pi, invoiceDate: nowLocal(), taxPct: 18,
      parts: rows(12, () => ({ desc: '', hsn: '', qty: '', rate: '', itemId: '' })),
      labour: rows(6, () => ({ desc: '', hsn: '', amount: '' })),
      gstInclusive: false, discountParts: '', discountLabour: '', remarks: '', insurance: '', ins: '', insEmail: '', pan: '', isInsurance: false,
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
    vehicle: { ...f.vehicle, ...j.vehicle, ...(j.vehicle && j.vehicle.service === 'REPAIR' ? { service: 'RUNNING REPAIR (RR)' } : {}) },
    slip: { ...f.slip, ...j.slip },
    estimate: { ...f.estimate, ...j.estimate },
    jobcard: { ...f.jobcard, ...j.jobcard, process: { ...f.jobcard.process, ...(j.jobcard || {}).process } },
    bill: { ...f.bill, ...j.bill },
    payments: j.payments || [],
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

export const isInterState = (state) => {
  const t = (state || '').trim()
  return !!t && !/33|tamil/i.test(t)
}

// GST: 18% = CGST 9% + SGST 9% inside Tamil Nadu, IGST 18% for other states.
export function calcBill(b, customerState) {
  const pct = num(b.taxPct)
  const inter = isInterState(customerState)
  // "Prices include GST": the typed rates/amounts already contain the GST, so take it out first.
  const k = b.gstInclusive && pct ? 1 / (1 + pct / 100) : 1
  const partRows = b.parts.map((r) => {
    const taxable = num(r.qty) * num(r.rate) * k
    return { ...r, taxable, tax: (taxable * pct) / 100 }
  })
  const partsSub = partRows.reduce((s, r) => s + r.taxable, 0)
  const labourSub = b.labour.reduce((s, r) => s + num(r.amount), 0) * k
  const partsNet = Math.max(0, partsSub - num(b.discountParts) * k)
  const labourNet = Math.max(0, labourSub - num(b.discountLabour) * k)
  const partsTax = (partsNet * pct) / 100
  const labourTax = (labourNet * pct) / 100
  const taxable = partsNet + labourNet
  const gst = partsTax + labourTax
  const cgst = inter ? 0 : gst / 2
  const sgst = inter ? 0 : gst / 2
  const igst = inter ? gst : 0
  const insCharge = b.isInsurance ? taxable * 0.02 : 0
  const partsTotal = partsNet + partsTax
  const labourTotal = labourNet + labourTax
  const grand = partsTotal + labourTotal + insCharge
  const net = grand > 0 ? Math.ceil(grand - 1e-9) : 0
  return { partRows, partsSub, labourSub, partsNet, labourNet, partsTax, labourTax, taxable, gst, cgst, sgst, igst, inter, pct, insCharge, partsTotal, labourTotal, grand, net, roundOff: net - grand }
}

// ---------- payments ----------
export const paidOf = (job) => (job.payments || []).reduce((t, p) => t + num(p.amount), 0)
// Amount the customer has to pay: the invoice amount, or the estimate amount if the invoice is still empty.
export const billNet = (job) => calcBill(job.bill, job.customer?.state).net || calcEstimate(job.estimate).net
export const dueOf = (job) => Math.max(0, billNet(job) - paidOf(job))
export function payStatus(job) {
  const net = billNet(job)
  if (!net) return 'No bill'
  const p = paidOf(job)
  if (p <= 0) return 'Unpaid'
  if (p >= net - 0.5) return 'Paid'
  return 'Partial'
}

// ---------- purchases (GST) ----------
// A purchase bill normally already contains GST. By default the rate is treated as GST-inclusive (18%).
export function purchaseCalc(p) {
  const gross = num(p.qty) * num(p.rate)
  const g = p.gst === undefined || p.gst === '' ? 18 : num(p.gst)
  const inc = p.inc !== false
  if (inc) { const net = gross / (1 + g / 100); return { net, gst: gross - net, total: gross, g } }
  const gst = (gross * g) / 100
  return { net: gross, gst, total: gross + gst, g }
}
// Average buying cost per unit WITHOUT GST (used to work out real profit).
export function avgCostNet(item, purchases) {
  const ps = purchases.filter((p) => p.itemId === item.id && num(p.qty) > 0)
  const qty = ps.reduce((t, p) => t + num(p.qty), 0)
  if (qty > 0) return ps.reduce((t, p) => t + purchaseCalc(p).net, 0) / qty
  return num(item.buyPrice) / 1.18
}
export const itemCodeOf = (n) => 'ITM-' + String(n).padStart(3, '0')

// ---------- inventory ----------
// Stock = opening + purchases - quantity sold on bills (parts rows linked to the item).
export function stockMap(inv, jobs) {
  const m = {}
  inv.items.forEach((i) => { m[i.id] = { in: num(i.opening), out: 0, stock: 0 } })
  inv.purchases.forEach((p) => { if (m[p.itemId]) m[p.itemId].in += num(p.qty) })
  jobs.forEach((j) => (j.bill?.parts || []).forEach((r) => { if (r.itemId && m[r.itemId]) m[r.itemId].out += num(r.qty) }))
  Object.values(m).forEach((v) => { v.stock = v.in - v.out })
  return m
}
