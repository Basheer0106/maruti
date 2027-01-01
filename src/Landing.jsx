import { useState } from 'react'
import { SHOP_PHONES, API_URL, waLink } from './config.js'

export function WhatsAppButton({ text = 'Hello Maruthi Motors, I need help with my car.' }) {
  return (
    <a className="wa-float" href={waLink(text)} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp" title="Chat on WhatsApp">
      <svg viewBox="0 0 32 32" width="30" height="30" fill="#fff" aria-hidden="true">
        <path d="M16.04 3C9.4 3 4 8.4 4 15.03c0 2.12.55 4.18 1.6 6L4 28l7.16-1.88a12 12 0 0 0 4.88 1.03C22.67 27.15 28 21.75 28 15.1 28 8.4 22.67 3 16.04 3zm0 21.9a9.9 9.9 0 0 1-5.04-1.38l-.36-.21-4.25 1.12 1.13-4.14-.24-.38a9.9 9.9 0 0 1-1.52-5.27c0-5.5 4.5-9.97 10.03-9.97 5.52 0 10 4.47 10 9.97 0 5.5-4.48 9.96-10 9.96zm5.5-7.46c-.3-.15-1.78-.88-2.06-.98-.28-.1-.48-.15-.68.15-.2.3-.78.98-.95 1.18-.18.2-.35.23-.65.08-.3-.15-1.27-.47-2.42-1.5-.9-.8-1.5-1.78-1.68-2.08-.18-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.38-.02-.53-.08-.15-.68-1.63-.93-2.24-.24-.58-.5-.5-.68-.5h-.58c-.2 0-.53.08-.8.38-.28.3-1.05 1.02-1.05 2.5s1.08 2.9 1.23 3.1c.15.2 2.12 3.23 5.13 4.53.72.3 1.28.5 1.72.64.72.23 1.38.2 1.9.12.58-.09 1.78-.73 2.03-1.43.25-.7.25-1.3.18-1.43-.08-.13-.28-.2-.58-.35z" />
      </svg>
    </a>
  )
}

