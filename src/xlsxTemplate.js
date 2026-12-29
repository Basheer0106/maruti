// Excel download that uses the shop's own workbook (public/templates/maruthi-template.xlsx):
// the template file is opened, only the cell values are replaced, and everything else
// (layout, merged cells, colours, logo, car diagram) stays exactly as in the template.
import JSZip from 'jszip'
import { ACCESSORIES, amountInWords, calcBill, calcEstimate, fmtDate, num } from './utils.js'

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const SHEET_FILES = { slip: 'xl/worksheets/sheet1.xml', estimate: 'xl/worksheets/sheet2.xml', jobcard: 'xl/worksheets/sheet3.xml', proforma: 'xl/worksheets/sheet4.xml', track: 'xl/worksheets/sheet6.xml' }
const ACTIVE = { slip: 0, estimate: 1, jobcard: 2, proforma: 3 }

// ---- tiny cell editor on the sheet XML ----
const colNum = (L) => [...L].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0)
const split = (ref) => { const m = /^([A-Z]+)(\d+)$/.exec(ref); return { col: m[1], row: Number(m[2]) } }

class Sheet {
  constructor(xml) {
    this.doc = new DOMParser().parseFromString(xml, 'application/xml')
    this.data = this.doc.getElementsByTagName('sheetData')[0]
    this.rows = new Map()
    for (const r of Array.from(this.data.getElementsByTagName('row'))) this.rows.set(Number(r.getAttribute('r')), r)
  }
  row(n) {
    let r = this.rows.get(n)
    if (r) return r
    r = this.doc.createElementNS(NS, 'row')
    r.setAttribute('r', String(n))
    const after = [...this.rows.keys()].filter((k) => k > n).sort((a, b) => a - b)[0]
    this.data.insertBefore(r, after ? this.rows.get(after) : null)
    this.rows.set(n, r)
    return r
  }
  cell(ref) {
    const { col, row } = split(ref)
    const r = this.row(row)
    const cs = Array.from(r.childNodes).filter((n) => n.nodeType === 1 && n.tagName === 'c')
    let c = cs.find((x) => x.getAttribute('r') === ref)
    if (c) return c
    c = this.doc.createElementNS(NS, 'c')
    c.setAttribute('r', ref)
    const next = cs.find((x) => colNum(split(x.getAttribute('r')).col) > colNum(col))
    r.insertBefore(c, next || null)
    return c
  }
  set(ref, value) {
    const c = this.cell(ref)
    while (c.firstChild) c.removeChild(c.firstChild)
    c.removeAttribute('t'); c.removeAttribute('cm'); c.removeAttribute('vm')
    if (value === null || value === undefined || value === '') return
    if (typeof value === 'number' && Number.isFinite(value)) {
      const v = this.doc.createElementNS(NS, 'v'); v.textContent = String(value); c.appendChild(v)
      return
    }
    c.setAttribute('t', 'inlineStr')
    const is = this.doc.createElementNS(NS, 'is')
    const t = this.doc.createElementNS(NS, 't')
    t.setAttribute('xml:space', 'preserve')
    t.textContent = String(value)
    is.appendChild(t); c.appendChild(is)
  }
  setMany(map) { Object.entries(map).forEach(([k, v]) => this.set(k, v)) }
  toString() { return new XMLSerializer().serializeToString(this.doc) }
}

// ---- value helpers ----
const numOrText = (v) => { const s = String(v ?? '').trim(); return s !== '' && /^\d+(\.\d+)?$/.test(s) && s.length < 16 ? Number(s) : s }
const serial = (iso) => { // "2026-12-27T10:30" or "2026-12-27" -> Excel date number
  const d = new Date(String(iso).length <= 10 ? iso + 'T00:00' : iso)
  return Number.isNaN(d.getTime()) ? '' : d.getTime() / 86400000 + 25569 - d.getTimezoneOffset() / 1440
}
const header = (shop) => `${shop.shopName}\n${shop.tagline}\n${shop.address}\nPH: ${shop.phone}   ${shop.email}`
const r2 = (n) => Math.round(n * 100) / 100

