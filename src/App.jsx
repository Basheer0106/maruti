import { useEffect, useMemo, useState } from 'react'
import { DOCS } from './docs/Docs.jsx'
import {
  ACCESSORIES, DEFAULT_SETTINGS, DEFAULT_TERMS, JOB_TYPES, PAY_MODES, SERVICE_TYPES, STATUSES,
  billNet, calcBill, calcEstimate, dueOf, fmtDate, money, newJob, normalizeJob, num, paidOf, payStatus, stockMap, todayStr, uid,
} from './utils.js'
import { buildDemo } from './demo.js'
import { api, setUnauthorizedHandler } from './api.js'
import { setErrorHandler, useCollection, useInventory, useSettings, useUsers } from './useServerStore.js'
import { SHOW_APP, SHOW_LANDING, HOME_HREF, waLink } from './config.js'
import Landing from './Landing.jsx'
import { F, downloadCSV, downloadXlsx, emailOk, mobileOk, onlyDecimal, onlyDigits } from './ui.jsx'
import { downloadWorkbook } from './xlsxTemplate.js'
import Login from './Login.jsx'
import Inventory, { PurchaseModal, applyPurchase } from './Inventory.jsx'
import Expenses from './Expenses.jsx'
import Reports from './Reports.jsx'
import Enquiries from './Enquiries.jsx'
import UsersPage, { ChangePassword } from './Users.jsx'

/* ---------- small form helpers ---------- */
function Section({ title, children, right }) {
  return (
    <section className="card">
      <div className="card-h"><h3>{title}</h3>{right}</div>
      <div className="fgrid">{children}</div>
    </section>
  )
}

