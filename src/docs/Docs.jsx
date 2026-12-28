import QRCode from 'qrcode'
import { ACCESSORIES, amountInWords, calcBill, calcEstimate, fmtDate, fmtDateTime, money, num, paidOf } from '../utils.js'

const pad = (arr, n, make) => {
  const out = [...arr]
  while (out.length < n) out.push(make())
  return out
}

function Header({ shop, logo = '/logo.png' }) {
  return (
    <div className="dh">
      <img src={logo} alt="" className="dh-logo" />
      <div className="dh-text">
        <div className="dh-name">{shop.shopName}</div>
        {shop.tagline && <div className="dh-tag">{shop.tagline}</div>}
        <div>{shop.address}</div>
        <div>
          PH: {shop.phone}
          {shop.email ? ` | ${shop.email}` : ''}
          {shop.gstin ? ` | GSTIN: ${shop.gstin}` : ''}
        </div>
      </div>
    </div>
  )
}

const Row = ({ label, children, wide }) => (
  <tr>
    <th className={wide ? 'w-wide' : ''}>{label}</th>
    <td>{children}</td>
  </tr>
)

const Sign = ({ left = 'Customer Signature', right = 'Authorised Signature' }) => (
  <div className="signs">
    <div>{left}</div>
    <div>{right}</div>
  </div>
)

// scan-to-pay QR code drawn as SVG (needs the shop's UPI ID in Settings)
function UpiQr({ text }) {
  const q = QRCode.create(text, { errorCorrectionLevel: 'M' })
  const n = q.modules.size
  let path = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`
  return (
    <svg className="upi-qr" viewBox={`-2 -2 ${n + 4} ${n + 4}`} shapeRendering="crispEdges" role="img" aria-label="UPI QR code">
      <rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}

// Bank details (left) and terms & conditions (right), side by side on the invoice
function BankAndTerms({ shop, job, due, note }) {
  const b = shop.bank || {}
  const lines = String(shop.terms || '').split('\n').map((x) => x.trim()).filter(Boolean)
  const hasBank = b.accountNo || b.ifsc
  const upi = String(b.upiId || '').trim()
  // UPI ID if the shop has one; otherwise pay straight to the bank account (account number + IFSC)
  const payTo = upi || (b.accountNo && b.ifsc ? `${String(b.accountNo).trim()}@${String(b.ifsc).trim().toUpperCase()}.ifsc.npci` : '')
  const link = payTo ? `upi://pay?pa=${payTo}&pn=${encodeURIComponent(b.accountName || shop.shopName || '')}&cu=INR${due > 0 ? '&am=' + due : ''}&tn=${encodeURIComponent(note || '')}` : ''
  return (
    <div className="bt">
      {hasBank && (
        <div className="bt-bank">
          <b className="bt-title">Bank Details</b>
          <div className="bt-body">
            {link && (
              <div className="bt-qr"><UpiQr text={link} /><span className="upi-badge">
                <svg className="upi-mark" viewBox="0 0 44 18" aria-hidden="true"><text x="0" y="14" fontSize="15" fontWeight="800" fontStyle="italic" fontFamily="Arial, sans-serif" fill="#4a4a4a">UP</text><text x="21" y="14" fontSize="15" fontWeight="800" fontStyle="italic" fontFamily="Arial, sans-serif" fill="#4a4a4a">I</text><path d="M29 2.5 36 9l-7 6.5z" fill="#e8751a" /><path d="M35 2.5 42 9l-7 6.5z" fill="#1b9a4a" /></svg>
                <span className="upi-scan">SCAN TO PAY</span>
              </span></div>
            )}
            <div className="bt-lines">
              <div>Account holder's name : {b.accountName}</div>
              <div>Account No. : {b.accountNo}</div>
              <div>IFSC code : {b.ifsc}</div>
              <div>Name : {[b.bankName, b.branch].filter(Boolean).join(', ')}</div>
              {upi && <div>UPI ID : {upi}</div>}
            </div>
          </div>
        </div>
      )}
      {lines.length > 0 && (
        <div className="bt-terms">
          <b className="bt-title">Terms and conditions</b>
          <ol>{lines.map((l, i) => <li key={i}>{l}</li>)}</ol>
        </div>
      )}
    </div>
  )
}