function fillSlip(sh, job, shop) {
  const c = job.customer, v = job.vehicle, s = job.slip
  sh.setMany({
    C1: header(shop), A6: 'INVENTRY SLIP (WORK ORDER)' + (s.no ? '   -   ' + s.no : ''), N5: serial(s.inDate),
    D10: c.title, E10: c.name, D11: c.address, D15: numOrText(c.pincode), D16: c.state, E17: numOrText(c.phone), E18: c.email,
    J10: v.no, J11: v.chassis, J12: v.model, J13: numOrText(v.year), J14: numOrText(v.km), J15: v.service, J16: v.colour,
  })
  const rows = [9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20]
  ACCESSORIES.forEach((a, i) => sh.set('N' + rows[i], s.accessories?.[a] ? '✔' : ''))
  for (let i = 0; i < 9; i++) sh.set('A' + (23 + i), s.voice[i] || '')
  const parts = s.parts, lab = s.labour
  for (let i = 0; i < 8; i++) {
    const r = 23 + i
    sh.set('G' + r, parts[i]?.desc || ''); sh.set('J' + r, num(parts[i]?.amount) || '')
    sh.set('K' + r, lab[i]?.desc || ''); sh.set('M' + r, num(lab[i]?.amount) || '')
  }
  const ps = parts.reduce((t, x) => t + num(x.amount), 0), ls = lab.reduce((t, x) => t + num(x.amount), 0)
  sh.setMany({ J31: ps, M31: ls, M32: ps + ls })
}

function fillEstimate(sh, job, shop) {
  const c = job.customer, v = job.vehicle, e = job.estimate
  const t = calcEstimate(e)
  sh.setMany({
    B1: header(shop), D2: e.no, D3: serial(e.date), D4: c.title, E4: c.name, D5: c.address, D8: c.email, D9: numOrText(c.phone),
    J2: v.no, J3: v.chassis, J4: v.model, J5: numOrText(v.year), J6: v.service,
  })
  const items = e.items.filter((r) => r.name || r.price || r.rr || r.tink || r.paint)
  for (let i = 0; i < 20; i++) {
    const r = 12 + i, it = items[i]
    sh.set('B' + r, it?.name || ''); sh.set('E' + r, it ? num(it.qty || 1) : '')
    sh.set('F' + r, it ? num(it.qty || 1) * num(it.price) || '' : ''); sh.set('G' + r, it ? num(it.rr) || '' : '')
    sh.set('H' + r, it ? num(it.tink) || '' : ''); sh.set('I' + r, it ? num(it.paint) || '' : '')
  }
  sh.setMany({
    F32: t.parts, G32: t.rr, H32: t.tink, I32: t.paint,
    F36: `Labour Tax ${num(e.taxPct)}%`, I35: t.subLabour, I36: t.tax, I37: t.labour, I38: t.parts, H40: t.net, D41: e.note || '',
  })
}

function fillJobCard(sh, job, shop) {
  const c = job.customer, v = job.vehicle, j = job.jobcard
  const t = calcEstimate(job.estimate)
  sh.setMany({
    A1: header(shop), C7: c.title, D7: c.name, C8: c.address, D12: numOrText(c.phone), D13: c.email,
    H7: j.no, H8: serial(j.date), H9: v.no, H10: v.model, H11: numOrText(v.year), H12: v.service, H13: v.colour, H14: numOrText(v.km),
    A29: 'TECHNICIAN NAME : ' + (j.technician || ''), A30: 'REMARK & NOTE : ' + (j.remark || ''),
    H23: j.process.service, H24: j.process.roadTest, H25: j.process.washing, H26: j.process.finalInspection,
    H32: t.parts, H33: t.labour, H34: t.net, H36: j.promiseDate ? fmtDate(j.promiseDate) : '',
  })
  for (let i = 0; i < 9; i++) sh.set('A' + (16 + i), job.slip.voice[i] || '')
}

