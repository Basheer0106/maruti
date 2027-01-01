// Reads and writes the normalized tables (see schema.js) and turns them into / from the document shapes the website uses.
import { db } from './db.js'
import { LOOKUPS } from './schema.js'

// ---------- small value helpers ----------
const T = (v) => (v === null || v === undefined ? '' : String(v)) // text, empty when missing
const N = (v) => { if (v === '' || v === null || v === undefined) return null; const n = Number(v); return Number.isFinite(n) ? n : null }
const S = (v) => (v === null || v === undefined ? '' : String(v)) // number -> string for the form fields
const B = (v) => (v ? 1 : 0)
const lookup = (table, value) => { const v = T(value).trim(); if (v) db.prepare(`INSERT OR IGNORE INTO ${table} (name) VALUES (?)`).run(v); return v || null }
// maximum text lengths (the website enforces the same while typing; this keeps anything pasted or sent directly within them)
const cap = (o, spec) => {
  if (o === null || o === undefined) return o
  if (Array.isArray(spec)) return Array.isArray(o) ? o.map((x) => cap(x, spec[0])) : o
  if (typeof spec === 'number') return typeof o === 'string' ? o.slice(0, spec) : o
  if (typeof spec === 'object' && typeof o === 'object') { const r = { ...o }; for (const k of Object.keys(spec)) if (k in r) r[k] = cap(r[k], spec[k]); return r }
  return o
}
const CAP_JOB = {
  customer: { title: 10, name: 60, address: 200, pincode: 6, state: 40, phone: 20, email: 80, gstin: 15 },
  vehicle: { no: 15, chassis: 20, model: 40, year: 4, colour: 20, service: 40, insurance: 60 },
  slip: { no: 30, voice: [100], parts: [{ desc: 100 }], labour: [{ desc: 100 }] },
  estimate: { no: 30, note: 300, items: [{ name: 100 }] },
  jobcard: { no: 30, technician: 60, remark: 300, process: { service: 30, roadTest: 30, washing: 30, finalInspection: 30 } },
  bill: { invoiceNo: 30, preNo: 30, remarks: 300, insurance: 60, ins: 40, insEmail: 80, pan: 10, parts: [{ desc: 100, hsn: 8 }], labour: [{ desc: 100, hsn: 8 }] },
  payments: [{ ref: 60 }],
}
const CAP_ITEM = { code: 20, name: 100, partNo: 40, hsn: 8, unit: 10 }
const CAP_PURCHASE = { supplier: 80, billNo: 30 }
const CAP_EXPENSE = { category: 40, note: 200 }
const CAP_SHOP = { shopName: 60, tagline: 100, address: 200, phone: 40, email: 80, gstin: 15, terms: 2000, bank: { accountName: 60, bankName: 60, branch: 60, accountNo: 20, accountType: 30, ifsc: 11, upiId: 60 } }
const pad = (arr, n, make) => { const a = [...arr]; while (a.length < n) a.push(make()); return a }
const rows = (sql, ...args) => db.prepare(sql).all(...args)
const one = (sql, ...args) => db.prepare(sql).get(...args)

