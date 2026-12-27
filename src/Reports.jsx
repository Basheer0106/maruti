import { useMemo, useState } from 'react'
import { F, downloadCSV } from './ui.jsx'
import { EXPENSE_CATEGORIES, PAY_MODES, avgCostNet, billNet, calcBill, fmtDate, money, num, paidOf, purchaseCalc, stockMap, todayStr } from './utils.js'

const inr = (n) => '₹' + money(n)
const monthStart = () => todayStr().slice(0, 8) + '01'
const day = (v) => String(v || '').slice(0, 10)
const sum = (arr, f) => arr.reduce((t, x) => t + f(x), 0)
const f2 = (n) => Number(n).toFixed(2)

export default function Reports({ jobs, inv, expenses, shop, users = [] }) {
  const [tab, setTab] = useState('overview')
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(todayStr())
  const [q, setQ] = useState('')
  const [staff, setStaff] = useState('All')
  const inRange = (d) => (!from || day(d) >= from) && (!to || day(d) <= to)
  const s = q.trim().toLowerCase()
  const itemById = (id) => inv.items.find((i) => i.id === id)
  const itemName = (id) => itemById(id)?.name || '(deleted item)'
  const byStaff = (j) => staff === 'All' || (j.soldBy || '(not set)') === staff
  const staffNames = [...new Set([...users.map((u) => u.name), ...jobs.map((j) => j.soldBy).filter(Boolean)])]

  // ---- sales (invoices) ----
  const sales = useMemo(() => jobs
    .map((j) => ({ j, t: calcBill(j.bill, j.customer.state) }))
    .filter(({ t }) => t.net > 0)
    .filter(({ j }) => inRange(j.bill.invoiceDate || j.createdAt) && byStaff(j))
    .filter(({ j }) => !s || [j.customer.name, j.customer.phone, j.vehicle.no, j.bill.invoiceNo, j.soldBy].join(' ').toLowerCase().includes(s))
    .sort((a, b) => day(b.j.bill.invoiceDate).localeCompare(day(a.j.bill.invoiceDate))), [jobs, from, to, q, staff]) // eslint-disable-line
  const purchases = useMemo(() => inv.purchases
    .filter((p) => inRange(p.date))
    .filter((p) => !s || [itemName(p.itemId), itemById(p.itemId)?.code, p.supplier, p.billNo].join(' ').toLowerCase().includes(s))
    .sort((a, b) => b.date.localeCompare(a.date)), [inv, from, to, q]) // eslint-disable-line
  const exps = useMemo(() => expenses
    .filter((e) => inRange(e.date))
    .filter((e) => !s || [e.note, e.category].join(' ').toLowerCase().includes(s))
    .sort((a, b) => b.date.localeCompare(a.date)), [expenses, from, to, q]) // eslint-disable-line

  // ---- money ----
  const S = {
    taxable: sum(sales, ({ t }) => t.taxable + t.insCharge),
    cgst: sum(sales, ({ t }) => t.cgst), sgst: sum(sales, ({ t }) => t.sgst), igst: sum(sales, ({ t }) => t.igst),
    total: sum(sales, ({ t }) => t.net),
    paid: sum(sales, ({ j }) => paidOf(j)),
  }
  const gstOut = S.cgst + S.sgst + S.igst
  const P = { total: sum(purchases, (p) => purchaseCalc(p).total), net: sum(purchases, (p) => purchaseCalc(p).net), gst: sum(purchases, (p) => purchaseCalc(p).gst), qty: sum(purchases, (p) => num(p.qty)) }
  const E = sum(exps, (e) => num(e.amount))

  // cost of the parts actually sold (average buying cost WITHOUT GST) -> real profit
  const sold = useMemo(() => {
    const m = {}
    sales.forEach(({ j, t }) => t.partRows.forEach((r) => {
      if (!r.itemId || !num(r.qty)) return
      const it = itemById(r.itemId)
      const o = m[r.itemId] || (m[r.itemId] = { id: r.itemId, name: it?.name || r.desc, code: it?.code || '', qty: 0, sales: 0, cost: 0 })
      o.qty += num(r.qty)
      o.sales += r.taxable
      o.cost += num(r.qty) * (it ? avgCostNet(it, inv.purchases) : 0)
    }))
    return Object.values(m).map((o) => ({ ...o, profit: o.sales - o.cost })).sort((a, b) => b.sales - a.sales)
  }, [sales, inv]) // eslint-disable-line
  const cogs = sum(sold, (o) => o.cost)
  const grossProfit = S.taxable - cogs
  const profit = grossProfit - E
  const gstPayable = gstOut - P.gst

  const received = PAY_MODES.map((m) => ({
    m, t: sum(jobs.flatMap((j) => j.payments || []).filter((p) => p.mode === m && inRange(p.date)), (p) => num(p.amount)),
  }))
  const expByCat = EXPENSE_CATEGORIES.map((c) => ({ c, t: sum(exps.filter((e) => e.category === c), (e) => num(e.amount)) })).filter((x) => x.t > 0)

  // ---- sales by staff ----
  const staffRows = useMemo(() => {
    const m = {}
    sales.forEach(({ j, t }) => {
      const k = j.soldBy || '(not set)'
      const o = m[k] || (m[k] = { name: k, inv: 0, taxable: 0, total: 0, paid: 0 })
      o.inv++; o.taxable += t.taxable + t.insCharge; o.total += t.net; o.paid += paidOf(j)
    })
    return Object.values(m).sort((a, b) => b.total - a.total)
  }, [sales])

  // ---- customers (everything about each customer in the period) ----
  const custRows = useMemo(() => {
    const m = new Map()
    jobs.filter((j) => inRange(j.createdAt) && byStaff(j)).forEach((j) => {
      const c = j.customer
      const k = (c.phone || c.name || j.id).trim().toLowerCase()
      const o = m.get(k) || { c, vehicles: new Set(), visits: 0, billed: 0, paid: 0, last: '' }
      o.c = c; o.visits++; o.billed += billNet(j); o.paid += paidOf(j)
      if (j.vehicle.no) o.vehicles.add(j.vehicle.no + (j.vehicle.model ? ' (' + j.vehicle.model + ')' : ''))
      if (day(j.createdAt) > o.last) o.last = day(j.createdAt)
      m.set(k, o)
    })
    return [...m.values()]
      .filter((o) => !s || [o.c.name, o.c.phone, o.c.address, o.c.email, o.c.pincode, o.c.state, ...o.vehicles].join(' ').toLowerCase().includes(s))
      .sort((a, b) => b.billed - a.billed)
  }, [jobs, from, to, q, staff]) // eslint-disable-line

  // ---- bookings per day (jobs created) ----
  const bookings = useMemo(() => {
    const m = {}
    jobs.filter((j) => inRange(j.createdAt) && byStaff(j)).forEach((j) => {
      const k = day(j.createdAt)
      const o = m[k] || (m[k] = { date: k, n: 0, amount: 0, who: new Set(), names: [] })
      o.n++; o.amount += billNet(j); o.who.add(j.soldBy || '(not set)'); o.names.push(j.customer.name)
    })
    return Object.values(m).sort((a, b) => b.date.localeCompare(a.date))
  }, [jobs, from, to, staff]) // eslint-disable-line

  // ---- stock movement ----
  const moves = useMemo(() => inv.items
    .filter((i) => !s || [i.name, i.code].join(' ').toLowerCase().includes(s))
    .map((i) => {
      const before = (d) => !from || d < from
      const opening = num(i.opening)
        + sum(inv.purchases.filter((p) => p.itemId === i.id && from && p.date < from), (p) => num(p.qty))
        - sum(jobs, (j) => (from && day(j.bill.invoiceDate || j.createdAt) < from ? sum(j.bill.parts.filter((r) => r.itemId === i.id), (r) => num(r.qty)) : 0))
      const bought = sum(inv.purchases.filter((p) => p.itemId === i.id && inRange(p.date)), (p) => num(p.qty))
      const soldQ = sum(jobs, (j) => (inRange(j.bill.invoiceDate || j.createdAt) ? sum(j.bill.parts.filter((r) => r.itemId === i.id), (r) => num(r.qty)) : 0))
      void before
      return { i, opening, bought, soldQ, closing: opening + bought - soldQ }
    }), [inv, jobs, from, to, q]) // eslint-disable-line
  const sm = useMemo(() => stockMap(inv, jobs), [inv, jobs])
  const stockValue = sum(inv.items, (i) => Math.max(0, sm[i.id].stock) * avgCostNet(i, inv.purchases))
  const alerts = inv.items.filter((i) => sm[i.id].stock <= num(i.minStock)).sort((a, b) => sm[a.id].stock - sm[b.id].stock)

  const doPrint = () => {
    document.body.classList.add('print-report')
    const done = () => { document.body.classList.remove('print-report'); window.removeEventListener('afterprint', done) }
    window.addEventListener('afterprint', done)
    setTimeout(() => window.print(), 100)
  }
  const stamp = `${from || 'start'}_to_${to || 'today'}`
  const exportCsv = () => {
    if (tab === 'overview') downloadCSV(`overview-${stamp}.csv`, ['Item', 'Amount'], [
      ['Sales (excluding GST)', f2(S.taxable)], ['Cost of parts sold (no GST)', f2(cogs)], ['Gross profit', f2(grossProfit)], ['Expenses', f2(E)], ['Net profit', f2(profit)],
      ['GST collected', f2(gstOut)], ['GST paid on purchases', f2(P.gst)], ['GST payable', f2(gstPayable)], ['Purchases (with GST)', f2(P.total)], ['Balance to collect', f2(Math.max(0, S.total - S.paid))], ['Stock value', f2(stockValue)]])
    if (tab === 'sales') downloadCSV(`sales-report-${stamp}.csv`, ['Invoice no', 'Date', 'Customer', 'Phone', 'Address', 'Vehicle', 'Billed by', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total', 'Paid', 'Balance'],
      sales.map(({ j, t }) => [j.bill.invoiceNo, day(j.bill.invoiceDate), j.customer.name, j.customer.phone, j.customer.address, j.vehicle.no, j.soldBy, f2(t.taxable + t.insCharge), f2(t.cgst), f2(t.sgst), f2(t.igst), t.net, paidOf(j), Math.max(0, t.net - paidOf(j))]))
    if (tab === 'purchases') downloadCSV(`purchase-report-${stamp}.csv`, ['Date', 'Supplier', 'Bill no', 'Item', 'Item no', 'Qty', 'Rate', 'Cost without GST', 'GST', 'Total'],
      purchases.map((p) => [p.date, p.supplier, p.billNo, itemName(p.itemId), itemById(p.itemId)?.code || '', p.qty, p.rate, f2(purchaseCalc(p).net), f2(purchaseCalc(p).gst), f2(purchaseCalc(p).total)]))
    if (tab === 'expenses') downloadCSV(`expense-report-${stamp}.csv`, ['Date', 'Category', 'Details', 'Mode', 'Amount'], exps.map((e) => [e.date, e.category, e.note, e.mode, e.amount]))
    if (tab === 'stock') downloadCSV(`stock-movement-${stamp}.csv`, ['Item no', 'Item', 'Opening', 'Purchased', 'Sold', 'Closing'], moves.map((m) => [m.i.code, m.i.name, m.opening, m.bought, m.soldQ, m.closing]))
    if (tab === 'items') downloadCSV(`top-items-${stamp}.csv`, ['Item no', 'Item', 'Qty sold', 'Sales (no GST)', 'Cost (no GST)', 'Profit'], sold.map((o) => [o.code, o.name, o.qty, f2(o.sales), f2(o.cost), f2(o.profit)]))
    if (tab === 'customers') downloadCSV(`customers-${stamp}.csv`, ['Customer', 'Phone', 'Email', 'Address', 'Pincode', 'State', 'GSTIN', 'Vehicles', 'Visits', 'Total billed', 'Paid', 'Balance', 'Last visit'],
      custRows.map((o) => [[o.c.title, o.c.name].filter(Boolean).join(' '), o.c.phone, o.c.email, o.c.address, o.c.pincode, o.c.state, o.c.gstin, [...o.vehicles].join('; '), o.visits, f2(o.billed), f2(o.paid), f2(Math.max(0, o.billed - o.paid)), o.last]))
    if (tab === 'bookings') downloadCSV(`bookings-${stamp}.csv`, ['Date', 'Bookings', 'Amount', 'Billed by', 'Customers'], bookings.map((b) => [b.date, b.n, f2(b.amount), [...b.who].join(' / '), b.names.join(', ')]))
    if (tab === 'profit') downloadCSV(`profit-report-${stamp}.csv`, ['Item', 'Amount'], [
      ['Sales (excluding GST)', f2(S.taxable)], ['Cost of parts sold (no GST)', f2(cogs)], ['Gross profit', f2(grossProfit)], ['Expenses', f2(E)], ['Net profit', f2(profit)],
      ['CGST collected', f2(S.cgst)], ['SGST collected', f2(S.sgst)], ['IGST collected', f2(S.igst)], ['GST paid on purchases (input)', f2(P.gst)], ['GST payable', f2(gstPayable)]])
  }

  const tabs = [['overview', 'Overview', null], ['sales', 'Sales report', sales.length], ['purchases', 'Purchase report', purchases.length], ['expenses', 'Expense report', exps.length],
    ['stock', 'Stock movement', moves.length], ['items', 'Top items', sold.length], ['bookings', 'Bookings per day', bookings.length], ['customers', 'Customer report', custRows.length], ['profit', 'Profit & GST', null]]
  const setRange = (f, t) => { setFrom(f); setTo(t) }
  const t0 = todayStr()
  const d = new Date(); const lastM = new Date(d.getFullYear(), d.getMonth() - 1, 1)
  const iso = (x) => new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  const staffTabs = ['overview', 'sales', 'items', 'bookings', 'customers', 'profit']

  return (
    <div className="page report">
      <div className="topbar no-print">
        <div><h2>Reports</h2><div className="hint">Pick a date range, search or filter by staff. Every report can be downloaded (CSV) or printed.</div></div>
        <div className="spacer" />
        <button className="btn" onClick={exportCsv}>Download CSV</button>
        <button className="btn primary" onClick={doPrint}>Print report</button>
      </div>

      <div className="filters no-print">
        <F label="From date" type="date" value={from} onChange={setFrom} />
        <F label="To date" type="date" value={to} onChange={setTo} />
        <label className="f"><span>Search</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Customer, vehicle, item, supplier…" /></label>
        {staffTabs.includes(tab) && <F label="Billed by (staff)" value={staff} onChange={setStaff} options={['All', ...staffNames, '(not set)']} />}
        <div className="quick-range">
          <button className="btn small" onClick={() => setRange(t0, t0)}>Today</button>
          <button className="btn small" onClick={() => setRange(monthStart(), t0)}>This month</button>
          <button className="btn small" onClick={() => setRange(iso(lastM), iso(new Date(d.getFullYear(), d.getMonth(), 0)))}>Last month</button>
          <button className="btn small" onClick={() => setRange('', '')}>All time</button>
        </div>
      </div>

      <div className="chips no-print">
        {tabs.map(([k, label, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label} {n !== null && <em>{n}</em>}</button>)}
      </div>

      <div className="print-title">
        <b>{shop.shopName}</b> – {tabs.find((x) => x[0] === tab)[1]}<br />
        <span>Period: {from ? fmtDate(from) : 'start'} to {to ? fmtDate(to) : 'today'}{staff !== 'All' && staffTabs.includes(tab) ? ' · Billed by: ' + staff : ''}</span>
      </div>

      {tab === 'overview' && (
        <>
          <div className="stats s4">
            <div className="stat"><b>{inr(S.taxable)}</b><span>Sales (excl. GST) · {sales.length} invoices</span></div>
            <div className="stat warn"><b>{inr(P.total)}</b><span>Purchases (with GST)</span></div>
            <div className="stat warn"><b>{inr(E)}</b><span>Expenses</span></div>
            <div className={'stat ' + (profit >= 0 ? 'ok' : 'bad')}><b>{inr(profit)}</b><span>{profit >= 0 ? 'Net profit' : 'Net loss'}</span></div>
          </div>
          <div className="stats s4">
            <div className="stat"><b>{inr(gstPayable)}</b><span>GST payable (collected − paid on purchases)</span></div>
            <div className="stat bad"><b>{inr(Math.max(0, S.total - S.paid))}</b><span>Still to collect from customers</span></div>
            <div className="stat"><b>{inr(stockValue)}</b><span>Stock value (cost, no GST)</span></div>
            <div className={'stat ' + (alerts.length ? 'warn' : 'ok')}><b>{alerts.length}</b><span>Items low / out / short</span></div>
          </div>
          <div className="dash-grid">
            <section className="card">
              <div className="card-h"><h3>Sales by staff</h3></div>
              <table className="calc"><thead><tr><th>Staff</th><th className="r">Invoices</th><th className="r">Sales (no GST)</th><th className="r">Total billed</th><th className="r">Collected</th></tr></thead>
                <tbody>
                  {staffRows.map((r) => <tr key={r.name}><td>{r.name}</td><td className="r">{r.inv}</td><td className="r">{money(r.taxable)}</td><td className="r">{money(r.total)}</td><td className="r">{money(r.paid)}</td></tr>)}
                  {!staffRows.length && <tr><td colSpan="5" className="hint">No sales in this period.</td></tr>}
                </tbody></table>
            </section>
            <section className="card">
              <div className="card-h"><h3>Top items sold</h3></div>
              <table className="calc"><thead><tr><th>Item</th><th className="r">Qty</th><th className="r">Sales</th><th className="r">Profit</th></tr></thead>
                <tbody>
                  {sold.slice(0, 5).map((o) => <tr key={o.id}><td>{o.name}</td><td className="r">{o.qty}</td><td className="r">{money(o.sales)}</td><td className="r">{money(o.profit)}</td></tr>)}
                  {!sold.length && <tr><td colSpan="4" className="hint">No parts sold in this period.</td></tr>}
                </tbody></table>
            </section>
          </div>
          <div className="dash-grid">
            <section className="card">
              <div className="card-h"><h3>Bookings per day</h3></div>
              <table className="calc"><thead><tr><th>Date</th><th className="r">Bookings</th><th className="r">Amount</th></tr></thead>
                <tbody>
                  {bookings.slice(0, 6).map((b) => <tr key={b.date}><td>{fmtDate(b.date)}</td><td className="r">{b.n}</td><td className="r">{money(b.amount)}</td></tr>)}
                  {!bookings.length && <tr><td colSpan="3" className="hint">No bookings in this period.</td></tr>}
                </tbody></table>
            </section>
            <section className="card">
              <div className="card-h"><h3>Stock alerts</h3></div>
              <table className="calc"><tbody>
                {alerts.slice(0, 6).map((i) => <tr key={i.id}><td>{i.name} <span className="sub">{i.code}</span></td><td className="r"><span className={'stock ' + (sm[i.id].stock > 0 ? 'okk' : sm[i.id].stock === 0 ? 'low' : 'out')}>{sm[i.id].stock}</span></td></tr>)}
                {!alerts.length && <tr><td className="hint">All items are in stock.</td></tr>}
              </tbody></table>
            </section>
          </div>
        </>
      )}

      {tab === 'sales' && (
        <>
          <div className="stats s4">
            <div className="stat"><b>{sales.length}</b><span>Invoices</span></div>
            <div className="stat"><b>{inr(S.taxable)}</b><span>Sales (excl. GST)</span></div>
            <div className="stat"><b>{inr(gstOut)}</b><span>GST collected</span></div>
            <div className="stat ok"><b>{inr(S.total)}</b><span>Total billed</span></div>
          </div>
          <div className="card tbl">
            <table>
              <thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Phone</th><th>Address</th><th>Vehicle</th><th>Billed by</th><th className="r">Taxable</th><th className="r">CGST</th><th className="r">SGST</th><th className="r">IGST</th><th className="r">Total</th><th className="r">Paid</th><th className="r">Balance</th></tr></thead>
              <tbody>
                {sales.map(({ j, t }) => (
                  <tr key={j.id}>
                    <td><b>{j.bill.invoiceNo}</b></td><td className="nw">{fmtDate(j.bill.invoiceDate)}</td><td>{j.customer.name}</td><td className="nw">{j.customer.phone}</td><td className="sub">{j.customer.address}</td><td>{j.vehicle.no}</td><td>{j.soldBy}</td>
                    <td className="r">{money(t.taxable + t.insCharge)}</td><td className="r">{money(t.cgst, true)}</td><td className="r">{money(t.sgst, true)}</td><td className="r">{money(t.igst, true)}</td>
                    <td className="r"><b>{money(t.net)}</b></td><td className="r">{money(paidOf(j), true)}</td><td className="r">{money(Math.max(0, t.net - paidOf(j)), true)}</td>
                  </tr>
                ))}
                {!sales.length && <tr><td colSpan="14" className="empty">No sales in this period.</td></tr>}
                {sales.length > 0 && <tr className="totrow"><td colSpan="7">TOTAL</td><td className="r">{money(S.taxable)}</td><td className="r">{money(S.cgst)}</td><td className="r">{money(S.sgst)}</td><td className="r">{money(S.igst)}</td><td className="r">{money(S.total)}</td><td className="r">{money(S.paid)}</td><td className="r">{money(Math.max(0, S.total - S.paid))}</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'purchases' && (
        <>
          <div className="stats s4">
            <div className="stat"><b>{purchases.length}</b><span>Purchase entries ({P.qty} pcs)</span></div>
            <div className="stat"><b>{inr(P.net)}</b><span>Cost without GST</span></div>
            <div className="stat"><b>{inr(P.gst)}</b><span>GST paid (input credit)</span></div>
            <div className="stat warn"><b>{inr(P.total)}</b><span>Total purchases</span></div>
          </div>
          <div className="card tbl">
            <table>
              <thead><tr><th>Date</th><th>Supplier</th><th>Bill no</th><th>Item</th><th className="r">Qty</th><th className="r">Rate</th><th className="r">Cost (no GST)</th><th className="r">GST</th><th className="r">Total</th></tr></thead>
              <tbody>
                {purchases.map((p) => {
                  const c = purchaseCalc(p)
                  return <tr key={p.id}><td className="nw">{fmtDate(p.date)}</td><td>{p.supplier}</td><td>{p.billNo}</td><td><b>{itemName(p.itemId)}</b> <span className="sub">{itemById(p.itemId)?.code}</span></td><td className="r">{p.qty}</td><td className="r">{money(num(p.rate))}</td><td className="r">{money(c.net)}</td><td className="r">{money(c.gst)}</td><td className="r">{money(c.total)}</td></tr>
                })}
                {!purchases.length && <tr><td colSpan="9" className="empty">No purchases in this period.</td></tr>}
                {purchases.length > 0 && <tr className="totrow"><td colSpan="6">TOTAL</td><td className="r">{money(P.net)}</td><td className="r">{money(P.gst)}</td><td className="r">{money(P.total)}</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'expenses' && (
        <>
          <div className="stats s3">
            <div className="stat"><b>{exps.length}</b><span>Entries</span></div>
            <div className="stat warn"><b>{inr(E)}</b><span>Total expenses</span></div>
            <div className="stat"><b>{expByCat[0]?.c || '—'}</b><span>Biggest category</span></div>
          </div>
          {expByCat.length > 0 && <div className="cat-chips">{expByCat.map((x) => <span key={x.c}>{x.c}: <b>{inr(x.t)}</b></span>)}</div>}
          <div className="card tbl">
            <table>
              <thead><tr><th>Date</th><th>Category</th><th>Details</th><th>Mode</th><th className="r">Amount</th></tr></thead>
              <tbody>
                {exps.map((e) => <tr key={e.id}><td className="nw">{fmtDate(e.date)}</td><td>{e.category}</td><td>{e.note}</td><td>{e.mode}</td><td className="r">{money(num(e.amount))}</td></tr>)}
                {!exps.length && <tr><td colSpan="5" className="empty">No expenses in this period.</td></tr>}
                {exps.length > 0 && <tr className="totrow"><td colSpan="4">TOTAL</td><td className="r">{money(E)}</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'stock' && (
        <div className="card tbl">
          <table>
            <thead><tr><th>Item no</th><th>Item</th><th className="r">Opening</th><th className="r">Purchased</th><th className="r">Sold</th><th className="r">Closing</th><th>Available</th></tr></thead>
            <tbody>
              {moves.map(({ i, opening, bought, soldQ, closing }) => (
                <tr key={i.id}><td className="nw">{i.code}</td><td><b>{i.name}</b></td><td className="r">{opening}</td><td className="r">{bought}</td><td className="r">{soldQ}</td><td className="r"><b>{closing}</b></td>
                  <td><span className={'stock ' + (sm[i.id].stock > 0 ? 'okk' : sm[i.id].stock === 0 ? 'low' : 'out')}>{sm[i.id].stock}</span></td></tr>
              ))}
              {!moves.length && <tr><td colSpan="7" className="empty">No items.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'items' && (
        <div className="card tbl">
          <table>
            <thead><tr><th>Item no</th><th>Item</th><th className="r">Qty sold</th><th className="r">Sales (no GST)</th><th className="r">Cost (no GST)</th><th className="r">Profit</th></tr></thead>
            <tbody>
              {sold.map((o) => <tr key={o.id}><td className="nw">{o.code}</td><td><b>{o.name}</b></td><td className="r">{o.qty}</td><td className="r">{money(o.sales)}</td><td className="r">{money(o.cost)}</td><td className="r"><b>{money(o.profit)}</b></td></tr>)}
              {!sold.length && <tr><td colSpan="6" className="empty">No parts sold in this period.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'customers' && (
        <>
          <div className="stats s4">
            <div className="stat"><b>{custRows.length}</b><span>Customers</span></div>
            <div className="stat"><b>{sum(custRows, (o) => o.visits)}</b><span>Visits</span></div>
            <div className="stat"><b>{inr(sum(custRows, (o) => o.billed))}</b><span>Total billed</span></div>
            <div className="stat bad"><b>{inr(sum(custRows, (o) => Math.max(0, o.billed - o.paid)))}</b><span>Balance to collect</span></div>
          </div>
          <div className="card tbl">
            <table>
              <thead><tr><th>Customer</th><th>Phone</th><th>Address</th><th>Vehicles</th><th className="r">Visits</th><th className="r">Billed</th><th className="r">Paid</th><th className="r">Balance</th><th>Last visit</th></tr></thead>
              <tbody>
                {custRows.map((o) => (
                  <tr key={(o.c.phone || o.c.name) + o.last}>
                    <td><b>{[o.c.title, o.c.name].filter(Boolean).join(' ')}</b><div className="sub">{o.c.email}</div></td>
                    <td className="nw">{o.c.phone}</td>
                    <td className="sub">{[o.c.address, o.c.pincode, o.c.state].filter(Boolean).join(', ')}</td>
                    <td className="sub">{[...o.vehicles].join(', ')}</td>
                    <td className="r">{o.visits}</td><td className="r">{money(o.billed)}</td><td className="r">{money(o.paid, true)}</td>
                    <td className="r">{o.billed - o.paid > 0.5 ? <b className="badc">{money(o.billed - o.paid)}</b> : <span className="okc">0.00</span>}</td>
                    <td className="nw">{fmtDate(o.last)}</td>
                  </tr>
                ))}
                {!custRows.length && <tr><td colSpan="9" className="empty">No customers in this period.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'bookings' && (
        <div className="card tbl">
          <table>
            <thead><tr><th>Date</th><th className="r">Bookings</th><th className="r">Amount</th><th>Billed by</th><th>Customers</th></tr></thead>
            <tbody>
              {bookings.map((b) => <tr key={b.date}><td className="nw">{fmtDate(b.date)}</td><td className="r"><b>{b.n}</b></td><td className="r">{money(b.amount)}</td><td>{[...b.who].join(', ')}</td><td className="sub">{b.names.join(', ')}</td></tr>)}
              {!bookings.length && <tr><td colSpan="5" className="empty">No bookings in this period.</td></tr>}
              {bookings.length > 0 && <tr className="totrow"><td>TOTAL</td><td className="r">{sum(bookings, (b) => b.n)}</td><td className="r">{money(sum(bookings, (b) => b.amount))}</td><td colSpan="2"></td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'profit' && (
        <>
          <div className="stats s4">
            <div className="stat"><b>{inr(S.taxable)}</b><span>Sales (excl. GST)</span></div>
            <div className="stat warn"><b>{inr(cogs)}</b><span>Cost of parts sold (no GST)</span></div>
            <div className="stat warn"><b>{inr(E)}</b><span>Expenses</span></div>
            <div className={'stat ' + (profit >= 0 ? 'ok' : 'bad')}><b>{inr(profit)}</b><span>{profit >= 0 ? 'Profit' : 'Loss'}</span></div>
          </div>
          <div className="dash-grid">
            <section className="card">
              <div className="card-h"><h3>Profit calculation</h3></div>
              <table className="calc">
                <tbody>
                  <tr><td>Sales – parts and labour, GST taken out</td><td className="r">{money(S.taxable)}</td></tr>
                  <tr><td>Less: buying cost of the parts sold – GST taken out</td><td className="r">- {money(cogs)}</td></tr>
                  <tr className="totrow"><td>Gross profit</td><td className="r">{money(grossProfit)}</td></tr>
                  <tr><td>Less: Expenses (shop, salary, etc.)</td><td className="r">- {money(E)}</td></tr>
                  <tr className="totrow"><td>{profit >= 0 ? 'Net profit' : 'Net loss'}</td><td className="r">{money(profit)}</td></tr>
                </tbody>
              </table>
              <p className="hint" style={{ marginTop: 8 }}>GST is never counted as profit. Example: an item bought for ₹250 (GST included) costs ₹211.86 without GST. Sold for ₹500 (GST included), the sale without GST is ₹423.73, so the profit is about ₹211.86.</p>
            </section>
            <section className="card">
              <div className="card-h"><h3>GST (18% = CGST 9% + SGST 9%; IGST for other states)</h3></div>
              <table className="calc">
                <tbody>
                  <tr><td>CGST collected</td><td className="r">{money(S.cgst)}</td></tr>
                  <tr><td>SGST collected</td><td className="r">{money(S.sgst)}</td></tr>
                  <tr><td>IGST collected (other state customers)</td><td className="r">{money(S.igst)}</td></tr>
                  <tr className="totrow"><td>Total GST collected</td><td className="r">{money(gstOut)}</td></tr>
                  <tr><td>Less: GST already paid on purchases</td><td className="r">- {money(P.gst)}</td></tr>
                  <tr className="totrow"><td>GST payable to government</td><td className="r">{money(gstPayable)}</td></tr>
                </tbody>
              </table>
            </section>
          </div>
          <div className="dash-grid">
            <section className="card">
              <div className="card-h"><h3>Money received in this period</h3></div>
              <table className="calc">
                <tbody>
                  {received.map((r) => <tr key={r.m}><td>{r.m}</td><td className="r">{money(r.t)}</td></tr>)}
                  <tr className="totrow"><td>Total received</td><td className="r">{money(sum(received, (r) => r.t))}</td></tr>
                  <tr><td>Balance still to collect (these invoices)</td><td className="r">{money(Math.max(0, S.total - S.paid))}</td></tr>
                </tbody>
              </table>
            </section>
            <section className="card">
              <div className="card-h"><h3>Expenses by category</h3></div>
              <table className="calc">
                <tbody>
                  {expByCat.map((x) => <tr key={x.c}><td>{x.c}</td><td className="r">{money(x.t)}</td></tr>)}
                  {!expByCat.length && <tr><td colSpan="2" className="hint">No expenses in this period.</td></tr>}
                </tbody>
              </table>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