function fillProforma(sh, job, shop) {
  const c = job.customer, v = job.vehicle, j = job.jobcard, b = job.bill
  const t = calcBill(b, c.state)
  const pct = num(b.taxPct)
  const k = b.gstInclusive && pct ? 1 / (1 + pct / 100) : 1
  sh.setMany({
    A1: header(shop), F6: c.title, G6: c.name, O6: 'PRE-INVOICE NO & DATE', T6: b.preNo, X6: serial(b.invoiceDate), E7: c.address, T7: v.no, T8: numOrText(v.km), T9: v.chassis, T10: v.model, T11: v.colour,
    E12: numOrText(c.pincode), E13: c.state, E14: numOrText(c.phone), E15: c.gstin, T12: numOrText(v.year), T13: v.service, T14: pct / 100,
  })
  const parts = t.partRows.filter((r) => r.desc || num(r.qty) || num(r.rate))
  for (let i = 0; i < 20; i++) {
    const r = 19 + i, p = parts[i]
    sh.setMany({
      ['B' + r]: p?.desc || '', ['J' + r]: p ? numOrText(p.hsn) : '', ['M' + r]: p ? num(p.qty) || '' : '', ['O' + r]: p ? pct / 100 : '',
      ['Q' + r]: p ? num(p.rate) || '' : '', ['T' + r]: p ? r2(p.taxable) : '', ['W' + r]: p ? r2(p.tax) : '',
    })
  }
  const lab = b.labour.filter((r) => r.desc || num(r.amount))
  for (let i = 0; i < 6; i++) { sh.set('B' + (42 + i), lab[i]?.desc || ''); sh.set('Y' + (42 + i), lab[i] ? r2(num(lab[i].amount) * k) : '') }
  const half = t.inter ? 0 : 1
  sh.setMany({
    A51: 'NOTE: ' + (b.remarks || ''),
    T51: r2(t.partsSub), Y51: r2(t.labourSub),
    T52: -r2(num(b.discountParts) * k) || '', Y52: -r2(num(b.discountLabour) * k) || '',
    I54: t.inter ? 'IGST @' : 'CGST @', K54: t.inter ? pct / 100 : pct / 200,
    T54: r2(t.inter ? t.partsTax : t.partsTax / 2), Y54: r2(t.inter ? t.labourTax : t.labourTax / 2),
    I55: half ? 'SGST @' : '', K55: half ? pct / 200 : '', T55: half ? r2(t.partsTax / 2) : '', Y55: half ? r2(t.labourTax / 2) : '',
    I56: t.insCharge ? 'Insurance vehicle 2%' : '', T56: t.insCharge ? r2(t.insCharge) : '',
    T57: r2(t.partsNet + t.partsTax + t.insCharge), Y57: r2(t.labourNet + t.labourTax), V58: t.net,
    A60: amountInWords(t.net),
  })
}

function fillTrack(sh, job) {
  const c = job.customer, v = job.vehicle
  sh.setMany({
    A2: c.name, B2: c.address, C2: numOrText(c.pincode), D2: c.state, E2: numOrText(c.phone), F2: c.email,
    G2: v.no, H2: v.chassis, I2: v.model, J2: numOrText(v.year), K2: numOrText(v.km), L2: v.service,
  })
}

export async function buildWorkbookBlob(job, shop, active = 'slip') {
  const res = await fetch(`${import.meta.env.BASE_URL}templates/maruthi-template.xlsx`)
  if (!res.ok) throw new Error('Template not found')
  const zip = await JSZip.loadAsync(await res.arrayBuffer())
  const fills = { slip: fillSlip, estimate: fillEstimate, jobcard: fillJobCard, proforma: fillProforma }
  for (const [key, fn] of Object.entries(fills)) {
    const sh = new Sheet(await zip.file(SHEET_FILES[key]).async('string'))
    fn(sh, job, shop)
    zip.file(SHEET_FILES[key], sh.toString())
  }
  const tr = new Sheet(await zip.file(SHEET_FILES.track).async('string'))
  fillTrack(tr, job)
  zip.file(SHEET_FILES.track, tr.toString())

  // workbook: open on the requested sheet, hide the invoice template (invoices are PDF) and the empty sheet, recalculate on open
  let wb = await zip.file('xl/workbook.xml').async('string')
  wb = wb.replace('<sheet name="INVOICE"', '<sheet state="hidden" name="INVOICE"').replace('<sheet name="Sheet2"', '<sheet state="hidden" name="Sheet2"')
  wb = wb.replace('<workbookView ', `<workbookView activeTab="${ACTIVE[active] ?? 0}" `)
  wb = wb.replace(/<calcPr[^>]*\/>/, '<calcPr calcId="191029" fullCalcOnLoad="1"/>')
  zip.file('xl/workbook.xml', wb)
  // cells that had formulas are now plain values: drop the old calculation chain so Excel rebuilds it
  if (zip.file('xl/calcChain.xml')) {
    zip.remove('xl/calcChain.xml')
    let ct = await zip.file('[Content_Types].xml').async('string')
    ct = ct.replace(/<Override[^>]*calcChain[^>]*\/>/, '')
    zip.file('[Content_Types].xml', ct)
    let rel = await zip.file('xl/_rels/workbook.xml.rels').async('string')
    rel = rel.replace(/<Relationship [^>]*calcChain[^>]*\/>/, '')
    zip.file('xl/_rels/workbook.xml.rels', rel)
  }
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' })
}

export async function downloadWorkbook(job, shop, active, fileName) {
  const blob = await buildWorkbookBlob(job, shop, active)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
}
