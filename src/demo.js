// Small demo data set: just enough to try every screen and filter (1–2 records per case).
import { DEFAULT_SETTINGS, calcBill, newJob, nextNumbers } from './utils.js'

const daysAgo = (n, h = 10, m = 30) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(h, m, 0, 0)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}
const dayStr = (n) => daysAgo(n).slice(0, 10)
const fill = (arr, list, make) => {
  const out = list.map(make)
  while (out.length < arr.length) out.push(arr[out.length])
  return out
}
const slug = (n) => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// Phones of every demo customer ever created (old big demo + this one), used to clean old demo data.
export const OLD_DEMO_PHONES = ['9944019194', '9876501234', '9790482501', '9842211007', '9500123456', '9361478520', '9884412233', '9677001122', '9791234500', '9500876543']

const TYRE = 'TYRE 175/65 R14'
const OIL = '5W30 ENGINE OIL (PER LTR)'
const FILTER = 'OIL FILTER BS6'
const PAD = 'BRAKE PAD FRONT SET'
const WIPER = 'WIPER BLADE SET'

// name, hsn, buying price (with GST), selling price (without GST), low-stock alert
const ITEMS = [
  [TYRE, '40111010', 3540, 4500, 1],
  [OIL, '27101980', 300, 500, 4],
  [FILTER, '87089900', 190, 260, 2],
  [PAD, '87083000', 1100, 1450, 1],
  [WIPER, '85122000', 320, 480, 2],
]
// item, qty, days ago, supplier, bill no  (buying rates include 18% GST)
const BUYS = [
  [TYRE, 5, 20, 'VELAN TYRES, SALEM', 'VT-1021'],
  [OIL, 10, 40, 'SRI AUTO PARTS, KRISHNAGIRI', 'SA-3340'],
  [OIL, 2, 5, 'SRI AUTO PARTS, KRISHNAGIRI', 'SA-3398'],
  [FILTER, 5, 40, 'SRI AUTO PARTS, KRISHNAGIRI', 'SA-3340'],
  [PAD, 1, 12, 'LAKSHMI SPARES, HOSUR', 'LS-778'],
  [WIPER, 3, 12, 'LAKSHMI SPARES, HOSUR', 'LS-778'],
]

