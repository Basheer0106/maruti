import { useMemo, useState } from 'react'
import { F, Modal, downloadCSV } from './ui.jsx'
import { avgCostNet, fmtDate, itemCodeOf, money, num, purchaseCalc, stockMap, todayStr, uid } from './utils.js'

const inr = (n) => '₹' + money(n).replace('.00', '')
const blankItem = () => ({ id: uid(), code: '', name: '', partNo: '', hsn: '', unit: 'Nos', buyPrice: '', sellPrice: '', minStock: '2', opening: '0' })

const nextCode = (items) => itemCodeOf(items.reduce((m, i) => Math.max(m, parseInt(String(i.code || '').replace(/\D/g, ''), 10) || 0), 0) + 1)

// Shared by the Inventory page and the invoice page ("Add stock" from the shortage pop-up).
export function applyPurchase(setInv, purchase, newItem) {
  const { partNo, ...p } = purchase // the part number belongs to the item, not to the purchase line
  setInv((d) => {
    let items = d.items
    let itemId = p.itemId
    if (newItem) {
      const it = { ...blankItem(), code: nextCode(items), name: newItem.name.trim(), hsn: newItem.hsn, partNo: String(partNo || '').trim(), sellPrice: newItem.sellPrice, buyPrice: p.rate, opening: '0' }
      itemId = it.id
      items = [...items, it]
    } else {
      items = items.map((x) => (x.id === itemId ? { ...x, buyPrice: p.rate, partNo: String(partNo ?? x.partNo ?? '').trim() } : x))
    }
    return { items, purchases: [...d.purchases, { ...p, itemId }] }
  })
}

function ItemModal({ item, onSave, onClose }) {
  const [it, setIt] = useState(item)
  const u = (k) => (v) => setIt({ ...it, [k]: v })
  return (
    <Modal title={item.name ? 'Edit item' : 'Add inventory item'} onClose={onClose}>
      <div className="fgrid">
        <F label="Item / part name" maxLength={100} span={2} required value={it.name} onChange={u('name')} />
        <div className="f"><span>Item no</span><div className="readonly">{it.code || 'auto'}</div></div>
        <F label="Part no" maxLength={40} value={it.partNo} onChange={u('partNo')} />
        <F label="HSN / SAC" maxLength={8} digits value={it.hsn} onChange={u('hsn')} />
        <F label="Unit" value={it.unit} onChange={u('unit')} options={['Nos', 'Ltr', 'Set', 'Kg', 'Mtr']} />
        <F label="Opening stock" type="number" value={it.opening} onChange={u('opening')} />
        <F label="Buying price (incl. GST)" type="number" value={it.buyPrice} onChange={u('buyPrice')} />
        <F label="Selling price (per unit)" type="number" value={it.sellPrice} onChange={u('sellPrice')} />
        <F label="Low-stock alert at" type="number" value={it.minStock} onChange={u('minStock')} />
      </div>
      <div className="modal-actions">
        <div className="spacer" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!it.name.trim()} onClick={() => onSave(it)}>Save item</button>
      </div>
    </Modal>
  )
}

export function PurchaseModal({ items, onSave, onClose, defaultItemId }) {
  const today = todayStr()
  const [p, setP] = useState({ id: uid(), date: today, supplier: '', billNo: '', itemId: defaultItemId || items[0]?.id || '__new', partNo: items.find((i) => i.id === (defaultItemId || items[0]?.id))?.partNo || '', qty: '', rate: items.find((i) => i.id === defaultItemId)?.buyPrice || '', gst: '18', inc: true })
  const [ni, setNi] = useState({ name: '', hsn: '', sellPrice: '' })
  const u = (k) => (v) => setP({ ...p, [k]: v })
  const isNew = p.itemId === '__new'
  const amount = num(p.qty) * num(p.rate)
  const calc = purchaseCalc(p)
  const ok = num(p.qty) > 0 && num(p.rate) >= 0 && p.rate !== '' && (!isNew || ni.name.trim()) && p.date && p.date <= today
  return (
    <Modal title="Add purchase (stock in)" onClose={onClose}>
      <div className="fgrid">
        <F label="Purchase date" type="date" max={today} value={p.date} onChange={u('date')} />
        <F label="Supplier" maxLength={80} span={2} value={p.supplier} onChange={u('supplier')} placeholder="Shop / dealer name" />
        <F label="Supplier bill no" maxLength={30} value={p.billNo} onChange={u('billNo')} />
        <F label="Item" span={2} value={p.itemId} onChange={(v) => setP({ ...p, itemId: v, partNo: items.find((i) => i.id === v)?.partNo || '' })} options={[...items.map((i) => [i.id, i.name]), ['__new', '+ New item…']]} />
        {isNew && (
          <>
            <F label="New item name" maxLength={100} span={2} required value={ni.name} onChange={(v) => setNi({ ...ni, name: v })} />
            <F label="HSN / SAC" maxLength={8} digits value={ni.hsn} onChange={(v) => setNi({ ...ni, hsn: v })} />
            <F label="Selling price" type="number" value={ni.sellPrice} onChange={(v) => setNi({ ...ni, sellPrice: v })} />
          </>
        )}
        <F label="Part number" maxLength={40} span={3} value={p.partNo} onChange={u('partNo')} placeholder="Manufacturer / supplier part number" />
        <F label="Quantity" type="number" required value={p.qty} onChange={u('qty')} />
        <F label="Buying rate (per unit)" type="number" required value={p.rate} onChange={u('rate')} />
        <F label="GST %" type="number" value={p.gst} onChange={u('gst')} />
        <F label="Rate includes GST?" value={p.inc ? 'Yes – rate has GST' : 'No – add GST on top'} onChange={(v) => setP({ ...p, inc: v.startsWith('Yes') })} options={['Yes – rate has GST', 'No – add GST on top']} />
        <div className="f"><span>Total paid to supplier</span><div className="readonly">{money(calc.total)}</div></div>
        <div className="f"><span>Cost without GST</span><div className="readonly">{money(calc.net)}</div></div>
        <div className="f"><span>GST in this bill (input credit)</span><div className="readonly">{money(calc.gst)}</div></div>
      </div>
      <div className="modal-actions">
        <span className="hint">{p.date > today ? 'Future dates are not allowed.' : ''}</span>
        <div className="spacer" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={() => onSave(p, isNew ? ni : null)}>Add purchase</button>
      </div>
    </Modal>
  )
}

