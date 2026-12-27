// Rows for the Excel download of Inventory Slip, Estimate, Job Card and Pre-Invoice.
import { calcBill, calcEstimate, fmtDate, num } from './utils.js'

const B = (v) => ({ value: v, fontWeight: 'bold' })
const n = (v) => (v === '' || v === undefined || v === null ? null : Number.isFinite(Number(v)) ? Number(v) : v)

function head(shop, title, job, docNo, docDate) {
  const c = job.customer
  const v = job.vehicle
  return [
    [B(shop.shopName)], [shop.tagline], [shop.address], ['Phone: ' + shop.phone + '   Email: ' + shop.email], [],
    [B(title)], [],
    [B('Document no'), docNo, B('Date'), docDate],
    [B('Customer'), [c.title, c.name].filter(Boolean).join(' '), B('Phone'), c.phone],
    [B('Address'), c.address, B('Pincode'), c.pincode],
    [B('State & code'), c.state, B('GSTIN'), c.gstin || ''],
    [B('Email'), c.email || ''],
    [B('Vehicle no'), v.no, B('Make & model'), v.model],
    [B('Year'), v.year, B('KMs'), v.km],
    [B('Colour'), v.colour, B('Chassis / VIN'), v.chassis],
    [B('Service type'), v.service],
    [],
  ]
}

const lines = (title, list, cols) => {
  const used = list.filter((r) => cols.some((c) => r[c.k]))
  if (!used.length) return []
  return [[B(title)], cols.map((c) => B(c.h)), ...used.map((r) => cols.map((c) => (c.num ? n(r[c.k]) : r[c.k] || ''))), []]
}

export function docSheet(kind, job, shop) {
  const widths = [30, 26, 16, 16, 14, 14, 14, 14]
  if (kind === 'slip') {
    const s = job.slip
    const acc = Object.keys(s.accessories || {}).filter((k) => s.accessories[k])
    const parts = s.parts.filter((r) => r.desc || r.amount)
    const lab = s.labour.filter((r) => r.desc || r.amount)
    const rows = [
      ...head(shop, 'INVENTORY SLIP', job, job.jobcard.no, fmtDate(s.inDate)),
      [B('Accessories received')], [acc.join(', ') || '—'], [],
      [B('Customer complaints / work requested')], ...s.voice.filter(Boolean).map((t, i) => [i + 1, t]), [],
      ...(parts.length ? [[B('Parts')], [B('Description'), B('Amount')], ...parts.map((r) => [r.desc, n(r.amount)]), []] : []),
      ...(lab.length ? [[B('Labour')], [B('Description'), B('Amount')], ...lab.map((r) => [r.desc, n(r.amount)]), []] : []),
    ]
    return { rows, widths }
  }
  if (kind === 'estimate') {
    const e = job.estimate
    const t = calcEstimate(e)
    const items = e.items.filter((r) => r.name || r.price || r.rr || r.tink || r.paint)
    const rows = [
      ...head(shop, 'ESTIMATE', job, e.no, fmtDate(e.date)),
      [B('Item / work'), B('Qty'), B('Price'), B('Parts total'), B('R&R labour'), B('Tinkering'), B('Painting')],
      ...items.map((r) => [r.name, n(r.qty || 1), n(r.price), num(r.qty || 1) * num(r.price) || null, n(r.rr), n(r.tink), n(r.paint)]),
      [],
      [B('Parts total'), t.parts], [B('Labour (before tax)'), t.subLabour], [B('Labour tax'), t.tax], [B('Labour total'), t.labour], [B('ESTIMATE TOTAL'), t.net],
      [], e.note ? [B('Note'), e.note] : [],
    ]
    return { rows, widths }
  }
  if (kind === 'jobcard') {
    const j = job.jobcard
    const parts = job.slip.parts.filter((r) => r.desc || r.amount)
    const lab = job.slip.labour.filter((r) => r.desc || r.amount)
    const rows = [
      ...head(shop, 'JOB CARD', job, j.no, fmtDate(j.date)),
      [B('Technician'), j.technician, B('Promise date'), j.promiseDate ? fmtDate(j.promiseDate) : ''],
      [B('Service'), j.process.service, B('Road test'), j.process.roadTest],
      [B('Washing'), j.process.washing, B('Final inspection'), j.process.finalInspection],
      [B('Remark'), j.remark || ''], [],
      [B('Work requested')], ...job.slip.voice.filter(Boolean).map((t, i) => [i + 1, t]), [],
      ...(parts.length ? [[B('Parts')], [B('Description'), B('Amount')], ...parts.map((r) => [r.desc, n(r.amount)]), []] : []),
      ...(lab.length ? [[B('Labour')], [B('Description'), B('Amount')], ...lab.map((r) => [r.desc, n(r.amount)]), []] : []),
    ]
    return { rows, widths }
  }
  // proforma invoice
  const b = job.bill
  const t = calcBill(b, job.customer.state)
  const parts = t.partRows.filter((r) => r.desc || num(r.qty) || num(r.rate))
  const lab = b.labour.filter((r) => r.desc || num(r.amount))
  const rows = [
    ...head(shop, 'PROFORMA INVOICE', job, job.jobcard.no, fmtDate(job.jobcard.date)),
    [B('S.No'), B('Description & part no'), B('HSN/SAC'), B('Qty'), B('Tax %'), B('Rate'), B('Taxable amount'), B('Tax')],
    ...parts.map((r, i) => [i + 1, r.desc, r.hsn || '', n(r.qty), num(b.taxPct) || 0, n(r.rate), Number(r.taxable.toFixed(2)), Number(r.tax.toFixed(2))]),
    [],
    ...(lab.length ? [[B('Labour')], [B('S.No'), B('Description'), B('HSN/SAC'), null, null, null, B('Amount')], ...lab.map((r, i) => [i + 1, r.desc, r.hsn || '', null, null, null, n(r.amount)]), []] : []),
    [B('Parts (taxable)'), Number(t.partsNet.toFixed(2))], [B('Labour (taxable)'), Number(t.labourNet.toFixed(2))],
    ...(t.inter ? [[B('IGST @ ' + t.pct + '%'), Number(t.igst.toFixed(2))]] : [[B('CGST @ ' + t.pct / 2 + '%'), Number(t.cgst.toFixed(2))], [B('SGST @ ' + t.pct / 2 + '%'), Number(t.sgst.toFixed(2))]]),
    ...(t.insCharge ? [[B('Insurance charge 2%'), Number(t.insCharge.toFixed(2))]] : []),
    [B('NET AMOUNT (rounded)'), t.net],
  ]
  return { rows, widths }
}