const Ic = ({ children, size = 30 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
const I = {
  shield: <Ic><path d="M12 3 4.5 6v6c0 4.4 3.2 7.8 7.5 9 4.3-1.2 7.5-4.6 7.5-9V6z" /><path d="m9 12 2.2 2.2L15.5 10" /></Ic>,
  gear: <Ic><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" /></Ic>,
  hand: <Ic><path d="M3 11l4-3 4 1 3-2 5 3-3 6-3 2-3-2-3 1z" /><path d="M8 15l2 2M11 14l2 2" /></Ic>,
  car: <Ic><path d="M4 16V12l2-4.5h8L16.5 12H20v4" /><path d="M3 16h17" /><circle cx="7.5" cy="17.5" r="1.8" /><circle cx="16.5" cy="17.5" r="1.8" /></Ic>,
  bolt: <Ic><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" /></Ic>,
  wheel: <Ic><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.2" /><path d="M3.3 10.4c2.5.6 5 .9 6.5 1.1M20.7 10.4c-2.5.6-5 .9-6.5 1.1M12 14.2V21" /></Ic>,
  paint: <Ic><path d="M12 3a9 9 0 1 0 0 18 2 2 0 0 0 1.5-3.3 2 2 0 0 1 1.5-3.4H17a4 4 0 0 0 4-4A9 9 0 0 0 12 3z" /><circle cx="7.5" cy="11" r=".8" /><circle cx="10" cy="7.5" r=".8" /><circle cx="14.5" cy="7.5" r=".8" /></Ic>,
  brake: <Ic><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3" /></Ic>,
  snow: <Ic><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2" /></Ic>,
  drop: <Ic><path d="M12 2.7s6 6.3 6 10.8a6 6 0 0 1-12 0c0-4.5 6-10.8 6-10.8z" /></Ic>,
  thumb: <Ic><path d="M7 10v10H4V10zM7 10l4-7c1.5 0 2.5 1 2.2 2.6L12.6 9H19a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 17.6 20H7" /></Ic>,
  clock: <Ic><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Ic>,
  smile: <Ic><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2M9 9.5h.01M15 9.5h.01" /></Ic>,
  cal: <Ic size={18}><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></Ic>,
  arrow: <Ic size={18}><path d="M4 12h15M13 6l6 6-6 6" /></Ic>,
  pin: <Ic size={20}><path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Ic>,
  phone: <Ic size={20}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></Ic>,
  mail: <Ic size={20}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" /></Ic>,
}

const SERVICES = [
  ['General Service', I.car],
  ['Accessories', I.wheel],
  ['Denting & Painting', I.paint],
  ['Brake Service', I.brake],
  ['AC Service', I.snow],
  ['Water Wash', I.drop],
]

const WHY = [
  ['Skilled Experts', I.thumb],
  ['Timely Service', I.clock],
  ['Transparent Billing', I.gear],
  ['Customer Satisfaction', I.smile],
]

const jump = (id) => (e) => {
  e.preventDefault()
  if (window.location.hash && window.location.hash !== '#/') window.history.replaceState(null, '', window.location.pathname)
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  else window.scrollTo({ top: 0, behavior: 'smooth' })
}

function EnquiryForm() {
  const [f, setF] = useState({ name: '', phone: '', vehicle: '', service: 'General Service', msg: '' })
  const [sent, setSent] = useState(false)
  const u = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const ok = f.name.trim() && /^\d{10}$/.test(f.phone.replace(/\D/g, '').slice(-10)) && f.phone.replace(/\D/g, '').length >= 10
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (!ok || busy) return
    setBusy(true); setErr('')
    try {
      const r = await fetch(`${API_URL}/api/enquiries`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: f.name, phone: f.phone, vehicle: f.vehicle, service: f.service, message: f.msg }),
      })
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Could not send')
      setSent(true)
    } catch (ex) {
      setErr(ex.message === 'Failed to fetch' ? 'Sorry, we could not send your enquiry right now. Please call us or use WhatsApp.' : ex.message)
    } finally { setBusy(false) }
  }
  return (
    <section id="enquiry" className="l-enquiry">
      <div className="l-enq-info">
        <span className="l-eyebrow">CONTACT US</span>
        <h2>Send us an <em>enquiry</em></h2>
        <p>Tell us about your car and what it needs. We will call you back, or you can reach us directly.</p>
        {SHOP_PHONES.map((p) => <a key={p} className="l-enq-phone" href={'tel:+91' + p}>{I.phone} +91 {p}</a>)}
        <a className="l-enq-phone" href="mailto:maruthimotorskrpm@gmail.com">{I.mail} maruthimotorskrpm@gmail.com</a>
      </div>
      {sent ? (
        <div className="l-form l-thanks">
          <h3>Thank you!</h3>
          <p>We have received your enquiry and will call you back soon.</p>
          <button type="button" className="l-outline" onClick={() => { setSent(false); setF({ name: '', phone: '', vehicle: '', service: 'General Service', msg: '' }) }}>Send another enquiry</button>
        </div>
      ) : (
        <form className="l-form" onSubmit={submit}>
          <label>Your name *<input value={f.name} onChange={u('name')} placeholder="Full name" maxLength={60} required /></label>
          <label>Mobile number *<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} placeholder="10-digit number" inputMode="numeric" maxLength={10} required /></label>
          <label>Vehicle (make and model)<input value={f.vehicle} onChange={u('vehicle')} placeholder="e.g. Maruti Swift" maxLength={60} /></label>
          <label>Service needed
            <select value={f.service} onChange={u('service')}>
              {['General Service', 'Accessories', 'Denting & Painting', 'Brake Service', 'AC Service', 'Water Wash', 'Other'].map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          <label className="wide">Message<textarea rows="3" maxLength={500} value={f.msg} onChange={u('msg')} placeholder="Tell us what is wrong or what you need" /></label>
          {err && <div className="l-err wide">{err} <a href={waLink(`Hello Maruthi Motors, I have an enquiry. Name: ${f.name}, Phone: ${f.phone}, Vehicle: ${f.vehicle || '-'}, Service: ${f.service}. ${f.msg}`)} target="_blank" rel="noreferrer">Open WhatsApp</a></div>}
          <button className="l-red wide" type="submit" disabled={!ok || busy}>{busy ? 'Sending…' : 'Send enquiry'} {I.arrow}</button>
        </form>
      )}
    </section>
  )
}