// =====================================================================================
// shop settings
// =====================================================================================
const COUNTER_KEYS = ['es', 'jc', 'inv', 'pi', 'sl']
export function getCounters() {
  const c = { es: 1, jc: 1, inv: 1, pi: 1, sl: 1 }
  rows('SELECT name, value FROM counters').forEach((r) => { c[r.name] = r.value })
  return c
}
export function setCounters(c) {
  const up = db.prepare('INSERT INTO counters (name, value) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value')
  for (const k of COUNTER_KEYS) if (c[k] !== undefined) up.run(k, Math.max(1, Math.floor(Number(c[k]) || 1)))
}
export const raiseCounters = (c) => { // only ever increases the running numbers
  const cur = getCounters()
  setCounters(Object.fromEntries(COUNTER_KEYS.filter((k) => Number(c?.[k]) > cur[k]).map((k) => [k, c[k]])))
}
export function takeCounters() { // gives out the current numbers and moves on
  const cur = getCounters()
  setCounters(Object.fromEntries(COUNTER_KEYS.map((k) => [k, cur[k] + 1])))
  return cur
}
// jobs made before the slip and pre-invoice had numbers of their own get one now, oldest first
export function backfillDocNumbers() {
  const cur = getCounters()
  const label = (iso) => { const d = new Date(iso); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-${String((y + 1) % 100).padStart(2, '0')}` }
  const make = (prefix, key, table, col, none) => {
    const list = rows(`SELECT j.id, j.created_at FROM jobs j JOIN ${table} t ON t.job_id = j.id WHERE t.${col} = '' ORDER BY j.created_at, j.rowid`)
    const up = db.prepare(`UPDATE ${table} SET ${col} = ? WHERE job_id = ?`)
    list.forEach((r) => { up.run(`${prefix}-MM/${label(r.created_at)}/${String(cur[key]++).padStart(4, '0')}`, r.id) })
    return list.length
  }
  const n = make('IS', 'sl', 'job_slips', 'slip_no') + make('PI', 'pi', 'invoices', 'pre_invoice_no')
  if (n) setCounters({ sl: cur.sl, pi: cur.pi })
  return n
}
export const DEFAULT_BANK = { accountName: 'MARUTHI MOTORS', bankName: 'City Union Bank', branch: 'Kaveripattinam (732)', accountNo: '510909010430187', accountType: 'Current Account', ifsc: 'CIUB0000732', upiId: 'BHARATPE2B0Z0Y9O6W64932@unitype' }
export function getBank() {
  const r = one('SELECT * FROM shop_bank WHERE id = 1')
  return r ? { accountName: r.account_name, bankName: r.bank_name, branch: r.branch, accountNo: r.account_no, accountType: r.account_type, ifsc: r.ifsc, upiId: r.upi_id } : null
}
export function putBank(b) {
  db.prepare(`INSERT INTO shop_bank (id, account_name, bank_name, branch, account_no, account_type, ifsc, upi_id) VALUES (1, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET account_name = excluded.account_name, bank_name = excluded.bank_name, branch = excluded.branch, account_no = excluded.account_no, account_type = excluded.account_type, ifsc = excluded.ifsc, upi_id = excluded.upi_id`)
    .run(T(b.accountName), T(b.bankName), T(b.branch), T(b.accountNo), T(b.accountType), T(b.ifsc), T(b.upiId).trim())
}
export const ensureBankDefault = () => { if (!getBank()) putBank(DEFAULT_BANK) }
export function getShop() {
  const r = one('SELECT * FROM shop_settings WHERE id = 1')
  if (!r) return null
  const terms = rows('SELECT text FROM shop_terms ORDER BY position').map((x) => x.text).join('\n')
  return { v: r.version, shopName: r.shop_name, tagline: r.tagline, address: r.address, phone: r.phone, email: r.email, gstin: r.gstin, terms, counters: getCounters(), bank: getBank() || DEFAULT_BANK }
}
export function putShop(s0) {
  const s = cap(s0, CAP_SHOP)
  db.prepare(`INSERT INTO shop_settings (id, shop_name, tagline, address, phone, email, gstin, version) VALUES (1, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET shop_name = excluded.shop_name, tagline = excluded.tagline, address = excluded.address, phone = excluded.phone, email = excluded.email, gstin = excluded.gstin, version = excluded.version`)
    .run(T(s.shopName) || 'MARUTHI MOTORS', T(s.tagline), T(s.address), T(s.phone), T(s.email), T(s.gstin), Number(s.v) || 2)
  db.exec('DELETE FROM shop_terms')
  const ins = db.prepare('INSERT INTO shop_terms (position, text) VALUES (?, ?)')
  T(s.terms).split('\n').forEach((line, i) => ins.run(i + 1, line))
  if (s.counters) setCounters(s.counters)
  if (s.bank && typeof s.bank === 'object') putBank(s.bank)
}

// =====================================================================================
// jobs (customer + vehicle + slip + estimate + job card + invoice + payments)
// =====================================================================================
const JOB_COLS = `
  j.id, j.status, j.service_type, j.km, j.insurance AS veh_insurance, j.created_at, j.billed_by, u.name AS billed_name,
  c.title AS c_title, c.name AS c_name, c.address AS c_address, c.pincode AS c_pincode, c.state AS c_state, c.phone AS c_phone, c.email AS c_email, c.gstin AS c_gstin,
  v.reg_no, v.chassis_no, v.make_model, v.year, v.colour,
  sl.in_date, sl.slip_no,
  es.estimate_no, es.estimate_date, es.tax_pct AS es_tax, es.note AS es_note,
  jc.card_no, jc.card_date, jc.technician, jc.remark, jc.promise_date, jc.process_service, jc.process_road_test, jc.process_washing, jc.process_final_inspection,
  iv.invoice_no, iv.pre_invoice_no, iv.invoice_date, iv.tax_pct AS iv_tax, iv.gst_inclusive, iv.is_insurance, iv.discount_parts, iv.discount_labour, iv.remarks, iv.insurance_name, iv.ins, iv.ins_email, iv.pan`
const JOB_FROM = `
  FROM jobs j
  JOIN customers c ON c.id = j.customer_id
  JOIN vehicles v ON v.id = j.vehicle_id
  LEFT JOIN users u ON u.id = j.billed_by
  LEFT JOIN job_slips sl ON sl.job_id = j.id
  LEFT JOIN estimates es ON es.job_id = j.id
  LEFT JOIN job_cards jc ON jc.job_id = j.id
  LEFT JOIN invoices iv ON iv.job_id = j.id`

const group = (list) => { const m = new Map(); list.forEach((r) => { if (!m.has(r.job_id)) m.set(r.job_id, []); m.get(r.job_id).push(r) }); return m }

export function loadJobs(onlyId) {
  const w = onlyId ? 'WHERE j.id = ?' : ''
  const args = onlyId ? [onlyId] : []
  const jw = onlyId ? 'WHERE job_id = ?' : ''
  const base = rows(`SELECT ${JOB_COLS} ${JOB_FROM} ${w} ORDER BY j.rowid`, ...args)
  const child = (table, order = 'line_no') => group(rows(`SELECT * FROM ${table} ${jw} ORDER BY job_id, ${order}`, ...args))
  const acc = child('slip_accessories', 'accessory'), voice = child('slip_complaints'), sp = child('slip_parts'), sla = child('slip_labour')
  const ei = child('estimate_items'), ip = child('invoice_parts'), il = child('invoice_labour'), pay = child('payments', 'rowid')
  const g = (m, id) => m.get(id) || []

  return base.map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    status: r.status,
    soldBy: r.billed_name || '',
    soldById: r.billed_by || '',
    payments: g(pay, r.id).map((p) => ({ id: p.id, date: p.paid_on, mode: p.mode, amount: S(p.amount), ref: p.reference })),
    customer: { title: r.c_title, name: r.c_name, address: r.c_address, pincode: r.c_pincode, state: r.c_state, phone: r.c_phone, email: r.c_email, gstin: r.c_gstin },
    vehicle: { no: r.reg_no, chassis: r.chassis_no, model: r.make_model, year: r.year, km: r.km, colour: r.colour, service: r.service_type || '', insurance: r.veh_insurance },
    slip: {
      no: T(r.slip_no), inDate: T(r.in_date),
      accessories: Object.fromEntries(g(acc, r.id).map((a) => [a.accessory, true])),
      voice: pad(g(voice, r.id).map((x) => x.text), 9, () => ''),
      parts: pad(g(sp, r.id).map((x) => ({ desc: x.description, amount: S(x.amount) })), 9, () => ({ desc: '', amount: '' })),
      labour: pad(g(sla, r.id).map((x) => ({ desc: x.description, amount: S(x.amount) })), 9, () => ({ desc: '', amount: '' })),
    },
    estimate: {
      no: T(r.estimate_no), date: T(r.estimate_date), taxPct: r.es_tax ?? 0, note: T(r.es_note),
      items: pad(g(ei, r.id).map((x) => ({ name: x.name, qty: S(x.qty), price: S(x.price), rr: S(x.rr), tink: S(x.tink), paint: S(x.paint) })), 10, () => ({ name: '', qty: '', price: '', rr: '', tink: '', paint: '' })),
    },
    jobcard: {
      no: T(r.card_no), date: T(r.card_date), technician: T(r.technician), remark: T(r.remark), promiseDate: T(r.promise_date),
      process: { service: T(r.process_service), roadTest: T(r.process_road_test), washing: T(r.process_washing), finalInspection: T(r.process_final_inspection) },
    },
    bill: {
      invoiceNo: T(r.invoice_no), preNo: T(r.pre_invoice_no), invoiceDate: T(r.invoice_date), taxPct: r.iv_tax ?? 0,
      parts: pad(g(ip, r.id).map((x) => ({ desc: x.description, hsn: x.hsn, qty: S(x.qty), rate: S(x.rate), itemId: x.item_id || '' })), 12, () => ({ desc: '', hsn: '', qty: '', rate: '', itemId: '' })),
      labour: pad(g(il, r.id).map((x) => ({ desc: x.description, hsn: x.hsn, amount: S(x.amount) })), 6, () => ({ desc: '', hsn: '', amount: '' })),
      gstInclusive: !!r.gst_inclusive, discountParts: S(r.discount_parts), discountLabour: S(r.discount_labour), remarks: T(r.remarks),
      insurance: T(r.insurance_name), ins: T(r.ins), insEmail: T(r.ins_email), pan: T(r.pan), isInsurance: !!r.is_insurance,
    },
  }))
}

function cleanupOrphans() {
  db.exec('DELETE FROM vehicles WHERE id NOT IN (SELECT vehicle_id FROM jobs)')
  db.exec('DELETE FROM customers WHERE id NOT IN (SELECT customer_id FROM jobs)')
}

export function saveJob(d0) {
  const d = cap(d0, CAP_JOB)
  const c = d.customer || {}, v = d.vehicle || {}, sl = d.slip || {}, es = d.estimate || {}, jc = d.jobcard || {}, bl = d.bill || {}
  // customer: found by phone (or by name when there is no phone), otherwise created; its details are kept up to date
  const phone = T(c.phone).trim(), name = T(c.name).trim()
  let cust = one('SELECT id FROM customers WHERE phone = ? AND (phone <> \'\' OR lower(name) = lower(?))', phone, name)
  const cf = [T(c.title), name, T(c.address), T(c.pincode), T(c.state), phone, T(c.email), T(c.gstin)]
  if (cust) db.prepare('UPDATE customers SET title = ?, name = ?, address = ?, pincode = ?, state = ?, phone = ?, email = ?, gstin = ? WHERE id = ?').run(...cf, cust.id)
  else cust = { id: Number(db.prepare('INSERT INTO customers (title, name, address, pincode, state, phone, email, gstin) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(...cf).lastInsertRowid) }
  // vehicle
  const reg = T(v.no).trim()
  let veh = one('SELECT id FROM vehicles WHERE customer_id = ? AND reg_no = ?', cust.id, reg)
  const vf = [T(v.chassis), T(v.model), T(v.year), T(v.colour)]
  if (veh) db.prepare('UPDATE vehicles SET chassis_no = ?, make_model = ?, year = ?, colour = ? WHERE id = ?').run(...vf, veh.id)
  else veh = { id: Number(db.prepare('INSERT INTO vehicles (customer_id, reg_no, chassis_no, make_model, year, colour) VALUES (?, ?, ?, ?, ?, ?)').run(cust.id, reg, ...vf).lastInsertRowid) }

  lookup('job_statuses', d.status || 'Open')
  const service = lookup('service_types', v.service)
  const billedBy = d.soldById && one('SELECT id FROM users WHERE id = ?', d.soldById) ? d.soldById : null
  db.prepare(`INSERT INTO jobs (id, customer_id, vehicle_id, status, service_type, km, insurance, billed_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET customer_id = excluded.customer_id, vehicle_id = excluded.vehicle_id, status = excluded.status, service_type = excluded.service_type,
      km = excluded.km, insurance = excluded.insurance, billed_by = excluded.billed_by, created_at = excluded.created_at`)
    .run(d.id, cust.id, veh.id, d.status || 'Open', service, T(v.km), T(v.insurance), billedBy, T(d.createdAt) || new Date().toISOString())

  // documents (one row each) and their lines (rewritten each time)
  for (const t of ['slip_accessories', 'slip_complaints', 'slip_parts', 'slip_labour', 'estimate_items', 'invoice_parts', 'invoice_labour', 'payments']) db.prepare(`DELETE FROM ${t} WHERE job_id = ?`).run(d.id)

  db.prepare('INSERT INTO job_slips (job_id, slip_no, in_date) VALUES (?, ?, ?) ON CONFLICT(job_id) DO UPDATE SET slip_no = excluded.slip_no, in_date = excluded.in_date').run(d.id, T(sl.no), T(sl.inDate))
  const insAcc = db.prepare('INSERT INTO slip_accessories (job_id, accessory) VALUES (?, ?)')
  Object.entries(sl.accessories || {}).filter(([, on]) => on).forEach(([name2]) => { lookup('accessories', name2); insAcc.run(d.id, name2) })
  const insVoice = db.prepare('INSERT INTO slip_complaints (job_id, line_no, text) VALUES (?, ?, ?)')
  ;(sl.voice || []).filter((x) => T(x).trim()).forEach((x, i) => insVoice.run(d.id, i + 1, T(x)))
  for (const [key, table] of [['parts', 'slip_parts'], ['labour', 'slip_labour']]) {
    const ins = db.prepare(`INSERT INTO ${table} (job_id, line_no, description, amount) VALUES (?, ?, ?, ?)`)
    ;(sl[key] || []).filter((x) => T(x.desc).trim() || N(x.amount) !== null).forEach((x, i) => ins.run(d.id, i + 1, T(x.desc), N(x.amount)))
  }

  db.prepare(`INSERT INTO estimates (job_id, estimate_no, estimate_date, tax_pct, note) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(job_id) DO UPDATE SET estimate_no = excluded.estimate_no, estimate_date = excluded.estimate_date, tax_pct = excluded.tax_pct, note = excluded.note`)
    .run(d.id, T(es.no), T(es.date), N(es.taxPct) ?? 0, T(es.note))
  const insEi = db.prepare('INSERT INTO estimate_items (job_id, line_no, name, qty, price, rr, tink, paint) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  ;(es.items || []).filter((x) => T(x.name).trim() || ['qty', 'price', 'rr', 'tink', 'paint'].some((k) => N(x[k]) !== null)).forEach((x, i) => insEi.run(d.id, i + 1, T(x.name), N(x.qty), N(x.price), N(x.rr), N(x.tink), N(x.paint)))

  const pr = jc.process || {}
  db.prepare(`INSERT INTO job_cards (job_id, card_no, card_date, technician, remark, promise_date, process_service, process_road_test, process_washing, process_final_inspection) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(job_id) DO UPDATE SET card_no = excluded.card_no, card_date = excluded.card_date, technician = excluded.technician, remark = excluded.remark, promise_date = excluded.promise_date,
      process_service = excluded.process_service, process_road_test = excluded.process_road_test, process_washing = excluded.process_washing, process_final_inspection = excluded.process_final_inspection`)
    .run(d.id, T(jc.no), T(jc.date), T(jc.technician), T(jc.remark), T(jc.promiseDate), T(pr.service), T(pr.roadTest), T(pr.washing), T(pr.finalInspection))

  db.prepare(`INSERT INTO invoices (job_id, invoice_no, pre_invoice_no, invoice_date, tax_pct, gst_inclusive, is_insurance, discount_parts, discount_labour, remarks, insurance_name, ins, ins_email, pan) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(job_id) DO UPDATE SET invoice_no = excluded.invoice_no, pre_invoice_no = excluded.pre_invoice_no, invoice_date = excluded.invoice_date, tax_pct = excluded.tax_pct, gst_inclusive = excluded.gst_inclusive, is_insurance = excluded.is_insurance,
      discount_parts = excluded.discount_parts, discount_labour = excluded.discount_labour, remarks = excluded.remarks, insurance_name = excluded.insurance_name, ins = excluded.ins, ins_email = excluded.ins_email, pan = excluded.pan`)
    .run(d.id, T(bl.invoiceNo), T(bl.preNo), T(bl.invoiceDate), N(bl.taxPct) ?? 0, B(bl.gstInclusive), B(bl.isInsurance), N(bl.discountParts), N(bl.discountLabour), T(bl.remarks), T(bl.insurance), T(bl.ins), T(bl.insEmail), T(bl.pan))
  const insIp = db.prepare('INSERT INTO invoice_parts (job_id, line_no, description, hsn, qty, rate, item_id) VALUES (?, ?, ?, ?, ?, ?, ?)')
  ;(bl.parts || []).filter((x) => T(x.desc).trim() || N(x.qty) !== null || N(x.rate) !== null).forEach((x, i) => insIp.run(d.id, i + 1, T(x.desc), T(x.hsn), N(x.qty), N(x.rate), x.itemId || null))
  const insIl = db.prepare('INSERT INTO invoice_labour (job_id, line_no, description, hsn, amount) VALUES (?, ?, ?, ?, ?)')
  ;(bl.labour || []).filter((x) => T(x.desc).trim() || N(x.amount) !== null).forEach((x, i) => insIl.run(d.id, i + 1, T(x.desc), T(x.hsn), N(x.amount)))

  const insPay = db.prepare('INSERT INTO payments (id, job_id, paid_on, mode, amount, reference) VALUES (?, ?, ?, ?, ?, ?)')
  ;(d.payments || []).forEach((p) => { const mode = lookup('payment_modes', p.mode) || 'Cash'; insPay.run(String(p.id), d.id, T(p.date), mode, N(p.amount) ?? 0, T(p.ref)) })
  cleanupOrphans()
}
export function deleteJob(id) { db.prepare('DELETE FROM jobs WHERE id = ?').run(id); cleanupOrphans() }

// =====================================================================================
// stock items, purchases (supplier -> bill -> lines), expenses
// =====================================================================================
const itemDoc = (r) => ({ id: r.id, code: r.code, name: r.name, partNo: r.part_no, hsn: r.hsn, unit: r.unit || 'Nos', buyPrice: S(r.buy_price), sellPrice: S(r.sell_price), minStock: S(r.min_stock), opening: S(r.opening_stock) })
export const loadItems = () => rows('SELECT * FROM items ORDER BY rowid').map(itemDoc)
export function saveItem(d0) {
  const d = cap(d0, CAP_ITEM)
  const unit = lookup('units', d.unit || 'Nos')
  db.prepare(`INSERT INTO items (id, code, name, part_no, hsn, unit, buy_price, sell_price, min_stock, opening_stock) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET code = excluded.code, name = excluded.name, part_no = excluded.part_no, hsn = excluded.hsn, unit = excluded.unit,
      buy_price = excluded.buy_price, sell_price = excluded.sell_price, min_stock = excluded.min_stock, opening_stock = excluded.opening_stock`)
    .run(d.id, T(d.code), T(d.name), T(d.partNo), T(d.hsn), unit, N(d.buyPrice), N(d.sellPrice), N(d.minStock), N(d.opening))
}
export const deleteItem = (id) => db.prepare('DELETE FROM items WHERE id = ?').run(id)

export const loadPurchases = () => rows(`
  SELECT l.id, l.item_id, l.qty, l.rate, l.gst_pct, l.rate_includes_gst, b.bill_no, b.bill_date, s.name AS supplier
  FROM purchase_lines l JOIN purchase_bills b ON b.id = l.bill_id JOIN suppliers s ON s.id = b.supplier_id ORDER BY l.rowid`)
  .map((r) => ({ id: r.id, date: r.bill_date, supplier: r.supplier, billNo: r.bill_no, itemId: r.item_id, qty: S(r.qty), rate: S(r.rate), gst: S(r.gst_pct), inc: !!r.rate_includes_gst }))
export function savePurchase(d0) {
  const d = cap(d0, CAP_PURCHASE)
  const sname = T(d.supplier).trim()
  db.prepare('INSERT OR IGNORE INTO suppliers (name) VALUES (?)').run(sname)
  const sup = one('SELECT id FROM suppliers WHERE name = ?', sname)
  db.prepare('INSERT OR IGNORE INTO purchase_bills (supplier_id, bill_no, bill_date) VALUES (?, ?, ?)').run(sup.id, T(d.billNo).trim(), T(d.date))
  const bill = one('SELECT id FROM purchase_bills WHERE supplier_id = ? AND bill_no = ? AND bill_date = ?', sup.id, T(d.billNo).trim(), T(d.date))
  db.prepare(`INSERT INTO purchase_lines (id, bill_id, item_id, qty, rate, gst_pct, rate_includes_gst) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET bill_id = excluded.bill_id, item_id = excluded.item_id, qty = excluded.qty, rate = excluded.rate, gst_pct = excluded.gst_pct, rate_includes_gst = excluded.rate_includes_gst`)
    .run(d.id, bill.id, T(d.itemId), N(d.qty), N(d.rate), N(d.gst) ?? 18, d.inc === false ? 0 : 1)
  db.exec('DELETE FROM purchase_bills WHERE id NOT IN (SELECT bill_id FROM purchase_lines)')
}
export function deletePurchase(id) { db.prepare('DELETE FROM purchase_lines WHERE id = ?').run(id); db.exec('DELETE FROM purchase_bills WHERE id NOT IN (SELECT bill_id FROM purchase_lines)') }

export const loadExpenses = () => rows('SELECT e.*, u.name AS by_name FROM expenses e LEFT JOIN users u ON u.id = e.entered_by ORDER BY e.rowid')
  .map((r) => ({ id: r.id, date: r.spent_on, category: r.category, note: r.note, amount: S(r.amount), mode: r.mode || 'Cash', by: r.by_name || '' }))
export function saveExpense(d0) {
  const d = cap(d0, CAP_EXPENSE)
  const cat = lookup('expense_categories', d.category) || 'Other'
  const mode = lookup('payment_modes', d.mode)
  const by = one('SELECT id FROM users WHERE name = ?', T(d.by))
  db.prepare(`INSERT INTO expenses (id, spent_on, category, note, amount, mode, entered_by) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET spent_on = excluded.spent_on, category = excluded.category, note = excluded.note, amount = excluded.amount, mode = excluded.mode, entered_by = excluded.entered_by`)
    .run(d.id, T(d.date), cat, T(d.note), N(d.amount) ?? 0, mode, by ? by.id : null)
}
export const deleteExpense = (id) => db.prepare('DELETE FROM expenses WHERE id = ?').run(id)

// =====================================================================================
// the four lists the website syncs, behind one interface
// =====================================================================================
export const COLLECTIONS = {
  jobs: { list: () => loadJobs(), get: (id) => loadJobs(id)[0] || null, save: saveJob, remove: deleteJob, clear: () => { db.exec('DELETE FROM jobs'); cleanupOrphans() } },
  items: { list: loadItems, get: (id) => loadItems().find((x) => x.id === id) || null, save: saveItem, remove: deleteItem, clear: () => db.exec('DELETE FROM items') },
  purchases: { list: loadPurchases, get: (id) => loadPurchases().find((x) => x.id === id) || null, save: savePurchase, remove: deletePurchase, clear: () => { db.exec('DELETE FROM purchase_lines'); db.exec('DELETE FROM purchase_bills') } },
  expenses: { list: loadExpenses, get: (id) => loadExpenses().find((x) => x.id === id) || null, save: saveExpense, remove: deleteExpense, clear: () => db.exec('DELETE FROM expenses') },
}
export const listAll = (name) => COLLECTIONS[name].list()
export const getDoc = (name, id) => COLLECTIONS[name].get(id)
export const upsert = (name, doc) => COLLECTIONS[name].save(doc)
export const remove = (name, id) => COLLECTIONS[name].remove(id)
export const clearAll = (name) => COLLECTIONS[name].clear()

// =====================================================================================
// users and their permissions
// =====================================================================================
export const PERMS = LOOKUPS.permissions
export function permsOf(userId) {
  const have = new Set(rows('SELECT perm FROM user_permissions WHERE user_id = ?', userId).map((r) => r.perm))
  return Object.fromEntries(PERMS.map((k) => [k, have.has(k)]))
}
export function setPerms(userId, perms) {
  db.prepare('DELETE FROM user_permissions WHERE user_id = ?').run(userId)
  const ins = db.prepare('INSERT INTO user_permissions (user_id, perm) VALUES (?, ?)')
  PERMS.filter((k) => perms && perms[k]).forEach((k) => ins.run(userId, k))
}
export function createUser(u) {
  db.prepare('INSERT INTO users (id, username, name, role, boss_id, active, pw, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(u.id, u.username, u.name, u.role, u.boss || null, u.active === false || u.active === 0 ? 0 : 1, u.pw, u.created_at || new Date().toISOString())
  setPerms(u.id, u.role === 'super' ? Object.fromEntries(PERMS.map((k) => [k, true])) : u.perms)
}

// bring over data saved by the first (one-JSON-per-record) version of the database
export function importLegacy(l) {
  for (const u of l.users) createUser({ ...u, boss: '' })
  const ids = new Set(l.users.map((u) => u.id))
  l.users.forEach((u) => { if (u.boss && ids.has(u.boss)) db.prepare('UPDATE users SET boss_id = ? WHERE id = ?').run(u.boss, u.id) })
  if (l.shop) putShop(l.shop)
  l.items.forEach((d) => d?.id && saveItem(d))
  l.jobs.forEach((d) => d?.id && saveJob(d))
  l.purchases.forEach((d) => d?.id && savePurchase(d))
  l.expenses.forEach((d) => d?.id && saveExpense(d))
}