// Jobs: 1 delivered+paid (Tamil Nadu: CGST+SGST), 1 other-state (IGST) with part payments,
// 1 insurance vehicle (+2%) that drives the tyre stock below zero, 1 open job with no payment.
const PEOPLE = [
  {
    c: ['Ms', 'NISHA K', '23, TEMPLE STREET, KAVERIPATTINAM, KRISHNAGIRI', '635112', '9884412233', 'nisha.k@example.com', 'TAMILNADU & 33'],
    v: ['TN24BM2468', 'MA3FJEB1S00B22446', 'MARUTI BALENO', '2020', '47800', 'BLUE', 'PMS'],
    voice: ['PERIODIC SERVICE', 'OIL CHANGE'],
    est: [[OIL, 4, 500, '', '', ''], [FILTER, 1, 260, '', '', '']],
    parts: [[OIL, '27101980', 4, 500], [FILTER, '87089900', 1, 260]],
    labour: [['PMS SERVICE', '998713', 1450]],
    status: 'Delivered', ago: 36, tech: 'MURUGAN', tax: 18, by: ['Murugan', 'staff-staff1a'], pay: [['UPI', 2500, 'UPI 41002'], ['Cash', null, '']],
  },
  {
    c: ['Mr', 'VIJAY M', '9/4, NEHRU STREET, HOSUR, KRISHNAGIRI', '635109', '9677001122', 'vijay.m@example.com', 'KARNATAKA & 29'],
    v: ['KA01MB5812', 'MA3EWDE1S00C33557', 'MARUTI ERTIGA', '2021', '63500', 'SILVER', 'WATER WASH'],
    voice: ['Water wash', 'ALL 4 TYRES WORN OUT'],
    est: [[TYRE, 4, 4500, '', '', ''], ['WATER WASH', 1, 0, 500, '', '']],
    parts: [[TYRE, '40111010', 4, 4500]],
    labour: [['WATER WASH', '998713', 500]],
    status: 'In progress', ago: 3, tech: 'RAJA', tax: 18, by: ['Raja', 'staff-staff1b'], pay: [['Cash', 4000, 'Advance'], ['UPI', 3000, 'UPI 77231']],
  },
  {
    c: ['Mr', 'ARAVIND S', '88, SALAI ROAD, KRISHNAGIRI', '635001', '9791234500', 'aravind.s@example.com', 'TAMILNADU & 33'],
    v: ['TN24DE7090', 'MALA851CLKM990011', 'HONDA AMAZE', '2017', '121000', 'WHITE', 'INSURANCE CLAIM'],
    voice: ['Running repair (RR)', 'FRONT 2 TYRES DAMAGED IN ACCIDENT'],
    est: [[TYRE, 2, 4500, '', '', ''], ['WHEEL ALIGNMENT', 1, 0, 800, '', '']],
    parts: [[TYRE, '40111010', 2, 4500]],
    labour: [['WHEEL ALIGNMENT & BALANCING', '998719', 800]],
    status: 'Ready', ago: 1, tech: 'MURUGAN', tax: 18, ins: true, by: ['Senthil', 'staff-staff2a'], pay: [['UPI', 5000, 'UPI 99120']],
  },
  {
    c: ['Ms', 'KRITHI R', '5, RAJAJI NAGAR, HOSUR', '635109', '9500876543', 'krithi.r@example.com', 'TAMILNADU & 33'],
    v: ['TN70FG1357', 'MA3NYA62SKJ556677', 'HYUNDAI CRETA', '2022', '22400', 'RED', 'GENERAL SERVICE'],
    voice: ['FREE SERVICE', 'BRAKE NOISE'],
    est: [[PAD, 1, 1450, 350, '', '']],
    parts: [[PAD, '87083000', 1, 1450]],
    labour: [['GENERAL SERVICE', '998713', 1200], ['BRAKE PAD REPLACEMENT', '998713', 350]],
    status: 'Open', ago: 0, tech: '', tax: 18, by: ['Arun', 'staff-staff2b'], pay: [],
  },
]