/* editable table of rows */
function RowsEditor({ rows, cols, onChange, blank, min = 0 }) {
  const set = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  return (
    <div className="rows">
      <table>
        <thead>
          <tr>
            <th>#</th>
            {cols.map((c) => <th key={c.k} style={{ width: c.w }}>{c.label}</th>)}
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="sn">{i + 1}</td>
              {cols.map((c) => (
                <td key={c.k}>
                  <input
                    value={r[c.k] ?? ''}
                    inputMode={c.num ? 'decimal' : undefined}
                    onChange={(e) => set(i, c.k, c.num ? onlyDecimal(e.target.value) : c.digits ? onlyDigits(e.target.value) : e.target.value)}
                    className={c.num ? 'num' : ''}
                    list={c.list}
                    maxLength={c.max}
                  />
                </td>
              ))}
              <td>
                {rows.length > min && (
                  <button className="x" title="Remove row" onClick={() => onChange(rows.filter((_, j) => j !== i))}>×</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="btn small" onClick={() => onChange([...rows, blank()])}>+ Add row</button>
    </div>
  )
}

/* ---------- Payments (UPI / cash, partial payments) ---------- */
function PayTag({ j }) {
  const st = payStatus(j)
  const cls = { Paid: 'Ready', Partial: 'Inprogress', Unpaid: 'Open', 'No bill': 'Delivered' }[st]
  return <span className={'tag ' + cls}>{st}{st === 'Partial' ? ' · ' + money(dueOf(j)).replace('.00', '') + ' due' : ''}</span>
}

function PaymentsCard({ job, setJob, canPay }) {
  const net = billNet(job)
  const paid = paidOf(job)
  const due = Math.max(0, net - paid)
  const today = todayStr()
  const [p, setP] = useState({ date: today, mode: 'Cash', amount: '', ref: '' })
  const amt = num(p.amount)
  const ok = amt > 0 && amt <= due + 0.5 && p.date && p.date <= today
  const add = () => {
    setJob((j) => ({ ...j, payments: [...(j.payments || []), { id: uid(), date: p.date, mode: p.mode, amount: String(amt), ref: p.ref }] }))
    setP({ ...p, amount: '', ref: '' })
  }
  return (
    <section className="card pay-card">
      <div className="card-h"><h3>Payments</h3><PayTag j={job} /></div>
      <div className="pay-sum">
        <div><span>Net bill</span><b>₹{money(net)}</b></div>
        <div><span>Paid</span><b className="okc">₹{money(paid)}</b></div>
        <div><span>Balance due</span><b className={due ? 'badc' : 'okc'}>₹{money(due)}</b></div>
      </div>
      {!net && <p className="hint">Add parts / labour first. Payments can be recorded once the bill has an amount.</p>}
      {canPay && net > 0 && due > 0 && (
        <div className="fgrid pay-form">
          <F label="Date" type="date" max={today} value={p.date} onChange={(v) => setP({ ...p, date: v })} />
          <F label="Mode" value={p.mode} onChange={(v) => setP({ ...p, mode: v })} options={PAY_MODES} />
          <label className="f"><span>Amount (₹)</span>
            <div className="inline">
              <input inputMode="decimal" value={p.amount} onChange={(e) => setP({ ...p, amount: onlyDecimal(e.target.value) })} placeholder={'max ' + money(due)} />
              <button type="button" className="btn small" onClick={() => setP({ ...p, amount: String(due) })}>Full</button>
            </div>
          </label>
          <F label={p.mode === 'UPI' ? 'UPI transaction ref' : 'Note'} span={2} value={p.ref} onChange={(v) => setP({ ...p, ref: v })} />
          <div className="f"><span>&nbsp;</span><button className="btn primary" disabled={!ok} onClick={add}>Add payment</button></div>
        </div>
      )}
      {amt > due + 0.5 && <p className="hint" style={{ color: '#b3141c' }}>Amount is more than the balance due.</p>}
      {(job.payments || []).length > 0 && (
        <table className="pay-list">
          <thead><tr><th>Date</th><th>Mode</th><th>Reference</th><th className="r">Amount</th><th></th></tr></thead>
          <tbody>
            {job.payments.map((x) => (
              <tr key={x.id}>
                <td>{fmtDate(x.date)}</td><td>{x.mode}</td><td>{x.ref}</td><td className="r">{money(num(x.amount))}</td>
                <td>{canPay && <button className="x" title="Remove payment" onClick={() => window.confirm('Remove this payment?') && setJob((j) => ({ ...j, payments: j.payments.filter((y) => y.id !== x.id) }))}>×</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

function PayModal({ job, canPay, onAdd, onRemove, onClose, onOpenInvoice }) {
  const net = billNet(job)
  const paid = paidOf(job)
  const due = Math.max(0, net - paid)
  const today = todayStr()
  const [p, setP] = useState({ date: today, mode: 'Cash', amount: '', ref: '' })
  const amt = num(p.amount)
  const ok = amt > 0 && amt <= due + 0.5 && p.date && p.date <= today
  const pct = net ? Math.min(100, Math.round((paid / net) * 100)) : 0
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ width: 'min(620px,100%)' }} onClick={(e) => e.stopPropagation()}>
        <h3>Payments – {cname(job)} <span className="sub">{job.vehicle.no} · {job.vehicle.service}</span></h3>
        {!net ? (
          <>
            <p className="hint">There is no amount for this job yet. Enter the parts / labour in the Invoice (or the Estimate) first, then record payments here.</p>
            <div className="modal-actions"><div className="spacer" /><button className="btn" onClick={onClose}>Close</button><button className="btn primary" onClick={onOpenInvoice}>Open invoice</button></div>
          </>
        ) : (
          <>
            <div className="pay-sum">
              <div><span>Total amount</span><b>₹{money(net)}</b></div>
              <div><span>Paid so far</span><b className="okc">₹{money(paid)}</b></div>
              <div><span>Still to pay</span><b className={due ? 'badc' : 'okc'}>₹{money(due)}</b></div>
            </div>
            <div className="pay-bar"><i style={{ width: pct + '%' }} /></div>
            <div className="hint" style={{ margin: '4px 0 10px' }}>{pct}% paid · <PayTag j={job} /></div>
            {canPay && due > 0 && (
              <div className="fgrid pay-form">
                <F label="Date" type="date" max={today} value={p.date} onChange={(v) => setP({ ...p, date: v })} />
                <F label="Paid by" value={p.mode} onChange={(v) => setP({ ...p, mode: v })} options={PAY_MODES} />
                <label className="f"><span>Amount received (₹)</span>
                  <div className="inline">
                    <input inputMode="decimal" autoFocus value={p.amount} onChange={(e) => setP({ ...p, amount: onlyDecimal(e.target.value) })} placeholder={'up to ' + money(due)} />
                    <button type="button" className="btn small" onClick={() => setP({ ...p, amount: String(due) })}>Remaining</button>
                  </div>
                </label>
                <F label={p.mode === 'UPI' ? 'UPI transaction ref' : 'Note'} span={3} value={p.ref} onChange={(v) => setP({ ...p, ref: v })} />
              </div>
            )}
            {amt > due + 0.5 && <p className="hint" style={{ color: '#b3141c' }}>That is more than the remaining ₹{money(due)}.</p>}
            {amt > 0 && amt <= due + 0.5 && <p className="hint">After this payment: paid ₹{money(paid + amt)}, remaining ₹{money(Math.max(0, due - amt))}.</p>}
            {(job.payments || []).length > 0 && (
              <table className="pay-list">
                <thead><tr><th>#</th><th>Date</th><th>Mode</th><th>Reference</th><th className="r">Amount</th><th></th></tr></thead>
                <tbody>
                  {job.payments.map((x, i) => (
                    <tr key={x.id}><td>{i + 1}</td><td>{fmtDate(x.date)}</td><td>{x.mode}</td><td>{x.ref}</td><td className="r">{money(num(x.amount))}</td>
                      <td>{canPay && <button className="x" title="Remove payment" onClick={() => window.confirm('Remove this payment?') && onRemove(x.id)}>×</button>}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="modal-actions">
              <div className="spacer" />
              <button className="btn" onClick={onClose}>Close</button>
              {canPay && due > 0 && <button className="btn primary" disabled={!ok} onClick={() => { onAdd({ id: uid(), date: p.date, mode: p.mode, amount: String(amt), ref: p.ref }); setP({ ...p, amount: '', ref: '' }) }}>Add payment</button>}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/* ---------- Inventory search on the invoice + stock-shortage pop-up ---------- */
const availChip = (n, unit) => (
  <span className={'stock ' + (n > 0 ? 'okk' : n === 0 ? 'low' : 'out')}>{n > 0 ? `Avail · ${n} ${unit === 'Nos' ? 'pcs' : unit}` : n === 0 ? '0 · Out' : `${n} · Short`}</span>
)

function InvPicker({ inv, stock, onAdd }) {
  const [q, setQ] = useState('')
  const s = q.trim().toLowerCase()
  const list = s ? inv.items.filter((i) => [i.name, i.code, i.partNo, i.hsn].join(' ').toLowerCase().includes(s)).slice(0, 8) : []
  return (
    <div className="picker">
      <label className="f"><span>Search inventory – type the part name (e.g. tyre) or item no</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type to search items in stock…" />
      </label>
      {s && (
        <div className="pick-list">
          {list.map((i) => (
            <div className="pick-row" key={i.id}>
              <div className="pk-name"><b>{i.name}</b><span className="sub">{i.code}{i.partNo ? ' · ' + i.partNo : ''}</span></div>
              {availChip(stock[i.id]?.stock ?? 0, i.unit)}
              <div className="pk-price">₹{money(num(i.sellPrice))}</div>
              <button className="btn small primary" onClick={() => { onAdd(i); setQ('') }}>Add</button>
            </div>
          ))}
          {!list.length && <div className="hint" style={{ padding: 10 }}>No item matches “{q}”. Add it in Inventory first.</div>}
        </div>
      )}
    </div>
  )
}

function ShortageModal({ info, onOk, onAddStock, onClose }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ width: 'min(520px,100%)' }} onClick={(e) => e.stopPropagation()}>
        <h3>Not enough stock</h3>
        {info.lines.map((l) => (
          <p key={l.id} className="short-line">
            <b>{l.name}</b> – only <b>{l.available}</b> available{l.need ? `, this bill needs ${l.need}` : ''}.<br />
            If you continue, the inventory will go to <b className="badc">{l.after}</b>.
          </p>
        ))}
        <p>Is this OK? Press <b>OK</b> to continue anyway, or <b>Add stock</b> to enter a new purchase first.</p>
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Cancel</button>
          <div className="spacer" />
          <button className="btn" onClick={() => onAddStock(info.lines[0].id)}>+ Add stock</button>
          <button className="btn primary" onClick={onOk}>OK, continue</button>
        </div>
      </div>
    </div>
  )
}

const waNumber = (phone) => '91' + String(phone || '').replace(/\D/g, '').slice(-10)
function waText(job, shop, page) {
  const c = job.customer
  const net = billNet(job)
  const name = [c.title, c.name].filter(Boolean).join(' ')
  if (page === 'invoice' && net) {
    const due = dueOf(job)
    return `Hello ${name}, thank you for choosing ${shop.shopName}.\nInvoice ${job.bill.invoiceNo} for ${job.vehicle.no}: Amount Rs ${money(net)}, Paid Rs ${money(paidOf(job))}, Balance Rs ${money(due)}.\nFor queries call ${shop.phone}.`
  }
  if (page === 'estimate') return `Hello ${name}, estimate ${job.estimate.no} for ${job.vehicle.no} from ${shop.shopName}: Rs ${money(calcEstimate(job.estimate).net)}.\nPlease confirm to start the work.`
  return `Hello ${name}, update on your vehicle ${job.vehicle.no} from ${shop.shopName}: status is ${job.status}.\nFor queries call ${shop.phone}.`
}

/* ---------- Editor ---------- */
const TABS = ['Customer & Vehicle', 'Inventory Slip', 'Estimate', 'Job Card', 'Bill Items (Proforma / Invoice)']
const TAB_DOC = ['slip', 'slip', 'estimate', 'jobcard', 'invoice']

// The estimate turned into bill rows: priced items become parts, R&R / tinkering / painting amounts become labour lines.
const estimateToBill = (est) => {
  const parts = [], labour = []
  ;(est.items || []).filter((i) => i.name && i.name.trim()).forEach((i) => {
    const hasLabour = ['rr', 'tink', 'paint'].some((k) => num(i[k]))
    if (num(i.price) || !hasLabour) parts.push({ desc: i.name, hsn: '', qty: i.qty || '1', rate: i.price || '', itemId: '' })
    ;[['rr', 'R&R'], ['tink', 'Tinkering'], ['paint', 'Painting']].forEach(([k, label]) => { if (num(i[k])) labour.push({ desc: `${i.name} – ${label}`, hsn: '', amount: i[k] }) })
  })
  return { parts, labour }
}

function Editor({ toast, job, setJob, shop, onBack, backLabel, onPrint, onPdf, onWhatsApp, page, jobs, onSwitch, onGo, inv, stock, canPay, users, onAddStock }) {
  const [short, setShort] = useState(null)
  const doc = page
  const linkItems = (rows) => rows.map((r) => {
    const it = inv.items.find((i) => i.name.toLowerCase() === String(r.desc || '').trim().toLowerCase())
    if (it && r.itemId !== it.id) return { ...r, itemId: it.id, hsn: r.hsn || it.hsn, rate: r.rate || it.sellPrice }
    if (!it && r.itemId) return { ...r, itemId: '' }
    return r
  })
  const idx = DOCS.findIndex((d) => d.key === page)
  const prev = DOCS[idx - 1], next = DOCS[idx + 1]
  // job card -> pre-invoice / invoice: an empty bill fills itself from the estimate (parts also link to inventory, so stock goes down)
  useEffect(() => {
    if (page !== 'proforma' && page !== 'invoice') return
    const bl = job.bill
    if (bl.parts.some((r) => r.desc) || bl.labour.some((r) => r.desc || r.amount)) return
    const f = estimateToBill(job.estimate)
    if (!f.parts.length && !f.labour.length) return
    setJob((j) => {
      if (j.bill.parts.some((r) => r.desc) || j.bill.labour.some((r) => r.desc || r.amount)) return j
      const padTo = (rows, n, blank) => [...rows, ...Array.from({ length: Math.max(0, n - rows.length) }, blank)]
      return { ...j, bill: { ...j.bill, parts: padTo(linkItems(f.parts), 12, () => ({ desc: '', hsn: '', qty: '', rate: '', itemId: '' })), labour: padTo(f.labour, 6, () => ({ desc: '', hsn: '', amount: '' })) } }
    })
    toast('Bill filled from the estimate')
    // eslint-disable-next-line
  }, [page, job.id])
  const onName = (x) => {
    const name = x.toUpperCase()
    const m = jobs.find((j) => j.id !== job.id && j.customer.name === name && name)
    setJob((j) => ({ ...j, customer: m && !j.customer.address ? { ...m.customer } : { ...j.customer, name } }))
  }
  const upd = (path) => (val) =>
    setJob((j) => {
      const next = { ...j }
      let o = next
      for (let i = 0; i < path.length - 1; i++) { o[path[i]] = { ...o[path[i]] }; o = o[path[i]] }
      o[path[path.length - 1]] = val
      return next
    })
  const { customer: c, vehicle: v, slip, estimate: e, jobcard: jc, bill: b } = job
  const DocC = DOCS.find((d) => d.key === doc).C
  const addItem = (it) => {
    const cur = stock[it.id]?.stock ?? 0
    const proceed = () => {
      const rows = [...b.parts]
      const at = rows.findIndex((r) => r.itemId === it.id)
      if (at >= 0) rows[at] = { ...rows[at], qty: String(num(rows[at].qty) + 1) }
      else {
        const free = rows.findIndex((r) => !r.desc && !r.rate && !r.qty)
        const row = { desc: it.name, hsn: it.hsn || '', qty: '1', rate: String(it.sellPrice || ''), itemId: it.id }
        if (free >= 0) rows[free] = row; else rows.push(row)
      }
      upd(['bill', 'parts'])(rows)
      setShort(null)
    }
    if (cur - 1 < 0) setShort({ lines: [{ id: it.id, name: it.name, available: cur, after: cur - 1 }], proceed })
    else proceed()
  }
  const tryPrint = (mode) => onPrint(mode)
  const est = calcEstimate(e)
  const bill = calcBill(b)

  return (
    <div className="editor">
      <datalist id="job-types">{JOB_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
      <datalist id="inv-items">{inv.items.map((i) => <option key={i.id} value={i.name}>{i.partNo}</option>)}</datalist>
      {short && <ShortageModal info={short} onClose={() => setShort(null)} onOk={short.proceed} onAddStock={(id) => { setShort(null); onAddStock(id) }} />}
      <div className="ed-left">
        <div className="topbar">
          <button className="btn" onClick={onBack}>← {backLabel}</button>
          <label className="f"><span>Customer / job</span>
            <select value={job.id} onChange={(e) => onSwitch(e.target.value)}>
              {jobs.map((j) => <option key={j.id} value={j.id}>{(j.customer.name || 'unnamed') + ' — ' + (j.vehicle.no || 'no vehicle')}</option>)}
            </select>
          </label>
          <div className="spacer" />
          <F label="Status" value={job.status} onChange={upd(['status'])} options={STATUSES} />
        </div>

        {page === 'slip' && (
          <>
            <Section title="Customer details">
              <F label="Title" value={c.title} onChange={upd(['customer', 'title'])} options={['Mr', 'Mrs', 'Ms', 'M/s', 'Dr']} />
              <label className="f span2"><span>Name <i className="hint">(pick an existing customer to auto-fill)</i></span>
                <input list="cust-names" maxLength={60} value={c.name} onChange={(e) => onName(e.target.value)} placeholder="Customer name" />
                <datalist id="cust-names">{[...new Set(jobs.map((j) => j.customer.name).filter(Boolean))].map((n) => <option key={n} value={n} />)}</datalist>
              </label>
              <F label="Mobile No" digits maxLength={10} error={c.phone && !mobileOk(c.phone) ? 'Enter a 10-digit mobile number' : ''} value={c.phone} onChange={upd(['customer', 'phone'])} />
              <F label="Address" maxLength={200} span={3} type="area" value={c.address} onChange={upd(['customer', 'address'])} />
              <F label="Pincode" digits maxLength={6} value={c.pincode} onChange={upd(['customer', 'pincode'])} />
              <F label="State & Code (other state = IGST)" maxLength={40} value={c.state} onChange={upd(['customer', 'state'])} />
              <F label="Email" maxLength={80} error={!emailOk(c.email) ? 'Enter a valid email' : ''} value={c.email} onChange={upd(['customer', 'email'])} />
              <F label="Customer GSTIN" maxLength={15} value={c.gstin} onChange={upd(['customer', 'gstin'])} />
            </Section>
            <Section title="Vehicle details">
              <F label="Vehicle No" maxLength={12} value={v.no} onChange={(x) => upd(['vehicle', 'no'])(x.toUpperCase())} />
              <F label="Chassis / VIN No" maxLength={20} span={2} value={v.chassis} onChange={(x) => upd(['vehicle', 'chassis'])(x.toUpperCase())} />
              <F label="Make & Model" maxLength={40} value={v.model} onChange={upd(['vehicle', 'model'])} />
              <F label="Year" digits maxLength={4} value={v.year} onChange={upd(['vehicle', 'year'])} />
              <F label="Kilometer" digits value={v.km} onChange={upd(['vehicle', 'km'])} />
              <F label="Colour" maxLength={20} value={v.colour} onChange={upd(['vehicle', 'colour'])} />
              <F label="Service Type" value={v.service} onChange={upd(['vehicle', 'service'])} options={[...new Set([v.service, ...SERVICE_TYPES].filter(Boolean))]} />
            </Section>
          </>
        )}

        {page === 'slip' && (
          <>
            <Section title="Intake">
              <F label="Slip No" maxLength={30} value={slip.no} onChange={upd(['slip', 'no'])} />
              <F label="Vehicle in – date & time" type="datetime-local" value={slip.inDate} onChange={upd(['slip', 'inDate'])} />
            </Section>
            <section className="card">
              <div className="card-h"><h3>Accessories in vehicle</h3></div>
              <div className="checks">
                {ACCESSORIES.map((a) => (
                  <label key={a}>
                    <input type="checkbox" checked={!!slip.accessories[a]} onChange={(ev) => upd(['slip', 'accessories'])({ ...slip.accessories, [a]: ev.target.checked })} />
                    {a}
                  </label>
                ))}
              </div>
            </section>
            <section className="card">
              <div className="card-h"><h3>Customer voice / demand repair</h3></div>
              <RowsEditor rows={slip.voice.map((t) => ({ t }))} cols={[{ k: 't', label: 'Complaint / work requested (pick from list or type)', max: 100, list: 'job-types' }]}
                onChange={(r) => upd(['slip', 'voice'])(r.map((x) => x.t))} blank={() => ({ t: '' })} />
            </section>
            <section className="card">
              <div className="card-h"><h3>Parts (slip)</h3></div>
              <RowsEditor rows={slip.parts} cols={[{ k: 'desc', label: 'Part', max: 100 }, { k: 'amount', label: 'Amount', w: 110, num: true }]}
                onChange={upd(['slip', 'parts'])} blank={() => ({ desc: '', amount: '' })} />
            </section>
            <section className="card">
              <div className="card-h"><h3>Labour (slip)</h3></div>
              <RowsEditor rows={slip.labour} cols={[{ k: 'desc', label: 'Labour', max: 100 }, { k: 'amount', label: 'Amount', w: 110, num: true }]}
                onChange={upd(['slip', 'labour'])} blank={() => ({ desc: '', amount: '' })} />
            </section>
          </>
        )}

        {page === 'estimate' && (
          <>
            <Section title="Estimate">
              <F label="Estimate No" maxLength={30} value={e.no} onChange={upd(['estimate', 'no'])} />
              <F label="Estimate Date" type="date" value={e.date} onChange={upd(['estimate', 'date'])} />
              <F label="Labour Tax %" type="number" value={e.taxPct} onChange={upd(['estimate', 'taxPct'])} />
              <F label="Note" maxLength={300} span={3} type="area" value={e.note} onChange={upd(['estimate', 'note'])} />
            </Section>
            <section className="card">
              <div className="card-h"><h3>Quotation items</h3><span className="hint">Price × Qty goes to Parts; R&amp;R, Tink, Paint are labour</span></div>
              <RowsEditor rows={e.items} onChange={upd(['estimate', 'items'])} blank={() => ({ name: '', qty: '', price: '', rr: '', tink: '', paint: '' })}
                cols={[{ k: 'name', label: 'Parts name', max: 100 }, { k: 'qty', label: 'Qty', w: 56, num: true }, { k: 'price', label: 'Price', w: 90, num: true }, { k: 'rr', label: 'R&R', w: 80, num: true }, { k: 'tink', label: 'Tink', w: 80, num: true }, { k: 'paint', label: 'Paint', w: 80, num: true }]} />
              <div className="totals">Parts ₹{money(est.parts)} · Labour ₹{money(est.labour)} · <b>Net ₹{money(est.net)}</b></div>
            </section>
          </>
        )}

        {page === 'jobcard' && (
          <Section title="Job card">
            <F label="JC Number" maxLength={30} value={jc.no} onChange={upd(['jobcard', 'no'])} />
            <F label="JC Date & Time" type="datetime-local" value={jc.date} onChange={upd(['jobcard', 'date'])} />
            <F label="Delivery promise date" type="date" value={jc.promiseDate} onChange={upd(['jobcard', 'promiseDate'])} />
            <F label="Technician name" maxLength={60} span={3} value={jc.technician} onChange={upd(['jobcard', 'technician'])} />
            <F label="Service" maxLength={30} value={jc.process.service} onChange={upd(['jobcard', 'process', 'service'])} />
            <F label="Road test" maxLength={30} value={jc.process.roadTest} onChange={upd(['jobcard', 'process', 'roadTest'])} />
            <F label="Washing" maxLength={30} value={jc.process.washing} onChange={upd(['jobcard', 'process', 'washing'])} />
            <F label="Final inspection" maxLength={30} value={jc.process.finalInspection} onChange={upd(['jobcard', 'process', 'finalInspection'])} />
            <F label="Remark & note" maxLength={300} span={3} type="area" value={jc.remark} onChange={upd(['jobcard', 'remark'])} />
          </Section>
        )}

        {(page === 'proforma' || page === 'invoice') && (
          <>
            <Section title={page === 'invoice' ? 'Invoice details' : 'Pre-invoice details'}>
              {page === 'invoice' ? <F label="Invoice No" maxLength={30} value={b.invoiceNo} onChange={upd(['bill', 'invoiceNo'])} /> : <F label="Pre-invoice No" maxLength={30} value={b.preNo} onChange={upd(['bill', 'preNo'])} />}
              <F label="Invoice date & time" type="datetime-local" value={b.invoiceDate} onChange={upd(['bill', 'invoiceDate'])} />
              <F label="GST / Tax % (total)" type="number" value={b.taxPct} onChange={upd(['bill', 'taxPct'])} placeholder="e.g. 18 (split CGST+SGST)" />
              <F label="Insurance name" maxLength={60} value={b.insurance} onChange={upd(['bill', 'insurance'])} />
              <F label="INS" maxLength={40} value={b.ins} onChange={upd(['bill', 'ins'])} />
              <F label="Insurance email" maxLength={80} value={b.insEmail} onChange={upd(['bill', 'insEmail'])} />
              <F label="PAN card" maxLength={10} value={b.pan} onChange={upd(['bill', 'pan'])} />
              <F label="Billed by (staff)" value={job.soldBy} onChange={(v) => setJob((j) => ({ ...j, soldBy: v, soldById: (users.find((u) => u.name === v) || {}).id || '' }))} options={['', ...users.filter((u) => u.active).map((u) => u.name)]} />
              <label className="f span2 chk"><span>Price type</span>
                <div className="chk-row"><input type="checkbox" checked={!!b.gstInclusive} onChange={(ev) => upd(['bill', 'gstInclusive'])(ev.target.checked)} /> Prices I type already include GST (GST is taken out of them)</div>
              </label>
              <label className="f span3 chk"><span>Insurance vehicle</span>
                <div className="chk-row"><input type="checkbox" checked={!!b.isInsurance} onChange={(ev) => upd(['bill', 'isInsurance'])(ev.target.checked)} /> Add 2% extra charge for insurance vehicles</div>
              </label>
              <F label="Discount on parts" type="number" value={b.discountParts} onChange={upd(['bill', 'discountParts'])} />
              <F label="Discount on labour" type="number" value={b.discountLabour} onChange={upd(['bill', 'discountLabour'])} />
              <F label="Remarks / Note" maxLength={300} span={3} type="area" value={b.remarks} onChange={upd(['bill', 'remarks'])} />
            </Section>
            <section className="card">
              <div className="card-h">
                <h3>Parts</h3>
                <button className="btn small" onClick={() => {
                  const f = estimateToBill(e)
                  const has = (rows, d) => rows.some((r) => String(r.desc || '').trim().toLowerCase() === d.toLowerCase())
                  upd(['bill', 'parts'])(linkItems([...b.parts.filter((p) => p.desc), ...f.parts.filter((p) => !has(b.parts, p.desc))]))
                  upd(['bill', 'labour'])([...b.labour.filter((r) => r.desc || r.amount), ...f.labour.filter((r) => !has(b.labour, r.desc))])
                }}>
                  Copy from estimate
                </button>
              </div>
              <InvPicker inv={inv} stock={stock} onAdd={addItem} />
              <RowsEditor rows={b.parts} onChange={(rows) => upd(['bill', 'parts'])(linkItems(rows))} blank={() => ({ desc: '', hsn: '', qty: '', rate: '', itemId: '' })}
                cols={[{ k: 'desc', label: 'Description & part no (pick from inventory)', list: 'inv-items', max: 100 }, { k: 'hsn', label: 'HSN/SAC', w: 90, digits: true, max: 8 }, { k: 'qty', label: 'Qty', w: 56, num: true }, { k: 'rate', label: 'Rate', w: 90, num: true }]} />
              <div className="hint">Parts picked from inventory reduce stock automatically.</div>
              {b.parts.filter((r) => r.itemId && (stock[r.itemId]?.stock ?? 0) < 0).map((r, k) => (
                <div key={k} className="warn-line">Stock warning: {r.desc} – only {(stock[r.itemId].stock + num(r.qty))} in stock, bill needs {r.qty}.</div>
              ))}
            </section>
            <section className="card">
              <div className="card-h"><h3>Labour</h3></div>
              <RowsEditor rows={b.labour} onChange={upd(['bill', 'labour'])} blank={() => ({ desc: '', hsn: '', amount: '' })}
                cols={[{ k: 'desc', label: 'Description', max: 100 }, { k: 'hsn', label: 'HSN/SAC', w: 90, digits: true, max: 8 }, { k: 'amount', label: 'Labour charges', w: 110, num: true }]} />
              <div className="totals">Parts ₹{money(bill.partsTotal)} · Labour ₹{money(bill.labourTotal)} · <b>Net bill ₹{money(bill.net)}</b></div>
            </section>
            {page === 'invoice' && <PaymentsCard job={job} setJob={setJob} canPay={canPay} />}
          </>
        )}
        <div className="stepper">
          {prev ? <button className="btn" onClick={() => onGo(prev.key)}>← {prev.sheet}</button> : <span />}
          {next ? <button className="btn primary" onClick={() => onGo(next.key)}>{next.sheet} →</button> : <button className="btn primary" onClick={onBack}>Done – back to {backLabel}</button>}
        </div>
      </div>

      <div className="ed-right">
        <div className="pv-actions">
          <button className="btn primary" onClick={() => tryPrint(doc)}>Print / Save as PDF (A4)</button>
          <button className="btn" onClick={() => tryPrint('all')}>Print / PDF all 5</button>
          <button className="btn" onClick={() => onPdf(doc)}>{doc === 'invoice' ? 'Download PDF' : 'Download Excel'}</button>
          <button className="btn wa-btn" onClick={() => onWhatsApp(doc)}>Send PDF on WhatsApp</button>
          <span className="saved">Saved automatically</span>
        </div>
        <div className="pv-scroll">
          <div className="pv"><DocC job={job} shop={shop} /></div>
        </div>
      </div>
    </div>
  )
}

/* ---------- Customers list ---------- */
function Customers({ jobs, onOpen, onNew, onNewVisit, onDelete, onStatus, onPay }) {
  const [q, setQ] = useState('')
  const [st, setSt] = useState('All')
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return jobs
      .filter((j) => (st === 'All' ? true : j.status === st))
      .filter((j) => !s || [j.customer.name, j.customer.phone, j.vehicle.no, j.vehicle.model, j.jobcard.no, j.slip.no, j.bill.preNo, j.bill.invoiceNo].join(' ').toLowerCase().includes(s))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  }, [jobs, q, st])

  const counts = STATUSES.reduce((a, s) => ({ ...a, [s]: jobs.filter((j) => j.status === s).length }), {})
  const billed = jobs.reduce((t, j) => t + (calcBill(j.bill).net || calcEstimate(j.estimate).net), 0)
  const customers = new Set(jobs.map((j) => (j.customer.phone || j.customer.name))).size
  return (
    <div className="page">
      <div className="topbar">
        <h2>All Jobs</h2>
        <div className="spacer" />
        <input className="search" placeholder=" Search name, phone, vehicle no, JC no…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn" onClick={() => downloadCSV('all-jobs.csv', ['Date', 'Customer', 'Phone', 'Address', 'Vehicle no', 'Model', 'Service', 'JC no', 'Invoice no', 'Amount', 'Paid', 'Balance', 'Status', 'Billed by'],
          list.map((j) => [String(j.createdAt || '').slice(0, 10), j.customer.name, j.customer.phone, j.customer.address, j.vehicle.no, j.vehicle.model, j.vehicle.service, j.jobcard.no, j.bill.invoiceNo, billNet(j), paidOf(j), dueOf(j), j.status, j.soldBy]))}>Download CSV</button>
        <button className="btn primary" onClick={onNew}>+ New customer / job</button>
      </div>
      <div className="stats">
        <div className="stat"><b>{customers}</b><span>Customers</span></div>
        <div className="stat"><b>{jobs.length}</b><span>Total jobs</span></div>
        <div className="stat warn"><b>{counts['Open'] + counts['In progress']}</b><span>Work in progress</span></div>
        <div className="stat ok"><b>{counts['Ready']}</b><span>Ready for delivery</span></div>
        <div className="stat"><b>₹{money(billed).replace('.00', '')}</b><span>Total billed</span></div>
      </div>
      <div className="chips">
        {['All', ...STATUSES].map((s) => (
          <button key={s} className={st === s ? 'on' : ''} onClick={() => setSt(s)}>{s} <em>{s === 'All' ? jobs.length : counts[s]}</em></button>
        ))}
      </div>
      <div className="card tbl">
        <table>
          <thead>
            <tr>
              <th>Date</th><th>Customer</th><th>Phone</th><th>Vehicle No</th><th>Make &amp; Model</th>
              <th>Service</th><th>JC No</th><th className="r">Amount</th><th className="r">Paid</th><th className="r">Balance</th><th>Status</th><th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((j) => (
              <tr key={j.id}>
                <td>{fmtDate(j.createdAt)}</td>
                <td><b>{[j.customer.title, j.customer.name].filter(Boolean).join(' ') || '— unnamed —'}</b><div className="sub">{j.customer.address}</div></td>
                <td className="nw">{j.customer.phone}</td>
                <td className="nw">{j.vehicle.no}</td>
                <td className="nw">{j.vehicle.model} {j.vehicle.year}</td>
                <td className="nw">{j.vehicle.service}</td>
                <td className="nw">{j.jobcard.no}</td>
                <td className="r">{money(calcBill(j.bill).net || calcEstimate(j.estimate).net, true)}</td>
                <td className="r okc">{paidOf(j) ? money(paidOf(j)) : <span className="sub">—</span>}</td>
                <td className="r">{billNet(j) ? <b className={dueOf(j) ? 'badc' : 'okc'}>{money(dueOf(j))}</b> : <span className="sub">—</span>}</td>
                <td><select className={'tag-sel ' + j.status.replace(/\s/g, '')} value={j.status} onChange={(e) => onStatus(j.id, e.target.value)}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select></td>
                <td className="acts">
                  <button className="btn small primary" onClick={() => onOpen(j.id)}>Open / Print</button>
                  <button className="btn small" onClick={() => onPay(j.id)}>Payment</button>
                  <button className="btn small" title="Same customer & vehicle, new job card" onClick={() => onNewVisit(j)}>New visit</button>
                  <button className="btn small danger" onClick={() => onDelete(j)}>Delete</button>
                </td>
              </tr>
            ))}
            {!list.length && (
              <tr><td colSpan="12" className="empty">{jobs.length ? 'No jobs match your search.' : 'No customers yet. Click “+ New customer / job” to start, or load demo data in Settings.'}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ---------- Settings ---------- */
function Settings({ shop, setShop, jobs, setJobs, inv, setInv, expenses, setExpenses, toast, onLoadDemo }) {
  const set = (k) => (v) => setShop({ ...shop, [k]: v })
  const setC = (k) => (v) => setShop({ ...shop, counters: { ...shop.counters, [k]: Number(v) || 0 } })
  const setBank = (k) => (v) => setShop({ ...shop, bank: { ...shop.bank, [k]: v } })
  const exportData = async () => {
    try {
      const data = await api.backup()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `maruthi-motors-backup-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
    } catch (e) { toast(e.message) }
  }
  const importData = (file) => {
    const r = new FileReader()
    r.onload = async () => {
      let d
      try { d = JSON.parse(r.result); if (!Array.isArray(d.jobs)) throw new Error() } catch { alert('Not a valid backup file.'); return }
      if (!window.confirm(`Replace ALL current data with ${d.jobs.length} jobs from this backup?`)) return
      try { await api.restore(d); window.location.reload() } catch (e) { toast(e.message) }
    }
    r.readAsText(file)
  }
  return (
    <div className="page narrow">
      <h2>Shop settings</h2>
      <Section title="Header printed on every document">
        <F label="Shop name" maxLength={60} span={3} value={shop.shopName} onChange={set('shopName')} />
        <F label="Tagline" maxLength={100} span={3} value={shop.tagline} onChange={set('tagline')} />
        <F label="Address" maxLength={200} span={3} value={shop.address} onChange={set('address')} />
        <F label="Phone(s)" maxLength={40} value={shop.phone} onChange={set('phone')} />
        <F label="Email" maxLength={80} value={shop.email} onChange={set('email')} />
        <F label="Shop GSTIN" maxLength={15} value={shop.gstin} onChange={set('gstin')} />
      </Section>
      <Section title="Bank details (printed on every invoice)">
        <F label="Account name" maxLength={60} value={shop.bank?.accountName} onChange={setBank('accountName')} />
        <F label="Bank" maxLength={60} value={shop.bank?.bankName} onChange={setBank('bankName')} />
        <F label="Branch" maxLength={60} value={shop.bank?.branch} onChange={setBank('branch')} />
        <F label="Account no" maxLength={20} digits value={shop.bank?.accountNo} onChange={setBank('accountNo')} />
        <F label="Account type" maxLength={30} value={shop.bank?.accountType} onChange={setBank('accountType')} />
        <F label="IFSC code" maxLength={11} value={shop.bank?.ifsc} onChange={setBank('ifsc')} />
        <F label="UPI ID (makes the scan-to-pay QR code on invoices)" maxLength={60} span={3} value={shop.bank?.upiId} onChange={setBank('upiId')} placeholder="e.g. maruthimotors@cub" />
      </Section>
      <div className="terms-ta">
        <Section title="Terms & conditions (printed on every document, one per line)">
          <F label="Terms" maxLength={2000} span={3} type="area" value={shop.terms ?? DEFAULT_TERMS} onChange={set('terms')} />
          <div className="span3"><button className="btn small" onClick={() => set('terms')(DEFAULT_TERMS)}>Reset to default terms</button></div>
        </Section>
      </div>
      <Section title="Next numbers (auto-used for the next new job)">
        <F label="Estimate no. counter" digits value={shop.counters.es} onChange={setC('es')} />
        <F label="Job card no. counter" digits value={shop.counters.jc} onChange={setC('jc')} />
        <F label="Invoice no. counter" digits value={shop.counters.inv} onChange={setC('inv')} />
        <F label="Pre-invoice no. counter" digits value={shop.counters.pi} onChange={setC('pi')} />
        <F label="Inventory slip no. counter" digits value={shop.counters.sl} onChange={setC('sl')} />
      </Section>
      <Section title="Demo data">
        <div className="span3 row-gap">
          <button className="btn" onClick={onLoadDemo}>Load demo customers</button>
          <button className="btn danger" onClick={() => window.confirm('Delete ALL customers and jobs? Download a backup first if needed.') && (setJobs([]), toast('All records deleted'))}>Delete all records</button>
          <span className="hint">Demo data is only for trying the app out.</span>
        </div>
      </Section>
      <BackupPanel toast={toast} exportData={exportData} importData={importData} />
    </div>
  )
}

/* ---------- Database backups (Settings) ---------- */
function BackupPanel({ toast, exportData, importData }) {
  const [list, setList] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = () => api.backups().then(setList).catch(() => setList([]))
  useEffect(() => { load() }, [])
  const now = async () => { setBusy(true); try { const b = await api.createBackupNow(); toast('Backup saved: ' + b.name); await load() } catch (e) { toast(e.message) } setBusy(false) }
  const del = async (n) => { if (!window.confirm('Delete backup ' + n + '?')) return; try { await api.deleteBackupFile(n); await load() } catch (e) { toast(e.message) } }
  const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB')
  const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  return (
    <section className="card">
      <div className="card-h"><h3>Backup of the database</h3></div>
      <p className="hint">The server saves a full copy of the database by itself once a day (the last 30 are kept). You can also make one now and download any copy to keep it somewhere safe.</p>
      <div className="row-gap" style={{ margin: '10px 0' }}>
        <button className="btn primary" disabled={busy} onClick={now}>{busy ? 'Saving…' : 'Backup now'}</button>
        <button className="btn" onClick={exportData}>Download as JSON</button>
        <label className="btn">Restore from JSON<input type="file" accept=".json" hidden onChange={(e) => e.target.files[0] && importData(e.target.files[0])} /></label>
      </div>
      <div className="tbl">
        <table>
          <thead><tr><th>Saved on</th><th>File</th><th>Type</th><th className="r">Size</th><th></th></tr></thead>
          <tbody>
            {(list || []).map((b) => (
              <tr key={b.name}>
                <td className="nw">{when(b.createdAt)}</td><td className="sub">{b.name}</td><td>{b.kind}</td><td className="r">{kb(b.size)}</td>
                <td className="acts"><a className="btn small primary" href={'/api/backups/' + b.name}>Download</a><button className="btn small danger" onClick={() => del(b.name)}>Delete</button></td>
              </tr>
            ))}
            {list && !list.length && <tr><td colSpan="5" className="empty">No backups yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="hint" style={{ marginTop: 8 }}>To put a database backup back: stop the server, run <b>npm run restore -- file-name</b>, then start it again (the old database is kept next to it as “.before-restore”).</p>
    </section>
  )
}

/* ---------- Customer master ---------- */

function CustomerForm({ value, onChange }) {
  const c = value
  const u = (k) => (v) => onChange({ ...c, [k]: v })
  return (
    <>
      <F label="Title" value={c.title} onChange={u('title')} options={['Mr', 'Mrs', 'Ms', 'M/s', 'Dr']} />
      <F label="Name" maxLength={60} span={2} value={c.name} onChange={(x) => u('name')(x.toUpperCase())} />
      <F label="Mobile No" digits maxLength={10} error={c.phone && !mobileOk(c.phone) ? 'Enter a 10-digit mobile number' : ''} value={c.phone} onChange={u('phone')} />
      <F label="Email" maxLength={80} span={2} error={!emailOk(c.email) ? 'Enter a valid email' : ''} value={c.email} onChange={u('email')} />
      <F label="Address" maxLength={200} span={3} type="area" value={c.address} onChange={u('address')} />
      <F label="Pincode" digits maxLength={6} value={c.pincode} onChange={u('pincode')} />
      <F label="State & Code (other state = IGST)" maxLength={40} value={c.state} onChange={u('state')} />
      <F label="GSTIN" maxLength={15} value={c.gstin} onChange={u('gstin')} />
    </>
  )
}

function VehicleForm({ value, onChange }) {
  const v = value
  const u = (k) => (x) => onChange({ ...v, [k]: x })
  return (
    <>
      <F label="Vehicle No" maxLength={12} value={v.no} onChange={(x) => u('no')(x.toUpperCase())} />
      <F label="Chassis / VIN No" maxLength={20} span={2} value={v.chassis} onChange={(x) => u('chassis')(x.toUpperCase())} />
      <F label="Make & Model" maxLength={40} value={v.model} onChange={u('model')} />
      <F label="Year" digits maxLength={4} value={v.year} onChange={u('year')} />
      <F label="Kilometer" digits value={v.km} onChange={u('km')} />
      <F label="Colour" maxLength={20} value={v.colour} onChange={u('colour')} />
      <F label="Service Type" value={v.service} onChange={u('service')} options={[...new Set([v.service, ...SERVICE_TYPES].filter(Boolean))]} />
    </>
  )
}

function AddCustomer({ base, onSave, onCancel }) {
  const blank = newJob(DEFAULT_SETTINGS)
  const [c, setC] = useState(base?.customer || blank.customer)
  const [v, setV] = useState(base?.vehicle || blank.vehicle)
  const ok = c.name.trim() && mobileOk(c.phone) && emailOk(c.email)
  return (
    <div className="modal-bg" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{base ? 'New vehicle / job for ' + base.customer.name : 'Add new customer'}</h3>
        {!base?.customer && <p className="hint">Fill the customer and the vehicle that came in. A job (inventory slip, estimate, job card, invoice) is created automatically.</p>}
        <div className="fgrid">
          {!base?.customer && <CustomerForm value={c} onChange={setC} />}
          <div className="span3 sub-h">Vehicle</div>
          <VehicleForm value={v} onChange={setV} />
        </div>
        <div className="modal-actions">
          <span className="hint">{ok ? '' : 'Name and a 10-digit mobile number are required' + (emailOk(c.email) ? '.' : ', and the email must be valid.')}</span>
          <div className="spacer" />
          <button className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn primary" disabled={!ok && !base?.customer} onClick={() => onSave(c, v)}>Save &amp; open Inventory Slip</button>
        </div>
      </div>
    </div>
  )
}

/* ---------- document meta (used by lists, dashboard, customer profile) ---------- */
const sum = (a) => a.reduce((t, r) => t + (parseFloat(r.amount) || 0), 0)
const netOf = (j) => calcBill(j.bill).net || calcEstimate(j.estimate).net
const DOC_META = {
  slip: { route: 'slips', plural: 'Inventory Slips', single: 'Inventory Slip', icon: '', ref: (j) => j.slip.no, date: (j) => j.slip.inDate, amount: (j) => sum(j.slip.parts) + sum(j.slip.labour), hint: 'Vehicle intake / work orders' },
  estimate: { route: 'estimates', plural: 'Estimates', single: 'Estimate', icon: '', ref: (j) => j.estimate.no, date: (j) => j.estimate.date, amount: (j) => calcEstimate(j.estimate).net, hint: 'Quotations given to customers' },
  jobcard: { route: 'job-cards', plural: 'Job Cards', single: 'Job Card', icon: '', ref: (j) => j.jobcard.no, date: (j) => j.jobcard.date, amount: (j) => calcEstimate(j.estimate).net, hint: 'Work being done in the workshop' },
  proforma: { route: 'pre-invoices', plural: 'Pre-Invoices', single: 'Pre-Invoice', icon: '', ref: (j) => j.bill.preNo, date: (j) => j.jobcard.date, amount: (j) => calcBill(j.bill).net, hint: 'Proforma bills before the final invoice' },
  invoice: { route: 'invoices', plural: 'Invoices', single: 'Invoice', icon: '', ref: (j) => j.bill.invoiceNo, date: (j) => j.bill.invoiceDate, amount: (j) => calcBill(j.bill).net, hint: 'Final tax invoices' },
}
const ROUTE_TO_DOC = Object.fromEntries(Object.entries(DOC_META).map(([k, m]) => [m.route, k]))
const ckey = (j) => (j.customer.phone || j.customer.name || j.id).trim().toLowerCase()
const cname = (j) => [j.customer.title, j.customer.name].filter(Boolean).join(' ') || '— unnamed —'
const inr = (n) => '₹' + money(n).replace('.00', '')
const StatusTag = ({ s }) => <span className={'tag ' + s.replace(/\s/g, '')}>{s}</span>

function groupCustomers(jobs) {
  const m = new Map()
  jobs.forEach((j) => {
    const k = ckey(j)
    if (!m.has(k)) m.set(k, { key: k, rep: j, jobs: [] })
    m.get(k).jobs.push(j)
  })
  return [...m.values()].map((g) => ({
    ...g,
    vehicles: new Set(g.jobs.map((j) => j.vehicle.no).filter(Boolean)).size,
    billed: g.jobs.reduce((t, j) => t + netOf(j), 0),
    paid: g.jobs.reduce((t, j) => t + paidOf(j), 0),
    due: g.jobs.reduce((t, j) => t + dueOf(j), 0),
    last: g.jobs.map((j) => j.createdAt).sort().pop(),
  }))
}

/* ---------- Dashboard ---------- */
function Dashboard({ jobs, go, onNewJob }) {
  const counts = STATUSES.reduce((a, s) => ({ ...a, [s]: jobs.filter((j) => j.status === s).length }), {})
  const groups = groupCustomers(jobs)
  const revenue = jobs.reduce((t, j) => t + calcBill(j.bill).net, 0)
  const due = jobs.reduce((t, j) => t + dueOf(j), 0)
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - i))
    return { key: d.getFullYear() * 12 + d.getMonth(), label: d.toLocaleString('en', { month: 'short' }), total: 0, n: 0 }
  })
  jobs.forEach((j) => {
    const d = new Date(j.createdAt); const k = d.getFullYear() * 12 + d.getMonth()
    const m = months.find((x) => x.key === k)
    if (m) { m.total += netOf(j); m.n++ }
  })
  const max = Math.max(1, ...months.map((m) => m.total))
  const recent = [...jobs].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 7)
  const ready = jobs.filter((j) => j.status === 'Ready')
  const total = jobs.length || 1
  const hr = new Date().getHours()
  return (
    <div className="page">
      <div className="topbar">
        <div>
          <h2>{hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'} </h2>
          <div className="hint">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} — here is how the workshop is doing.</div>
        </div>
        <div className="spacer" />
        <button className="btn primary" onClick={onNewJob}>+ New job</button>
      </div>

      <div className="stats s6">
        <div className="stat" onClick={() => go('customers')}><b>{groups.length}</b><span>Customers</span></div>
        <div className="stat" onClick={() => go('jobs')}><b>{jobs.length}</b><span>Total jobs</span></div>
        <div className="stat warn" onClick={() => go('jobs')}><b>{counts['Open'] + counts['In progress']}</b><span>Work in progress</span></div>
        <div className="stat ok" onClick={() => go('jobs')}><b>{counts['Ready']}</b><span>Ready for delivery</span></div>
        <div className="stat" onClick={() => go('invoices')}><b>{inr(revenue)}</b><span>Invoiced</span></div>
        <div className="stat bad" onClick={() => go('invoices')}><b>{inr(due)}</b><span>Payments pending</span></div>
      </div>

      <div className="dash-grid">
        <section className="card">
          <div className="card-h"><h3>Billing – last 6 months</h3></div>
          <div className="bars">
            {months.map((m) => (
              <div key={m.key} className="bar-col" title={`${m.n} jobs`}>
                <div className="bar-val">{m.total ? inr(m.total) : ''}</div>
                <div className="bar" style={{ height: Math.max(3, (m.total / max) * 150) }} />
                <div className="bar-lbl">{m.label}</div>
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-h"><h3>Jobs by status</h3></div>
          {STATUSES.map((s) => (
            <div className="prog" key={s}>
              <div className="prog-t"><span>{s}</span><b>{counts[s]}</b></div>
              <div className="prog-bg"><div className={'prog-fg ' + s.replace(/\s/g, '')} style={{ width: (counts[s] / total) * 100 + '%' }} /></div>
            </div>
          ))}
        </section>
      </div>

      <div className="dash-grid">
        <section className="card tbl">
          <div className="card-h" style={{ padding: '14px 14px 0' }}><h3>Recent jobs</h3><a href="#/jobs" className="link">View all →</a></div>
          <table>
            <thead><tr><th>Date</th><th>Customer</th><th>Vehicle</th><th>Service</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>
              {recent.map((j) => (
                <tr key={j.id} className="click" onClick={() => go('customers', j.id)}>
                  <td className="nw">{fmtDate(j.createdAt)}</td>
                  <td><b>{cname(j)}</b></td>
                  <td className="nw">{j.vehicle.no} <span className="sub">{j.vehicle.model}</span></td>
                  <td className="nw">{j.vehicle.service}</td>
                  <td className="r">{money(netOf(j), true)}</td>
                  <td><StatusTag s={j.status} /></td>
                </tr>
              ))}
              {!recent.length && <tr><td colSpan="6" className="empty">No jobs yet.</td></tr>}
            </tbody>
          </table>
        </section>
        <section className="card">
          <div className="card-h"><h3>Ready for delivery</h3></div>
          {ready.length ? ready.map((j) => (
            <div className="mini" key={j.id} onClick={() => go('invoices', j.id)}>
              <div><b>{cname(j)}</b><div className="sub">{j.vehicle.no} · {j.vehicle.model}</div></div>
              <b>{inr(netOf(j))}</b>
            </div>
          )) : <div className="hint">Nothing waiting for delivery.</div>}
          <div className="card-h" style={{ marginTop: 18 }}><h3>Quick links</h3></div>
          <div className="quick">
            {Object.entries(DOC_META).map(([k, m]) => <a key={k} href={'#/' + m.route}>{m.icon} {m.plural}</a>)}
          </div>
        </section>
      </div>
    </div>
  )
}

/* ---------- New job modal: choose existing customer or add new ---------- */
function NewJobModal({ jobs, onPick, onNewCustomer, onCancel, title }) {
  const [q, setQ] = useState('')
  const groups = groupCustomers(jobs).sort((a, b) => a.rep.customer.name.localeCompare(b.rep.customer.name))
  const s = q.trim().toLowerCase()
  const list = groups.filter((g) => !s || [g.rep.customer.name, g.rep.customer.phone, ...g.jobs.map((j) => j.vehicle.no)].join(' ').toLowerCase().includes(s))
  return (
    <div className="modal-bg" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <p className="hint">Choose an existing customer (a new visit is created with their saved details) or add a new customer.</p>
        <input autoFocus placeholder="Search customer name, phone, vehicle no…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="pick-list">
          {list.map((g) => (
            <div className="mini" key={g.key} onClick={() => onPick(g)}>
              <div><b>{cname(g.rep)}</b><div className="sub">{g.rep.customer.phone} · {[...new Set(g.jobs.map((j) => j.vehicle.no).filter(Boolean))].join(', ') || 'no vehicle'}</div></div>
              <span className="hint">{g.jobs.length} visit{g.jobs.length === 1 ? '' : 's'}</span>
            </div>
          ))}
          {!list.length && <div className="hint" style={{ padding: 12 }}>No customer found.</div>}
        </div>
        <div className="modal-actions">
          <div className="spacer" />
          <button className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn primary" onClick={onNewCustomer}>+ Add new customer</button>
        </div>
      </div>
    </div>
  )
}

/* ---------- Document list page (one per document type, all customers) ---------- */
function DocList({ kind, jobs, go, onPrint, onPdf, onNew, onDelete, onPay }) {
  const m = DOC_META[kind]
  const [q, setQ] = useState('')
  const [st, setSt] = useState('All')
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return jobs
      .filter((j) => st === 'All' || j.status === st)
      .filter((j) => !s || [j.customer.name, j.customer.phone, j.vehicle.no, j.vehicle.model, m.ref(j)].join(' ').toLowerCase().includes(s))
      .sort((a, b) => String(m.date(b)).localeCompare(String(m.date(a))))
  }, [jobs, q, st, m])
  const total = rows.reduce((t, j) => t + (m.amount(j) || 0), 0)
  const withAmt = rows.filter((j) => m.amount(j) > 0).length
  return (
    <div className="page">
      <div className="topbar">
        <div>
          <h2>{m.icon} {m.plural} <span className="count">{jobs.length}</span></h2>
          <div className="hint">{m.hint} — one for every customer job.</div>
        </div>
        <div className="spacer" />
        <input className="search" placeholder=" Search customer, vehicle, number…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={st} onChange={(e) => setSt(e.target.value)} style={{ width: 'auto' }}>
          {['All', ...STATUSES].map((s) => <option key={s}>{s}</option>)}
        </select>
        {kind !== 'invoice' && <button className="btn" onClick={() => downloadXlsx(m.plural.replace(/\s+/g, '-') + '.xlsx',
          [['No', 'Date', 'Customer', 'Phone', 'Vehicle', 'Service', 'Amount', 'Status'].map((h) => ({ value: h, fontWeight: 'bold' })),
            ...rows.map((j) => [m.ref(j), String(m.date(j) || '').slice(0, 10), j.customer.name, j.customer.phone, j.vehicle.no, j.vehicle.service, Number(m.amount(j) || 0), j.status])],
          [20, 14, 26, 16, 16, 22, 14, 14])}>Download Excel</button>}
        <button className="btn primary" onClick={onNew}>+ New {m.single}</button>
      </div>
      <div className="stats s3">
        <div className="stat"><b>{rows.length}</b><span>{m.plural} shown</span></div>
        <div className="stat ok"><b>{withAmt}</b><span>With amount</span></div>
        <div className="stat"><b>{inr(total)}</b><span>Total value</span></div>
      </div>
      <div className="card tbl">
        <table>
          <thead>
            <tr><th>{m.single} no</th><th>Date</th><th>Customer</th><th>Vehicle</th><th>Service</th><th className="r">Amount</th><th>Status</th>{m === DOC_META.invoice && <><th className="r">Paid</th><th className="r">Balance</th><th>Payment</th></>}<th></th></tr>
          </thead>
          <tbody>
            {rows.map((j) => (
              <tr key={j.id} className="click" onClick={() => go(m.route, j.id)}>
                <td className="nw"><b>{m.ref(j)}</b></td>
                <td className="nw">{fmtDate(m.date(j))}</td>
                <td className="nw"><b>{cname(j)}</b><div className="sub">{j.customer.phone}</div></td>
                <td className="nw">{j.vehicle.no}<div className="sub">{j.vehicle.model} {j.vehicle.year}</div></td>
                <td className="nw">{j.vehicle.service}</td>
                <td className="r">{m.amount(j) ? money(m.amount(j)) : <span className="sub">—</span>}</td>
                <td><StatusTag s={j.status} /></td>
                {m === DOC_META.invoice && <><td className="r okc">{paidOf(j) ? money(paidOf(j)) : <span className="sub">—</span>}</td><td className="r">{billNet(j) ? <b className={dueOf(j) ? 'badc' : 'okc'}>{money(dueOf(j))}</b> : <span className="sub">—</span>}</td><td><PayTag j={j} /></td></>}
                <td className="acts" onClick={(e) => e.stopPropagation()}>
                  <button className="btn small primary" onClick={() => go(m.route, j.id)}>Open</button>
                  {m === DOC_META.invoice && <button className="btn small" onClick={() => onPay(j.id)}>Payment</button>}
                  <button className="btn small" onClick={() => onPdf(j.id, kind)}>{kind === 'invoice' ? 'Download PDF' : 'Download Excel'}</button>
                  <button className="btn small" onClick={() => onPrint(j.id, kind)}>Print</button>
                  <button className="btn small danger" onClick={() => onDelete(j)}>Delete</button>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="11" className="empty">{jobs.length ? 'Nothing matches your filter.' : `No ${m.plural.toLowerCase()} yet. Click “+ New ${m.single}”.`}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ---------- Customers (admin list) ---------- */
function CustomersPage({ jobs, go, onAdd }) {
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const groups = useMemo(() => groupCustomers(jobs).sort((a, b) => a.rep.customer.name.localeCompare(b.rep.customer.name)), [jobs])
  const list = groups.filter((g) => {
    const s = q.trim().toLowerCase()
    return !s || [g.rep.customer.name, g.rep.customer.phone, g.rep.customer.address, g.rep.customer.email, ...g.jobs.map((j) => j.vehicle.no)].join(' ').toLowerCase().includes(s)
  })
  return (
    <div className="page">
      <div className="topbar">
        <div><h2>Customers <span className="count">{groups.length}</span></h2><div className="hint">Click a customer to see all their vehicles, estimates, job cards and invoices.</div></div>
        <div className="spacer" />
        <input className="search" placeholder=" Search name, phone, address, vehicle no…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn" onClick={() => downloadCSV('customers.csv', ['Customer', 'Phone', 'Email', 'Address', 'Pincode', 'State', 'GSTIN', 'Vehicles', 'Visits', 'Total billed', 'Paid', 'Balance', 'Last visit'],
          list.map((g) => [g.rep.customer.name, g.rep.customer.phone, g.rep.customer.email, g.rep.customer.address, g.rep.customer.pincode, g.rep.customer.state, g.rep.customer.gstin, g.vehicles, g.jobs.length, g.billed, g.paid, g.due, String(g.last || '').slice(0, 10)]))}>Download CSV</button>
        <button className="btn primary" onClick={() => setAdding(true)}>+ Add customer</button>
      </div>
      <div className="card tbl">
        <table>
          <thead><tr><th>Customer</th><th>Mobile</th><th>Email</th><th>Address</th><th>Pincode</th><th>Vehicles</th><th>Visits</th><th className="r">Total billed</th><th className="r">Paid</th><th className="r">Balance</th><th>Last visit</th></tr></thead>
          <tbody>
            {list.map((g) => {
              const c = g.rep.customer
              return (
                <tr key={g.key} className="click" onClick={() => go('customers', g.rep.id)}>
                  <td><div className="cell-av"><span className="avatar sm">{(c.name || '?').trim()[0]}</span><b>{cname(g.rep)}</b></div></td>
                  <td className="nw">{c.phone}</td>
                  <td className="sub">{c.email}</td>
                  <td className="sub clip">{c.address}</td>
                  <td className="nw">{c.pincode}</td>
                  <td>{g.vehicles}</td>
                  <td>{g.jobs.length}</td>
                  <td className="r">{money(g.billed, true)}</td>
                  <td className="r okc">{g.paid ? money(g.paid) : <span className="sub">—</span>}</td>
                  <td className="r">{g.billed ? <b className={g.due ? 'badc' : 'okc'}>{money(g.due)}</b> : <span className="sub">—</span>}</td>
                  <td className="nw">{fmtDate(g.last)}</td>
                </tr>
              )
            })}
            {!list.length && <tr><td colSpan="11" className="empty">{jobs.length ? 'No customers match your search.' : 'No customers yet – click “+ Add customer”, or load sample customers from Settings → Demo data.'}</td></tr>}
          </tbody>
        </table>
      </div>
      {adding && <AddCustomer onCancel={() => setAdding(false)} onSave={(c, v) => { setAdding(false); onAdd({ customer: c, vehicle: v }) }} />}
    </div>
  )
}

/* ---------- Customer profile: everything related to ONE customer ---------- */
function CustomerDetail({ jobs, repId, go, onUpdate, onNewJob, onPrint, onPdf, onDeleteCustomer, onDeleteJob, onPay }) {
  const rep = jobs.find((j) => j.id === repId)
  const [draft, setDraft] = useState(rep?.customer)
  const [adding, setAdding] = useState(false)
  const [tab, setTab] = useState('overview')
  const [edit, setEdit] = useState(false)
  useEffect(() => { setDraft(rep?.customer); setEdit(false); setTab('overview') }, [repId]) // eslint-disable-line
  if (!rep) return <div className="page"><div className="card empty-card">Customer not found. <a href="#/customers">← Customers</a></div></div>
  const c = rep.customer
  const group = jobs.filter((j) => ckey(j) === ckey(rep)).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  const dirty = JSON.stringify(draft) !== JSON.stringify(c)
  const vehicles = [...new Map(group.map((j) => [j.vehicle.no || j.id, j.vehicle])).values()]
  const billed = group.reduce((t, j) => t + netOf(j), 0)
  const paidAll = group.reduce((t, j) => t + paidOf(j), 0)
  const dueAll = group.reduce((t, j) => t + dueOf(j), 0)
  const tabs = [['overview', 'Overview'], ...Object.entries(DOC_META).map(([k, m]) => [k, m.plural])]
  const m = DOC_META[tab]
  return (
    <div className="page">
      <div className="crumbs"><a href="#/customers">Customers</a> › {cname(rep)}</div>
      <div className="profile-head card">
        <span className="avatar lg">{(c.name || '?').trim()[0]}</span>
        <div className="ph-main">
          <h2>{cname(rep)}</h2>
          <div className="sub">Phone: {c.phone || '—'} &nbsp; Email: {c.email || '—'}</div>
          <div className="sub">Address: {c.address || '—'} {c.pincode}</div>
        </div>
        <div className="ph-stats">
          <div><b>{vehicles.length}</b><span>Vehicles</span></div>
          <div><b>{group.length}</b><span>Visits</span></div>
          <div><b>{inr(billed)}</b><span>Total billed</span></div>
          <div><b className="okc">{inr(paidAll)}</b><span>Paid</span></div>
          <div><b className={dueAll ? 'badc' : 'okc'}>{inr(dueAll)}</b><span>Balance due</span></div>
        </div>
        <div className="ph-actions">
          <button className="btn primary" onClick={() => setAdding(true)}>+ New job / vehicle</button>
          <button className="btn" onClick={() => { setEdit(true); setTab('overview') }}>Edit details</button>
          <button className="btn danger" onClick={() => onDeleteCustomer(group)}>Delete</button>
        </div>
      </div>

      <div className="chips tabs2">
        {tabs.map(([k, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {label} {k !== 'overview' && <em>{group.length}</em>}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          {edit && (
            <section className="card">
              <div className="card-h">
                <h3>Edit customer details</h3>
                <div className="row-gap">
                  <button className="btn small" onClick={() => { setDraft(c); setEdit(false) }}>Cancel</button>
                  <button className="btn small primary" disabled={!dirty || !draft.name.trim()} onClick={() => { onUpdate(group.map((j) => j.id), draft); setEdit(false) }}>Save changes</button>
                </div>
              </div>
              <div className="fgrid"><CustomerForm value={draft || c} onChange={setDraft} /></div>
              <p className="hint" style={{ marginTop: 8 }}>Saving updates this customer on all their jobs and printed sheets.</p>
            </section>
          )}
          <section className="card">
            <div className="card-h"><h3>Vehicles ({vehicles.length})</h3></div>
            <div className="veh-list">
              {vehicles.map((v, i) => (
                <div className="veh" key={i}>
                  <b>{v.no || '—'}</b><span>{v.model} {v.year}</span><span className="sub">{v.chassis}</span><span className="sub">{v.km ? v.km + ' km' : ''} {v.colour}</span>
                </div>
              ))}
            </div>
          </section>
          <section className="card tbl">
            <div className="card-h" style={{ padding: '14px 14px 0' }}><h3>Job history ({group.length})</h3></div>
            <table>
              <thead><tr><th>Date</th><th>Vehicle</th><th>Service</th><th>JC No</th><th className="r">Amount</th><th className="r">Paid</th><th className="r">Balance</th><th>Status</th><th>Documents</th></tr></thead>
              <tbody>
                {group.map((j) => (
                  <tr key={j.id}>
                    <td className="nw">{fmtDate(j.createdAt)}</td>
                    <td className="nw">{j.vehicle.no} <span className="sub">{j.vehicle.model}</span></td>
                    <td className="nw">{j.vehicle.service}</td>
                    <td className="nw">{j.jobcard.no}</td>
                    <td className="r">{money(netOf(j), true)}</td>
                    <td className="r okc">{paidOf(j) ? money(paidOf(j)) : <span className="sub">—</span>}</td>
                    <td className="r">{billNet(j) ? <b className={dueOf(j) ? 'badc' : 'okc'}>{money(dueOf(j))}</b> : <span className="sub">—</span>}</td>
                    <td><StatusTag s={j.status} /></td>
                    <td className="acts">{Object.entries(DOC_META).map(([k, mm]) => <button key={k} className="btn small" onClick={() => go(mm.route, j.id)}>{mm.single}</button>)}<button className="btn small primary" onClick={() => onPay(j.id)}>Payment</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {m && (
        <section className="card tbl">
          <div className="card-h" style={{ padding: '14px 14px 0' }}><h3>{m.plural} of {c.name}</h3></div>
          <table>
            <thead><tr><th>{m.single} no</th><th>Date</th><th>Vehicle</th><th>Service</th><th className="r">Amount</th><th>Status</th>{m === DOC_META.invoice && <><th className="r">Paid</th><th className="r">Balance</th><th>Payment</th></>}<th></th></tr></thead>
            <tbody>
              {group.map((j) => (
                <tr key={j.id} className="click" onClick={() => go(m.route, j.id)}>
                  <td className="nw"><b>{m.ref(j)}</b></td>
                  <td className="nw">{fmtDate(m.date(j))}</td>
                  <td className="nw">{j.vehicle.no} <span className="sub">{j.vehicle.model}</span></td>
                  <td className="nw">{j.vehicle.service}</td>
                  <td className="r">{m.amount(j) ? money(m.amount(j)) : <span className="sub">—</span>}</td>
                  <td><StatusTag s={j.status} /></td>
                {m === DOC_META.invoice && <><td className="r okc">{paidOf(j) ? money(paidOf(j)) : <span className="sub">—</span>}</td><td className="r">{billNet(j) ? <b className={dueOf(j) ? 'badc' : 'okc'}>{money(dueOf(j))}</b> : <span className="sub">—</span>}</td><td><PayTag j={j} /></td></>}
                  <td className="acts" onClick={(e) => e.stopPropagation()}>
                    <button className="btn small primary" onClick={() => go(m.route, j.id)}>Open</button>
                    {m === DOC_META.invoice && <button className="btn small" onClick={() => onPay(j.id)}>Payment</button>}
                    <button className="btn small" onClick={() => onPdf(j.id, tab)}>{tab === 'invoice' ? 'Download PDF' : 'Download Excel'}</button>
                    <button className="btn small" onClick={() => onPrint(j.id, tab)}>Print</button>
                    <button className="btn small danger" onClick={() => onDeleteJob(j)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {adding && <AddCustomer base={{ customer: c }} onCancel={() => setAdding(false)} onSave={(_, v) => { setAdding(false); onNewJob({ customer: c, vehicle: v }) }} />}
    </div>
  )
}

/* ---------- App shell: sidebar admin panel + hash routing ---------- */
const parseHash = () => {
  const p = window.location.hash.replace(/^#\/?/, '').split('/')
  return { page: p[0] || (SHOW_LANDING ? 'home' : 'dashboard'), id: p[1] || null }
}
const PAGE_PERM = {
  dashboard: 'dashboard', customers: 'customers', jobs: 'jobs', slips: 'slips', estimates: 'estimates', 'job-cards': 'jobcards',
  'pre-invoices': 'proforma', invoices: 'invoices', inventory: 'inventory', expenses: 'expenses', enquiries: 'enquiries', reports: 'reports', settings: 'settings', users: '__super',
}
const PAGE_TITLE = { dashboard: 'Dashboard', customers: 'Customers', jobs: 'All Jobs', inventory: 'Inventory', expenses: 'Expenses', reports: 'Reports', enquiries: 'Website enquiries', users: 'Users & access', settings: 'Settings' }
const SIDE = [
  { group: 'Main', items: [['dashboard', 'Dashboard'], ['customers', 'Customers'], ['jobs', 'All Jobs']] },
  { group: 'Documents', items: Object.values(DOC_META).map((m) => [m.route, m.plural]) },
  { group: 'Business', items: [['inventory', 'Inventory'], ['expenses', 'Expenses'], ['enquiries', 'Website enquiries'], ['reports', 'Reports']] },
  { group: 'System', items: [['users', 'Users & access'], ['settings', 'Settings']] },
]
const canOpen = (u, page) => {
  if (!u) return false
  const k = PAGE_PERM[page]
  if (!k) return true
  if (k === '__super') return u.role === 'super'
  return u.role === 'super' || !!u.perms?.[k]
}
const firstPage = (u) => ['dashboard', 'customers', 'jobs', 'slips', 'estimates', 'job-cards', 'pre-invoices', 'invoices', 'inventory', 'expenses', 'reports', 'settings'].find((p) => canOpen(u, p)) || 'dashboard'

/* ---------- the admin panel (shown after login) ---------- */
function Panel({ me, route, onLogout }) {
  const [shop, setShop, shopLoaded] = useSettings(DEFAULT_SETTINGS)
  const [jobs, setJobs, jobsLoaded] = useCollection('jobs')
  const [inv, setInv, invLoaded] = useInventory()
  const [expenses, setExpenses, expLoaded] = useCollection('expenses')
  const [users, refreshUsers] = useUsers()
  const [printReq, setPrintReq] = useState(null)
  const [toasts, setToasts] = useState([])
  const [menu, setMenu] = useState(false)
  const [pick, setPick] = useState(null)
  const [addNew, setAddNew] = useState(null)
  const [pwOpen, setPwOpen] = useState(false)
  const [payId, setPayId] = useState(null)
  const [stockForId, setStockForId] = useState(null)
  const toast = (msg, action) => {
    const id = Math.random()
    setToasts((t) => [...t, { id, msg, action }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 7000 : 3000)
  }
  const go = (page, id) => { window.location.hash = '/' + page + (id ? '/' + id : ''); setMenu(false) }
  const shopFull = { ...DEFAULT_SETTINGS, ...shop, counters: { ...DEFAULT_SETTINGS.counters, ...shop.counters } }

  useEffect(() => { setErrorHandler((e) => toast(e.message)) }, []) // eslint-disable-line

  const normJobs = useMemo(() => jobs.map((j) => normalizeJob(j, shopFull)), [jobs]) // eslint-disable-line
  const stock = useMemo(() => stockMap(inv, normJobs), [inv, normJobs])
  const docKey = ROUTE_TO_DOC[route.page]
  const docJob = docKey && route.id ? normJobs.find((j) => j.id === route.id) : null
  const setJob = (fn) => setJobs((all) => all.map((j) => (j.id === route.id ? fn(normalizeJob(j, shopFull)) : j)))

  const allowed = (page) => canOpen(me, page)
  const logout = onLogout

  const create = async (base, kind = 'slip') => {
    let numbers = shopFull.counters
    try { numbers = await api.takeCounters() } catch (e) { toast(e.message); return }
    const j = { ...newJob({ ...shopFull, counters: numbers }, base), soldBy: me?.name || '', soldById: me?.id || '' }
    setJobs((all) => [j, ...all])
    go(DOC_META[kind].route, j.id)
    toast('New job created' + (base?.customer?.name ? ' for ' + base.customer.name : ''))
  }
  const removeJobs = (list, label) => {
    const old = jobs
    const ids = new Set(list.map((x) => x.id))
    setJobs(jobs.filter((x) => !ids.has(x.id)))
    toast(label, { label: 'Undo', run: () => setJobs(old) })
  }
  const deleteJob = (j) => window.confirm(`Delete this job for ${j.customer.name || 'customer'} (${j.vehicle.no})?\nAll its documents (slip, estimate, job card, invoices) will be removed.`) && removeJobs([j], 'Job deleted')
  const loadDemo = () => {
    const d = buildDemo(shopFull)
    const have = new Set(jobs.map((j) => j.customer.phone))
    const add = d.jobs.filter((j) => !have.has(j.customer.phone))
    setJobs([...add, ...jobs])
    setInv((x) => ({ items: [...x.items, ...d.items.filter((i) => !x.items.some((y) => y.id === i.id))], purchases: [...x.purchases, ...d.purchases.filter((p) => !x.purchases.some((y) => y.id === p.id))] }))
    setExpenses((x) => [...x, ...d.expenses.filter((e) => !x.some((y) => y.id === e.id))])
    if (add.length) setShop({ ...shopFull, counters: d.counters })
    toast(add.length ? add.length + ' demo customers added' : 'Demo data is already loaded')
  }

  const setPayments = (id, fn) => setJobs((all) => all.map((j) => (j.id === id ? { ...j, payments: fn(j.payments || []) } : j)))
  const [shortApp, setShortApp] = useState(null)
  const printNow = (id, mode) => {
    const job = normJobs.find((j) => j.id === id)
    const need = {}
    ;(job?.bill?.parts || []).forEach((r) => { if (r.itemId) need[r.itemId] = (need[r.itemId] || 0) + num(r.qty) })
    const lines = ['all', 'invoice', 'proforma'].includes(mode)
      ? Object.keys(need).filter((k) => (stock[k]?.stock ?? 0) < 0).map((k) => ({ id: k, name: inv.items.find((i) => i.id === k)?.name || '', need: need[k], available: stock[k].stock + need[k], after: stock[k].stock }))
      : []
    if (lines.length) setShortApp({ lines, proceed: () => { setShortApp(null); setPrintReq({ id, mode }) } })
    else setPrintReq({ id, mode })
  }
  useEffect(() => {
    if (!printReq) return
    const done = () => setPrintReq(null)
    window.addEventListener('afterprint', done, { once: true })
    const t = setTimeout(() => window.print(), 200)
    return () => { clearTimeout(t); window.removeEventListener('afterprint', done) }
  }, [printReq])
  // Invoice -> PDF; Inventory Slip / Estimate / Job Card / Pre-Invoice -> Excel
  const xlsxNow = async (id, mode) => {
    const job = normJobs.find((j) => j.id === id)
    if (!job) return
    try {
      const name = `${job.vehicle.no || 'vehicle'} ${job.vehicle.model || ''}`.trim().replace(/[\\/:*?"<>|]+/g, ' ') + '.xlsx'
      await downloadWorkbook(job, shopFull, mode, name)
    } catch (e) { window.alert('Could not create the Excel file.') }
  }
  const downloadDoc = (id, mode) => (mode === 'invoice' ? pdfNow(id, mode) : xlsxNow(id, mode))
  // ---- one-click PDF download (A4) ----
  const [pdfReq, setPdfReq] = useState(null)
  const pdfNow = (id, mode, purpose = 'download') => setPdfReq({ id, mode, purpose })
  // PDF ready to hand to WhatsApp when the browser wants a fresh tap before it opens the share sheet
  const [waReady, setWaReady] = useState(null)
  const waShare = async (file, job, mode) => {
    const text = waText(job, shopFull, mode)
    const phone = String(job.customer.phone || '').replace(/\D/g, '').slice(-10)
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title: file.name }); return }
    } catch (e) {
      if (e.name === 'AbortError') return // the share sheet was closed
      if (e.name === 'NotAllowedError') { setWaReady({ file, job, mode }); return }
    }
    // this browser cannot attach files to a share: save the PDF and open the customer's WhatsApp chat
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove()
    window.open(waLink(text, phone.length === 10 ? '91' + phone : ''), '_blank', 'noopener')
    toast('PDF saved. In WhatsApp tap the paperclip, choose the PDF and send.')
  }
  const pdfJob = pdfReq && normJobs.find((j) => j.id === pdfReq.id)
  const pdfDocs = pdfJob ? (pdfReq.mode === 'all' ? DOCS : DOCS.filter((d) => d.key === pdfReq.mode)) : []
  useEffect(() => {
    if (!pdfReq || !pdfJob) return
    ;(async () => {
      try {
        await new Promise((r) => setTimeout(r, 400))
        await Promise.all([...document.querySelectorAll('.pdf-root img')].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r }))))
        const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
        const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
        const sheets = [...document.querySelectorAll('.pdf-root .sheet')]
        for (let i = 0; i < sheets.length; i++) {
          const c = await html2canvas(sheets[i], { scale: 2, backgroundColor: '#ffffff', useCORS: true })
          if (i) pdf.addPage()
          pdf.addImage(c.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 297)
        }
        const m = DOC_META[pdfReq.mode]
        const ref = pdfReq.mode === 'all' ? pdfJob.jobcard.no : m.ref(pdfJob)
        const label = pdfReq.mode === 'all' ? 'All-documents' : m.single.replace(/\s+/g, '-')
        const safe = (t) => String(t || '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
        const fname = `${label}-${safe(ref)}-${safe(pdfJob.customer.name)}.pdf`
        if (pdfReq.purpose === 'whatsapp') await waShare(new File([pdf.output('blob')], fname, { type: 'application/pdf' }), pdfJob, pdfReq.mode)
        else pdf.save(fname)
      } catch (e) {
        window.alert('Could not create the PDF. Use "Print / Save as PDF" instead.')
      } finally { setPdfReq(null) }
    })()
    // eslint-disable-next-line
  }, [pdfReq])
  const printJob = printReq && normJobs.find((j) => j.id === printReq.id)
  const printDocs = printJob ? (printReq.mode === 'all' ? DOCS : DOCS.filter((d) => d.key === printReq.mode)) : []

  if (!(shopLoaded && jobsLoaded && invLoaded && expLoaded)) return <div className="boot">Loading…</div>

  const known = Object.keys(PAGE_PERM).includes(route.page) || docKey
  const title = docKey ? DOC_META[docKey].plural : PAGE_TITLE[route.page] || ''
  const pageOk = allowed(route.page)
  const canPay = me.role === 'super' || !!me.perms?.payments

  return (
    <>
      <div className="app shell">
        <aside className={'side' + (menu ? ' open' : '')}>
          <div className="side-brand">
            <img src="/logo.png" alt="" />
            <div>{shopFull.shopName}<small>Admin Panel</small></div>
          </div>
          {SIDE.map((g) => {
            const items = g.items.filter(([p]) => allowed(p))
            if (!items.length) return null
            return (
              <div key={g.group}>
                <div className="side-group">{g.group}</div>
                {items.map(([p, label]) => {
                  const n = { customers: groupCustomers(normJobs).length, jobs: normJobs.length, inventory: inv.items.length, expenses: expenses.length }[p] ?? (ROUTE_TO_DOC[p] ? normJobs.length : null)
                  return (
                    <a key={p} href={'#/' + p} className={'side-link' + (route.page === p ? ' on' : '')} onClick={() => setMenu(false)}>
                      {label}
                      {n !== null && <em>{n}</em>}
                    </a>
                  )
                })}
              </div>
            )
          })}
          <div className="side-user">
            <div className="su-name">{me.name}<small>{me.role === 'super' ? 'Super admin' : 'Staff'}</small></div>
            <div className="su-actions">
              <button onClick={() => setPwOpen(true)}>Change password</button>
              <button onClick={logout}>Log out</button>
              {SHOW_LANDING && <a href={HOME_HREF}>View website</a>}
            </div>
          </div>
          <div className="side-made">Made by <a href="https://deepwebstudio.dev/" target="_blank" rel="noopener noreferrer"><b>Deep Web Studio</b></a></div>
        </aside>
        {menu && <div className="side-bg" onClick={() => setMenu(false)} />}

        <div className="main">
          <div className="mobilebar">
            <button className="btn small" onClick={() => setMenu(true)}>☰</button>
            <b>{title}</b>
          </div>

          {!pageOk && <div className="page"><div className="card empty-card">You do not have access to this page. Ask a super admin to enable it for your account.</div></div>}
          {pageOk && route.page === 'dashboard' && <Dashboard jobs={normJobs} go={go} onNewJob={() => setPick({ kind: 'slip' })} />}
          {pageOk && route.page === 'customers' && !route.id && <CustomersPage jobs={normJobs} go={go} onAdd={(base) => create(base)} />}
          {pageOk && route.page === 'customers' && route.id && (
            <CustomerDetail jobs={normJobs} repId={route.id} go={go} onPrint={printNow} onPdf={downloadDoc}
              onUpdate={(ids, customer) => { setJobs(jobs.map((j) => (ids.includes(j.id) ? { ...j, customer } : j))); toast('Customer details saved') }}
              onNewJob={(base) => create(base)}
              onDeleteJob={deleteJob}
              onPay={setPayId}
              onDeleteCustomer={(group) => window.confirm(`Delete ${group[0].customer.name} and all ${group.length} job(s)?`) && (removeJobs(group, 'Customer deleted'), go('customers'))} />
          )}
          {pageOk && route.page === 'jobs' && (
            <Customers jobs={normJobs}
              onOpen={(id) => go('customers', id)}
              onNew={() => setPick({ kind: 'slip' })}
              onNewVisit={(j) => create(j)}
              onStatus={(id, status) => { setJobs(jobs.map((x) => (x.id === id ? { ...x, status } : x))); toast('Status changed to ' + status) }}
              onDelete={deleteJob}
              onPay={setPayId} />
          )}
          {pageOk && docKey && !route.id && (
            <DocList key={docKey} kind={docKey} jobs={normJobs} go={go} onPrint={printNow} onPdf={downloadDoc} onDelete={deleteJob} onPay={setPayId} onNew={() => setPick({ kind: docKey })} />
          )}
          {pageOk && docKey && route.id && docJob && (
            <Editor key={docKey} toast={toast} page={docKey} job={docJob} jobs={normJobs} setJob={setJob} shop={shopFull} inv={inv} stock={stock} canPay={canPay} users={users} onAddStock={setStockForId}
              onSwitch={(id) => go(route.page, id)} onGo={(key) => go(DOC_META[key].route, docJob.id)}
              backLabel={DOC_META[docKey].plural} onBack={() => go(route.page)} onPrint={(mode) => printNow(docJob.id, mode)} onPdf={(mode) => downloadDoc(docJob.id, mode)} onWhatsApp={(mode) => { toast('Preparing the PDF…'); pdfNow(docJob.id, mode, 'whatsapp') }} />
          )}
          {pageOk && docKey && route.id && !docJob && (
            <div className="page"><div className="card empty-card">This record was not found. <a href={'#/' + route.page}>← Back to {DOC_META[docKey].plural}</a></div></div>
          )}
          {pageOk && route.page === 'inventory' && <Inventory inv={inv} setInv={setInv} jobs={normJobs} toast={toast} />}
          {pageOk && route.page === 'expenses' && <Expenses expenses={expenses} setExpenses={setExpenses} toast={toast} user={me} />}
          {pageOk && route.page === 'enquiries' && <Enquiries toast={toast} />}
          {pageOk && route.page === 'reports' && <Reports jobs={normJobs} inv={inv} expenses={expenses} shop={shopFull} users={users} />}
          {pageOk && route.page === 'users' && <UsersPage users={users} refresh={refreshUsers} me={me} toast={toast} />}
          {pageOk && route.page === 'settings' && <Settings shop={shopFull} setShop={setShop} jobs={jobs} setJobs={setJobs} inv={inv} setInv={setInv} expenses={expenses} setExpenses={setExpenses} toast={toast} onLoadDemo={loadDemo} />}
          {!known && <div className="page"><div className="card empty-card">Page not found. <a href="#/dashboard">Go to Dashboard</a></div></div>}
        </div>
      </div>

      {waReady && (
        <div className="modal-bg" onClick={() => setWaReady(null)}>
          <div className="modal" style={{ width: 'min(420px,100%)' }} onClick={(e) => e.stopPropagation()}>
            <h3>PDF is ready</h3>
            <p>{waReady.file.name}</p>
            <div className="modal-actions">
              <button className="btn" onClick={() => setWaReady(null)}>Cancel</button>
              <div className="spacer" />
              <button className="btn primary" onClick={async () => { const r = waReady; setWaReady(null); try { await navigator.share({ files: [r.file], text: waText(r.job, shopFull, r.mode), title: r.file.name }) } catch (e) { if (e.name !== 'AbortError') toast('Could not open the share sheet. Download the PDF and attach it in WhatsApp.') } }}>Share on WhatsApp</button>
            </div>
          </div>
        </div>
      )}
      {shortApp && <ShortageModal info={shortApp} onClose={() => setShortApp(null)} onOk={shortApp.proceed} onAddStock={(id) => { setShortApp(null); setStockForId(id) }} />}
      {stockForId && <PurchaseModal items={inv.items} defaultItemId={stockForId} onClose={() => setStockForId(null)} onSave={(p, ni) => { applyPurchase(setInv, p, ni); setStockForId(null); toast('Purchase added – stock updated') }} />}
      {payId && normJobs.find((j) => j.id === payId) && (
        <PayModal job={normJobs.find((j) => j.id === payId)} canPay={canPay} onClose={() => setPayId(null)}
          onAdd={(pay) => { setPayments(payId, (ps) => [...ps, pay]); toast('Payment of ₹' + money(num(pay.amount)) + ' added') }}
          onRemove={(pid) => setPayments(payId, (ps) => ps.filter((x) => x.id !== pid))}
          onOpenInvoice={() => { const id = payId; setPayId(null); go('invoices', id) }} />
      )}
      {pick && !addNew && (
        <NewJobModal jobs={normJobs} title={'New ' + DOC_META[pick.kind].single} onCancel={() => setPick(null)}
          onPick={(g) => { const k = pick.kind; setPick(null); create({ customer: g.rep.customer, vehicle: { ...g.rep.vehicle } }, k) }}
          onNewCustomer={() => setAddNew(pick.kind)} />
      )}
      {addNew && <AddCustomer onCancel={() => { setAddNew(null); setPick(null) }} onSave={(c, v) => { const k = addNew; setAddNew(null); setPick(null); create({ customer: c, vehicle: v }, k) }} />}
      {pwOpen && <ChangePassword user={me} onClose={() => setPwOpen(false)} onSave={async (cur, next) => { await api.changePassword(cur, next); setPwOpen(false); toast('Password changed') }} />}

      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className="toast">{t.msg}{t.action && <button onClick={() => { t.action.run(); setToasts((x) => x.filter((y) => y.id !== t.id)) }}>{t.action.label}</button>}</div>
        ))}
      </div>
      <div className="pdf-root">
        {pdfDocs.map(({ key, C }) => <C key={key} job={pdfJob} shop={shopFull} />)}
      </div>
      <div className="print-root">
        {printDocs.map(({ key, C }) => <C key={key} job={printJob} shop={shopFull} />)}
      </div>
    </>
  )
}

/* ---------- app shell: website, login, then the panel ---------- */
export default function App() {
  const [route, setRoute] = useState(parseHash)
  const [me, setMe] = useState(undefined) // undefined = still checking
  useEffect(() => {
    const f = () => { setRoute(parseHash()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  useEffect(() => {
    setUnauthorizedHandler(() => setMe((cur) => (cur ? null : cur)))
    api.me().then(setMe).catch(() => setMe(null))
  }, [])
  useEffect(() => { if (me && route.page === 'login') window.location.hash = '/' + firstPage(me) }, [me, route.page])

  if (!SHOW_APP || (route.page === 'home' && SHOW_LANDING)) return <Landing />
  if (me === undefined) return <div className="boot">Loading…</div>
  if (!me) return <Login onLogin={(u) => { setMe(u); window.location.hash = '/' + firstPage(u) }} />
  const logout = async () => { try { await api.logout() } catch { /* already logged out */ } setMe(null); window.location.hash = '/login' }
  return <Panel key={me.id} me={me} route={route} onLogout={logout} />
}