export default function Inventory({ inv, setInv, jobs, toast, canEdit = true }) {
  const [stockFor, setStockFor] = useState(null)
  const [tab, setTab] = useState('stock')
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [editItem, setEditItem] = useState(null)
  const [addPurchase, setAddPurchase] = useState(false)
  const sm = useMemo(() => stockMap(inv, jobs), [inv, jobs])
  const itemName = (id) => inv.items.find((i) => i.id === id)?.name || '(deleted item)'
  const s = q.trim().toLowerCase()
  const items = inv.items.filter((i) => !s || [i.name, i.code, i.partNo, i.hsn].join(' ').toLowerCase().includes(s))
  const purchases = inv.purchases
    .filter((p) => (!from || p.date >= from) && (!to || p.date <= to))
    .filter((p) => !s || [itemName(p.itemId), p.supplier, p.billNo].join(' ').toLowerCase().includes(s))
    .sort((a, b) => b.date.localeCompare(a.date))
  const low = inv.items.filter((i) => sm[i.id].stock <= num(i.minStock)).length
  const short = inv.items.filter((i) => sm[i.id].stock < 0).length
  const value = inv.items.reduce((t, i) => t + Math.max(0, sm[i.id].stock) * avgCostNet(i, inv.purchases), 0)
  const purchaseTotal = purchases.reduce((t, p) => t + purchaseCalc(p).total, 0)

  const saveItem = (it) => {
    setInv((d) => {
      const exists = d.items.some((x) => x.id === it.id)
      const saved = exists || it.code ? it : { ...it, code: nextCode(d.items) }
      return { ...d, items: exists ? d.items.map((x) => (x.id === it.id ? saved : x)) : [...d.items, saved] }
    })
    setEditItem(null); toast('Item saved')
  }
  const savePurchase = (p, newItem) => {
    applyPurchase(setInv, p, newItem)
    setAddPurchase(false); setStockFor(null); toast('Purchase added – stock updated')
  }

  return (
    <div className="page">
      <div className="topbar">
        <div><h2>Inventory</h2><div className="hint">Add purchases to increase stock. Parts sold on a bill reduce stock automatically.</div></div>
        <div className="spacer" />
        <input className="search" placeholder="Search item name or item no (e.g. tyre)…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn" onClick={() => (tab === 'purchases'
          ? downloadCSV('purchases.csv', ['Date', 'Supplier', 'Bill no', 'Item no', 'Item', 'Qty', 'Rate', 'GST %', 'Cost without GST', 'GST', 'Total'], purchases.map((p) => [p.date, p.supplier, p.billNo, inv.items.find((i) => i.id === p.itemId)?.code || '', itemName(p.itemId), p.qty, p.rate, p.gst ?? 18, purchaseCalc(p).net.toFixed(2), purchaseCalc(p).gst.toFixed(2), purchaseCalc(p).total.toFixed(2)]))
          : downloadCSV('inventory-stock.csv', ['Item no', 'Item', 'HSN', 'Purchased', 'Sold', 'Available', 'Buying price', 'Selling price'], items.map((i) => [i.code, i.name, i.hsn, sm[i.id].in, sm[i.id].out, sm[i.id].stock, i.buyPrice, i.sellPrice])))}>Download CSV</button>
        {canEdit && <button className="btn" onClick={() => setEditItem(blankItem())}>+ Add item</button>}
        {canEdit && <button className="btn primary" onClick={() => setAddPurchase(true)}>+ Add purchase</button>}
      </div>
      <div className="stats s4">
        <div className="stat"><b>{inv.items.length}</b><span>Items</span></div>
        <div className={'stat ' + (short ? 'bad' : low ? 'warn' : 'ok')}><b>{low}</b><span>Low / out of stock{short ? ` (${short} short)` : ''}</span></div>
        <div className="stat"><b>{inr(value)}</b><span>Stock value (cost, no GST)</span></div>
        <div className="stat"><b>{inr(inv.purchases.reduce((t, p) => t + purchaseCalc(p).total, 0))}</b><span>Total purchases (with GST)</span></div>
      </div>
      <div className="chips">
        <button className={tab === 'stock' ? 'on' : ''} onClick={() => setTab('stock')}>Stock <em>{inv.items.length}</em></button>
        <button className={tab === 'purchases' ? 'on' : ''} onClick={() => setTab('purchases')}>Purchases <em>{inv.purchases.length}</em></button>
      </div>

      {tab === 'stock' && (
        <div className="card tbl">
          <table>
            <thead><tr><th>Item</th><th>Item no</th><th>HSN</th><th className="r">Purchased</th><th className="r">Sold</th><th>Available</th><th className="r">Price</th><th></th></tr></thead>
            <tbody>
              {items.map((i) => {
                const m = sm[i.id]
                return (
                  <tr key={i.id}>
                    <td><b>{i.name}</b>{i.partNo && <div className="sub">Part no: {i.partNo}</div>}</td>
                    <td className="nw">{i.code}</td><td className="nw">{i.hsn}</td>
                    <td className="r">{m.in}</td><td className="r">{m.out}</td>
                    <td><span className={'stock ' + (m.stock > 0 ? 'okk' : m.stock === 0 ? 'low' : 'out')}>{m.stock > 0 ? `Avail · ${m.stock} ${i.unit === 'Nos' ? 'pcs' : i.unit}` : m.stock === 0 ? '0 · Out of stock' : `${m.stock} · Short`}</span></td>
                    <td className="r">{money(num(i.sellPrice), true)}</td>
                    <td className="acts">
                      {canEdit && <button className="btn small primary" onClick={() => setStockFor(i.id)}>+ Add</button>}
                      {canEdit && <button className="btn small" onClick={() => setEditItem(i)}>Edit</button>}
                      {canEdit && <button className="btn small danger" onClick={() => window.confirm(`Delete ${i.name}? Its purchase history stays but will show as deleted.`) && setInv((d) => ({ ...d, items: d.items.filter((x) => x.id !== i.id) }))}>Delete</button>}
                    </td>
                  </tr>
                )
              })}
              {!items.length && <tr><td colSpan="8" className="empty">{inv.items.length ? 'No item matches your search.' : 'No items yet. Click “+ Add purchase” to add stock.'}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'purchases' && (
        <>
          <div className="filters">
            <F label="From date" type="date" value={from} onChange={setFrom} />
            <F label="To date" type="date" value={to} onChange={setTo} />
            <button className="btn small" onClick={() => { setFrom(''); setTo('') }}>Clear dates</button>
            <div className="spacer" />
            <b>Total: {inr(purchaseTotal)}</b>
          </div>
          <div className="card tbl">
            <table>
              <thead><tr><th>Date</th><th>Supplier</th><th>Bill no</th><th>Item</th><th className="r">Qty</th><th className="r">Rate</th><th className="r">GST</th><th className="r">Total</th><th></th></tr></thead>
              <tbody>
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td className="nw">{fmtDate(p.date)}</td><td className="nw">{p.supplier}</td><td className="nw">{p.billNo}</td><td className="nw"><b>{itemName(p.itemId)}</b></td>
                    <td className="r">{p.qty}</td><td className="r">{money(num(p.rate))}</td><td className="r">{money(purchaseCalc(p).gst)}</td><td className="r">{money(purchaseCalc(p).total)}</td>
                    <td className="acts">{canEdit && <button className="btn small danger" onClick={() => window.confirm('Delete this purchase? Stock will go down.') && setInv((d) => ({ ...d, purchases: d.purchases.filter((x) => x.id !== p.id) }))}>Delete</button>}</td>
                  </tr>
                ))}
                {!purchases.length && <tr><td colSpan="9" className="empty">No purchases in this range.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
      {editItem && <ItemModal item={editItem} onSave={saveItem} onClose={() => setEditItem(null)} />}
      {(addPurchase || stockFor) && <PurchaseModal items={inv.items} defaultItemId={stockFor} onSave={savePurchase} onClose={() => { setAddPurchase(false); setStockFor(null) }} />}
    </div>
  )
}