export function buildDemo(settingsIn = DEFAULT_SETTINGS) {
  const settings = { ...DEFAULT_SETTINGS, ...settingsIn, counters: { ...DEFAULT_SETTINGS.counters, ...settingsIn.counters } }
  const counters = { ...settings.counters }
  const itemId = (name) => slug(name)

  const jobs = PEOPLE.map((p, i) => {
    const j = newJob({ ...settings, counters })
    const nn = nextNumbers(counters)
    counters.es++; counters.jc++; counters.inv++; counters.pi = (counters.pi || 1) + 1; counters.sl = (counters.sl || 1) + 1
    j.customer = { title: p.c[0], name: p.c[1], address: p.c[2], pincode: p.c[3], state: p.c[6], phone: p.c[4], email: p.c[5], gstin: '' }
    j.vehicle = { no: p.v[0], chassis: p.v[1], model: p.v[2], year: p.v[3], km: p.v[4], colour: p.v[5], service: p.v[6], insurance: '' }
    j.status = p.status
    j.soldBy = p.by[0]; j.soldById = p.by[1]
    j.createdAt = new Date(Date.now() - p.ago * 86400000).toISOString()
    j.slip.inDate = daysAgo(p.ago)
    j.slip.accessories = { 'Tool Kit': true, 'Spare Wheel': true, 'Jack & Handle': true, 'Mats': i % 2 === 0 }
    j.slip.voice = fill(j.slip.voice, p.voice, (t) => t)
    j.slip.parts = fill(j.slip.parts, p.parts, (r) => ({ desc: r[0], amount: String(r[2] * r[3]) }))
    j.slip.labour = fill(j.slip.labour, p.labour, (r) => ({ desc: r[0], amount: String(r[2]) }))
    j.estimate.no = nn.est
    j.estimate.date = dayStr(p.ago)
    j.estimate.taxPct = 0
    j.estimate.items = fill(j.estimate.items, p.est, (r) => ({ name: r[0], qty: String(r[1]), price: String(r[2] ?? ''), rr: String(r[3] ?? ''), tink: String(r[4] ?? ''), paint: String(r[5] ?? '') }))
    j.estimate.note = 'Estimate valid for 7 days. Extra work will be informed before starting.'
    j.jobcard.no = nn.jc
    j.jobcard.date = daysAgo(p.ago, 11, 0)
    j.jobcard.technician = p.tech
    j.jobcard.promiseDate = dayStr(p.ago - 2)
    if (p.status !== 'Open') j.jobcard.process = { service: 'Done', roadTest: p.status === 'In progress' ? '' : 'Done', washing: p.status === 'In progress' ? '' : 'Done', finalInspection: p.status === 'Delivered' ? 'Done' : '' }
    j.bill.invoiceNo = nn.inv
    j.bill.preNo = nn.pi
    j.slip.no = nn.sl
    j.bill.invoiceDate = daysAgo(Math.max(p.ago - 1, 0), 17, 15)
    j.bill.taxPct = p.tax
    j.bill.isInsurance = !!p.ins
    j.bill.parts = fill(j.bill.parts, p.parts, (r) => ({ desc: r[0], hsn: r[1], qty: String(r[2]), rate: String(r[3]), itemId: itemId(r[0]) }))
    j.bill.labour = fill(j.bill.labour, p.labour, (r) => ({ desc: r[0], hsn: r[1], amount: String(r[2]) }))
    j.bill.remarks = p.status === 'Delivered' ? 'Thank you. Next service due after 10,000 km / 6 months.' : ''
    // payments (a "null" amount means: the remaining balance)
    const net = calcBill(j.bill, j.customer.state).net
    let paid = 0
    j.payments = p.pay.map(([mode, amt, ref], k) => {
      const a = amt === null ? net - paid : amt
      paid += a
      return { id: `dpay-${i}-${k}`, date: dayStr(Math.max(p.ago - k, 0)), mode, amount: String(a), ref }
    })
    return j
  })

  const items = ITEMS.map(([name, hsn, buy, sell, min], n) => ({ id: itemId(name), code: 'ITM-' + String(n + 1).padStart(3, '0'), name, partNo: '', hsn, unit: name.includes('LTR') ? 'Ltr' : 'Nos', buyPrice: String(buy), sellPrice: String(sell), minStock: String(min), opening: '0' }))
  const purchases = BUYS.map(([name, qty, ago, supplier, billNo], n) => {
    const it = ITEMS.find((x) => x[0] === name)
    return { id: 'dp-' + n, date: dayStr(ago), supplier, billNo, itemId: itemId(name), qty: String(qty), rate: String(it[2]), gst: '18', inc: true }
  })

  let seq = 0
  const E = (n, category, note, amount, mode = 'Cash') => ({ id: 'de-' + ++seq, date: dayStr(n), category, note, amount: String(amount), mode, by: 'Super Admin 1' })
  const expenses = [
    E(37, 'Rent', 'Workshop rent (last month)', 3000, 'UPI'),
    E(6, 'Rent', 'Workshop rent', 3000, 'UPI'),
    E(2, 'Salary', 'Salary – Murugan (technician)', 5000, 'UPI'),
    E(9, 'Electricity', 'EB bill', 850, 'UPI'),
    E(1, 'Food & tea', 'Tea and snacks for staff', 450),
    E(0, 'Other', 'Auto fare for parts pickup', 300),
  ]
  return { jobs, counters, items, purchases, expenses }
}