function Terms({ shop }) {
  const lines = String(shop.terms || '').split('\n').map((x) => x.trim()).filter(Boolean)
  if (!lines.length) return null
  return (
    <div className="terms">
      <b>Terms &amp; Conditions</b>
      <ol>{lines.map((l, i) => <li key={i}>{l}</li>)}</ol>
    </div>
  )
}

const ACCEPT =
  'I accept that the vehicle condition as indicated in this document is true and correct and authorize the work described in this document to be carried out using necessary parts and material. I accept all the terms and conditions mentioned in the ESTIMATE / REPAIR ORDER.'

/* ------------------------------------------------------------------ */
/* 1. INVENTORY SLIP                                                  */
/* ------------------------------------------------------------------ */
export function InventorySlip({ job, shop }) {
  const { customer: c, vehicle: v, slip: s } = job
  const voice = pad(s.voice, 9, () => '')
  const parts = pad(s.parts.filter((r) => r.desc || r.amount), 6, () => ({}))
  const labour = pad(s.labour.filter((r) => r.desc || r.amount), 6, () => ({}))
  const pSub = s.parts.reduce((t, r) => t + num(r.amount), 0)
  const lSub = s.labour.reduce((t, r) => t + num(r.amount), 0)
  return (
    <div className="sheet">
      <Header shop={shop} />
      <div className="dtitle">
        INVENTORY SLIP (WORK ORDER)
        <span className="dtitle-r">Vehicle In: {fmtDateTime(s.inDate)}</span>
      </div>

      <div className="grid3">
        <div>
          <div className="box-h">CUSTOMER DETAILS</div>
          <table className="kv">
            <tbody>
              <Row label="Name">{[c.title, c.name].filter(Boolean).join(' ')}</Row>
              <Row label="Address"><div className="addr">{c.address}</div></Row>
              <Row label="Pincode">{c.pincode}</Row>
              <Row label="State & Code">{c.state}</Row>
              <Row label="Mobile No">{c.phone}</Row>
              <Row label="Email ID">{c.email}</Row>
            </tbody>
          </table>
        </div>
        <div>
          <div className="box-h">VEHICLE DETAILS</div>
          <table className="kv">
            <tbody>
              <Row label="Vehicle No">{v.no}</Row>
              <Row label="Chassis No">{v.chassis}</Row>
              <Row label="Make & Model">{v.model}</Row>
              <Row label="Year">{v.year}</Row>
              <Row label="Kilometer">{v.km}</Row>
              <Row label="Service Type">{v.service}</Row>
              <Row label="Colour">{v.colour}</Row>
            </tbody>
          </table>
        </div>
        <div>
          <div className="box-h">ACCESSORIES</div>
          <table className="kv acc">
            <tbody>
              {ACCESSORIES.map((a) => (
                <tr key={a}>
                  <th>{a}</th>
                  <td className="tick">{s.accessories[a] ? '✔' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="car-wrap">
        <svg viewBox="0 0 300 120" className="car">
          <g fill="none" stroke="#000" strokeWidth="1.5">
            <rect x="20" y="25" width="260" height="70" rx="28" />
            <path d="M85 30 L100 90 M215 30 L200 90" />
            <rect x="100" y="38" width="100" height="44" rx="6" />
            <rect x="35" y="18" width="22" height="10" rx="3" />
            <rect x="35" y="92" width="22" height="10" rx="3" />
            <rect x="243" y="18" width="22" height="10" rx="3" />
            <rect x="243" y="92" width="22" height="10" rx="3" />
          </g>
          <text x="150" y="115" fontSize="9" textAnchor="middle">TOP VIEW – mark damages on the diagram</text>
        </svg>
        <div className="legend">
          <b>Damage marks</b>
          <div>C - CUT</div>
          <div>D - DENT</div>
          <div>S - SCRATCH</div>
          <div>B - BROKEN</div>
        </div>
      </div>

      <div className="grid2">
        <div>
          <div className="box-h">CUSTOMER VOICE / DEMAND REPAIR</div>
          <table className="lines">
            <tbody>
              {voice.map((t, i) => (
                <tr key={i}>
                  <td className="sn">{i + 1}</td>
                  <td>{t}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="two-tables">
          <div>
            <div className="box-h">PART</div>
            <table className="lines">
              <tbody>
                {parts.map((r, i) => (
                  <tr key={i}>
                    <td>{r.desc}</td>
                    <td className="r w22">{money(num(r.amount), true)}</td>
                  </tr>
                ))}
                <tr className="tot"><td>SUB TOTAL</td><td className="r">{money(pSub, true)}</td></tr>
              </tbody>
            </table>
          </div>
          <div>
            <div className="box-h">LABOUR</div>
            <table className="lines">
              <tbody>
                {labour.map((r, i) => (
                  <tr key={i}>
                    <td>{r.desc}</td>
                    <td className="r w22">{money(num(r.amount), true)}</td>
                  </tr>
                ))}
                <tr className="tot"><td>SUB TOTAL</td><td className="r">{money(lSub, true)}</td></tr>
                <tr className="tot"><td>TOTAL</td><td className="r">{money(pSub + lSub, true)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <p className="fine">{ACCEPT}</p>
      <Terms shop={shop} />
      <Sign />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 2. ESTIMATE                                                        */
/* ------------------------------------------------------------------ */
export function Estimate({ job, shop }) {
  const { customer: c, vehicle: v, estimate: e } = job
  const t = calcEstimate(e)
  const items = pad(e.items, 14, () => ({}))
  return (
    <div className="sheet">
      <Header shop={shop} />
      <div className="dtitle">ESTIMATE<span className="dtitle-r">QUOTATION</span></div>
      <div className="grid2 info">
        <table className="kv">
          <tbody>
            <Row label="Estimate No">{e.no}</Row>
            <Row label="Estimate Date">{fmtDate(e.date)}</Row>
            <Row label="Customer Name">{[c.title, c.name].filter(Boolean).join(' ')}</Row>
            <Row label="Address"><div className="addr">{c.address}</div></Row>
            <Row label="Email">{c.email}</Row>
            <Row label="Mobile Number">{c.phone}</Row>
          </tbody>
        </table>
        <table className="kv">
          <tbody>
            <Row label="Vehicle No">{v.no}</Row>
            <Row label="Chassis No">{v.chassis}</Row>
            <Row label="Brand & Model">{v.model}</Row>
            <Row label="Year">{v.year}</Row>
            <Row label="Service Type">{v.service}</Row>
          </tbody>
        </table>
      </div>

      <table className="grid est">
        <thead>
          <tr>
            <th className="w6">S.NO</th>
            <th>PARTS NAME</th>
            <th className="w8">QTY</th>
            <th className="w14">PRICE</th>
            <th className="w12">R&amp;R</th>
            <th className="w12">TINK</th>
            <th className="w12">PAINT</th>
          </tr>
        </thead>
        <tbody>
          {items.map((r, i) => (
            <tr key={i}>
              <td className="c">{i + 1}</td>
              <td>{r.name}</td>
              <td className="c">{r.name || r.price ? r.qty || '' : ''}</td>
              <td className="r">{money(num(r.price) * (r.qty === '' || r.qty == null ? 1 : num(r.qty)), true)}</td>
              <td className="r">{money(num(r.rr), true)}</td>
              <td className="r">{money(num(r.tink), true)}</td>
              <td className="r">{money(num(r.paint), true)}</td>
            </tr>
          ))}
          <tr className="tot">
            <td colSpan="3" className="c">TOTAL</td>
            <td className="r">{money(t.parts)}</td>
            <td className="r">{money(t.rr)}</td>
            <td className="r">{money(t.tink)}</td>
            <td className="r">{money(t.paint)}</td>
          </tr>
        </tbody>
      </table>

      <div className="est-bottom">
        <div className="note">
          <b>NOTE:</b>
          <div>{e.note}</div>
        </div>
        <table className="kv sum">
          <tbody>
            <tr><th>Sub Labour Amount</th><td className="r">{money(t.subLabour)}</td></tr>
            <tr><th>Labour Tax {num(e.taxPct)}%</th><td className="r">{money(t.tax)}</td></tr>
            <tr><th>Total Labour Amount</th><td className="r">{money(t.labour)}</td></tr>
            <tr><th>Total Parts Amount</th><td className="r">{money(t.parts)}</td></tr>
            <tr className="tot"><th>Net Total Amount</th><td className="r">{money(t.net)}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="words">{amountInWords(t.net)}</div>
      <BankAndTerms shop={shop} job={job} due={0} note={'Estimate ' + job.estimate.no} />
      <Sign left="Customer Sign" right="Authorised Sign" />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 3. JOB CARD                                                        */
/* ------------------------------------------------------------------ */
export function JobCard({ job, shop }) {
  const { customer: c, vehicle: v, slip: s, jobcard: j } = job
  const est = calcEstimate(job.estimate)
  const voice = pad(s.voice.filter(Boolean), 9, () => '')
  const P = j.process
  return (
    <div className="sheet">
      <Header shop={shop} />
      <div className="dtitle">JOB CARD</div>
      <div className="grid2 info">
        <table className="kv">
          <tbody>
            <Row label="Customer Name">{[c.title, c.name].filter(Boolean).join(' ')}</Row>
            <Row label="Address"><div className="addr">{c.address}</div></Row>
            <Row label="Mobile No">{c.phone}</Row>
            <Row label="Email">{c.email}</Row>
          </tbody>
        </table>
        <table className="kv">
          <tbody>
            <Row label="JC Number">{j.no}</Row>
            <Row label="JC Date & Time">{fmtDateTime(j.date)}</Row>
            <Row label="Vehicle No">{v.no}</Row>
            <Row label="Make & Model">{v.model}</Row>
            <Row label="Year">{v.year}</Row>
            <Row label="Service Type">{v.service}</Row>
            <Row label="Colour">{v.colour}</Row>
            <Row label="KMS">{v.km}</Row>
          </tbody>
        </table>
      </div>

      <div className="grid2">
        <div>
          <div className="box-h">DEMAND / SUGGESTED JOB</div>
          <table className="lines tall">
            <tbody>
              {voice.map((t, i) => (
                <tr key={i}><td className="sn">{i + 1}</td><td>{t}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <div className="box-h">WORK PROCESS</div>
          <table className="kv tall">
            <tbody>
              <Row label="Service">{P.service}</Row>
              <Row label="Road Test">{P.roadTest}</Row>
              <Row label="Washing">{P.washing}</Row>
              <Row label="Final Inspection">{P.finalInspection}</Row>
            </tbody>
          </table>
          <div className="box-h" style={{ marginTop: '4mm' }}>ESTIMATE AMOUNT</div>
          <table className="kv">
            <tbody>
              <Row label="Part Amount">{money(est.parts, true)}</Row>
              <Row label="Labour Amount">{money(est.labour, true)}</Row>
              <Row label="Grand Total">{money(est.net, true)}</Row>
              <Row label="Delivery Promise Date">{fmtDate(j.promiseDate)}</Row>
            </tbody>
          </table>
        </div>
      </div>

      <table className="kv wide-box">
        <tbody>
          <tr><th>Technician Name :</th><td>{j.technician}</td></tr>
          <tr><th>Remark & Note :</th><td className="remark">{j.remark}</td></tr>
        </tbody>
      </table>
      <p className="fine">{ACCEPT}</p>
      <Terms shop={shop} />
      <Sign />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 4 & 5. PROFORMA INVOICE / INVOICE                                  */
/* ------------------------------------------------------------------ */
export function BillDoc({ job, shop, kind }) {
  const { customer: c, vehicle: v, jobcard: j, bill: b } = job
  const t = calcBill(b, c.state)
  const isInv = kind === 'invoice'
  const parts = pad(t.partRows.filter((r) => r.desc || num(r.qty) || num(r.rate)), isInv ? 6 : 7, () => ({}))
  const labour = pad(b.labour.filter((r) => r.desc || num(r.amount)), 3, () => ({}))
  const pct = num(b.taxPct)
  const name = [c.title, c.name].filter(Boolean).join(' ')
  return (
    <div className="sheet">
      <Header shop={shop} />
      <div className="dtitle">{isInv ? 'TAX INVOICE' : 'PROFORMA INVOICE'}</div>

      <div className="grid2 info">
        <table className="kv">
          <tbody>
            <Row label="Customer Name">{name}</Row>
            <Row label="Address"><div className="addr">{c.address}</div></Row>
            <Row label="Pincode">{c.pincode}</Row>
            <Row label="State & Code">{c.state}</Row>
            <Row label="Phone">{c.phone}</Row>
            <Row label="GSTIN">{c.gstin}</Row>
            {isInv && <Row label="Email">{c.email}</Row>}
          </tbody>
        </table>
        <table className="kv">
          <tbody>
            {isInv ? (
              <>
                <Row label="Invoice Number">{b.invoiceNo}</Row>
                <Row label="Invoice Date & Time">{fmtDateTime(b.invoiceDate)}</Row>
                <Row label="Job Card Number">{j.no}</Row>
                <Row label="Job Card Open Date">{fmtDateTime(j.date)}</Row>
                <Row label="Vehicle Number">{v.no}</Row>
                <Row label="Brand & Model">{v.model}</Row>
                <Row label="KMS">{v.km}</Row>
                <Row label="Insurance Name">{b.insurance}</Row>
                <Row label="Service Type">{v.service}</Row>
              </>
            ) : (
              <>
                <Row label="JC Number & Date">{j.no} &nbsp; {fmtDate(j.date)}</Row>
                <Row label="Vehicle No">{v.no}</Row>
                <Row label="KMS">{v.km}</Row>
                <Row label="VIN / Chassis">{v.chassis}</Row>
                <Row label="Make & Model">{v.model}</Row>
                <Row label="Colour">{v.colour}</Row>
                <Row label="Year">{v.year}</Row>
                <Row label="Service Type">{v.service}</Row>
                <Row label="Tax">{pct ? pct + '%' : ''}</Row>
              </>
            )}
          </tbody>
        </table>
      </div>
      {isInv && (
        <table className="kv ins">
          <tbody>
            <tr><th>INS</th><td>{b.ins}</td><th>Email</th><td>{b.insEmail}</td><th>PAN Card</th><td>{b.pan}</td><th>Tax</th><td>{pct ? pct + '%' : ''}</td></tr>
          </tbody>
        </table>
      )}

      <table className="grid bill">
        <thead>
          <tr>
            <th className="w5">S.No</th>
            <th>Description &amp; Part No</th>
            <th className="w12">HSN/SAC</th>
            <th className="w6">Qty</th>
            <th className="w6">Tax</th>
            <th className="w10">Rate</th>
            <th className="w14">Taxable Amount</th>
            <th className="w12">Tax Paid Amt</th>
          </tr>
        </thead>
        <tbody>
          <tr className="sec"><td colSpan="8">PARTS</td></tr>
          {parts.map((r, i) => (
            <tr key={i}>
              <td className="c">{i + 1}</td>
              <td>{r.desc}</td>
              <td className="c">{r.hsn}</td>
              <td className="c">{r.qty}</td>
              <td className="c">{r.desc ? (pct ? pct + '%' : '0') : ''}</td>
              <td className="r">{money(num(r.rate), true)}</td>
              <td className="r">{money(r.taxable, true)}</td>
              <td className="r">{r.desc ? money(r.tax || 0) : ''}</td>
            </tr>
          ))}
          <tr className="sec"><td colSpan="8">LABOUR {isInv ? '' : '(Demanded Repair / Suggested Jobs)'}</td></tr>
          {labour.map((r, i) => (
            <tr key={i}>
              <td className="c">{i + 1}</td>
              <td colSpan="2">{r.desc}{r.hsn ? ` — HSN ${r.hsn}` : ''}</td>
              <td colSpan="4"></td>
              <td className="r">{money(num(r.amount), true)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="bill-bottom">
        <div className="note">
          <b>{isInv ? 'Remarks' : 'NOTE'}</b>
          <div>{b.remarks}</div>
          {isInv && (job.payments || []).length > 0 && (
            <div className="paylines">
              <b>Payments received</b>
              {(job.payments || []).map((p, i) => (
                <div key={i}>{fmtDate(p.date)} – {p.mode}{p.ref ? ` (${p.ref})` : ''}: {money(num(p.amount))}</div>
              ))}
            </div>
          )}
        </div>
        <table className="kv sum">
          <thead>
            <tr><th></th><th className="r">Parts</th><th className="r">Labour</th></tr>
          </thead>
          <tbody>
            <tr><th>Sub Total Amount</th><td className="r">{money(t.partsSub)}</td><td className="r">{money(t.labourSub)}</td></tr>
            {(num(b.discountParts) > 0 || num(b.discountLabour) > 0) && (
              <tr><th>Less Discount</th><td className="r">{money(num(b.discountParts), true)}</td><td className="r">{money(num(b.discountLabour), true)}</td></tr>
            )}
            {t.pct > 0 && !t.inter && (
              <>
                <tr><th>CGST @ {t.pct / 2}%</th><td className="r">{money(t.partsTax / 2)}</td><td className="r">{money(t.labourTax / 2)}</td></tr>
                <tr><th>SGST @ {t.pct / 2}%</th><td className="r">{money(t.partsTax / 2)}</td><td className="r">{money(t.labourTax / 2)}</td></tr>
              </>
            )}
            {t.pct > 0 && t.inter && (
              <tr><th>IGST @ {t.pct}%</th><td className="r">{money(t.partsTax)}</td><td className="r">{money(t.labourTax)}</td></tr>
            )}
            {t.insCharge > 0 && <tr><th>Insurance charge 2%</th><td className="r" colSpan="2">{money(t.insCharge)}</td></tr>}
            <tr><th>Sub Total Amount</th><td className="r">{money(t.partsTotal)}</td><td className="r">{money(t.labourTotal)}</td></tr>
            <tr className="tot"><th>Net Bill Amount (Rounded)</th><td className="r" colSpan="2">{money(t.net)}</td></tr>
            {isInv && t.net > 0 && (
              <>
                <tr><th>Amount Paid</th><td className="r" colSpan="2">{money(paidOf(job))}</td></tr>
                <tr><th>Balance Due</th><td className="r" colSpan="2"><b>{money(Math.max(0, t.net - paidOf(job)))}</b></td></tr>
              </>
            )}
          </tbody>
        </table>
      </div>
      <div className="words">{amountInWords(t.net)}</div>
      {!isInv && <p className="fine">I certify that work has been done to my satisfaction and that I have taken delivery of the vehicle.</p>}
      <BankAndTerms shop={shop} job={job} due={Math.max(0, t.net - paidOf(job))} note={(isInv ? 'Invoice ' + b.invoiceNo : 'Pre-invoice ' + j.no)} />
      <Sign left="Customer Sign" right="Authorised Sign" />
    </div>
  )
}

export const DOCS = [
  { key: 'slip', sheet: 'Inventory Slip', label: 'Inventory Slip', C: InventorySlip },
  { key: 'estimate', sheet: 'Estimate', label: 'Estimate', C: Estimate },
  { key: 'jobcard', sheet: 'Job Card', label: 'Job Card', C: JobCard },
  { key: 'proforma', sheet: 'Pre-Invoice', label: 'Proforma Invoice', C: (p) => <BillDoc {...p} kind="proforma" /> },
  { key: 'invoice', sheet: 'Invoice', label: 'Invoice', C: (p) => <BillDoc {...p} kind="invoice" /> },
]