export default function Landing() {
  return (
    <div className="landing">
      <header className="l-nav">
        <a className="l-brand" href="#/">
          <img src="/logo.png" alt="Maruthi Motors – multi brand car service and repair" />
        </a>
        <nav>
          <a className="on" onClick={jump('home')} href="#/">Home</a>
          <a onClick={jump('about')} href="#/">About</a>
          <a onClick={jump('services')} href="#/">Services</a>
          <a onClick={jump('why')} href="#/">Why us</a>
          <a onClick={jump('enquiry')} href="#/">Contact</a>
        </nav>
        <a className="l-book" onClick={jump('enquiry')} href="#/">{I.cal} Book Service</a>
      </header>

      <section id="home" className="l-hero">
        <div className="l-hero-car" style={{ backgroundImage: 'url(/hero-car.jpg)' }} />
        <div className="l-hero-copy">
          <div className="l-title"><h1>MARUTHI <em>MOTORS</em></h1><h2>MULTI BRAND CAR SERVICE &amp; REPAIR</h2></div>
          <p className="l-tagline">Drive Worry-Free… We Care for Your Car</p>
          <div className="l-icons">
            <div>{I.shield}<span>Expert<br />Service</span></div>
            <div>{I.gear}<span>Quality<br />Repairs</span></div>
            <div>{I.hand}<span>Trusted<br />Care</span></div>
          </div>
          <a className="l-red" onClick={jump('enquiry')} href="#/">Book an Appointment {I.arrow}</a>
        </div>
      </section>

      <section id="about" className="l-about">
        <div className="l-about-img"><img src="/shop.webp" alt="Maruthi Motors workshop" /></div>
        <div className="l-about-copy">
          <span className="l-eyebrow">ABOUT US</span>
          <h2>Your Trusted<br /><em>Car Care Partner</em></h2>
          <p>At Maruthi Motors, we provide professional and reliable multi brand car service &amp; repair. Our skilled technicians take the best care of your vehicle, with clear estimates and proper GST billing.</p>
          <ul>
            <li>Multi Brand Service</li>
            <li>Skilled Technicians</li>
            <li>Quick &amp; Reliable Service</li>
            <li>Customer Satisfaction</li>
          </ul>
          <a className="l-outline" onClick={jump('contact')} href="#/">Know More {I.arrow}</a>
        </div>
      </section>

      <section id="services" className="l-services">
        <div className="l-svc-head">
          <div>
            <span className="l-eyebrow">OUR SERVICES</span>
            <h2>Comprehensive Car Care</h2>
            <p>From routine maintenance to major repairs – we do it all!</p>
          </div>
          <a className="l-outline" onClick={jump('enquiry')} href="#/">Ask About a Service {I.arrow}</a>
        </div>
        <div className="l-svc-grid">
          {SERVICES.map(([t, ic]) => <div key={t}>{ic}<span>{t}</span></div>)}
        </div>
      </section>

      <section id="why" className="l-why2">
        <div className="l-why-img" style={{ backgroundImage: 'url(/drive-car.jpg)' }} />
        <div className="l-why-copy">
          <span className="l-eyebrow">WHY CHOOSE US</span>
          <h2>Experience. Trust. <em>Performance.</em></h2>
          <div className="l-why-icons">
            {WHY.map(([t, ic]) => <div key={t}>{ic}<span>{t}</span></div>)}
          </div>
          <a className="l-red" onClick={jump('enquiry')} href="#/">Contact Us {I.arrow}</a>
        </div>
      </section>

      <EnquiryForm />

      <footer id="contact" className="l-foot2">
        <div className="l-foot-grid">
          <div className="l-foot-brand">
            <img src="/logo.png" alt="Maruthi Motors – multi brand car service and repair" />
          </div>
          <div>
            <h4>Quick Links</h4>
            <a onClick={jump('home')} href="#/">Home</a><a onClick={jump('about')} href="#/">About</a><a onClick={jump('services')} href="#/">Services</a><a onClick={jump('enquiry')} href="#/">Contact</a>
          </div>
          <div>
            <h4>Contact Us</h4>
            {SHOP_PHONES.map((p) => <a key={p} href={'tel:+91' + p}>{I.phone} +91 {p}</a>)}
            <a href="mailto:maruthimotorskrpm@gmail.com">{I.mail} maruthimotorskrpm@gmail.com</a>
            <a target="_blank" rel="noreferrer" href="https://www.google.com/maps/search/?api=1&query=Maruthi+Motors+Kaveripattinam+Krishnagiri">{I.pin} 251/2C, Narimedu, Kaveripattinam, Krishnagiri, Tamil Nadu – 635112</a>
          </div>
        </div>
        <div className="l-copy">
          <span>© {new Date().getFullYear()} Maruthi Motors. All Rights Reserved.</span>
          <span>Drive Safe. Drive Happy.</span>
          <span className="l-made">Made by <a href="https://deepwebstudio.dev/" target="_blank" rel="noopener noreferrer"><b>Deep Web Studio</b></a></span>
        </div>
      </footer>
      <WhatsAppButton text="Hello Maruthi Motors, I need help with my car." />
    </div>
  )
}
