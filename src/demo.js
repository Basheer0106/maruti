import { DEFAULT_SETTINGS, newJob, nextNumbers } from './utils.js'

const daysAgo = (n, h = 10, m = 30) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(h, m, 0, 0)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}
const fill = (arr, list, make) => {
  const out = list.map(make)
  while (out.length < arr.length) out.push(arr[out.length])
  return out
}

const PEOPLE = [
  {
    c: ['Mr', 'SATHISH S', 'D.NO: 182/389 GOVINDA CHETTI STREET, KAVERIPATTINAM', '635112', '9944019194', 'sathish.s@example.com'],
    v: ['TN24AS8604', 'MA3CZF03SKH579289', 'MARUTI DZIRE', '2019', '96000', 'WHITE', 'BODYSHOP'],
    voice: ['FRONT LH FENDER DENT', 'FRONT & REAR LH DOOR DENT AND PAINT', 'REAR LH QUARTER PANEL SCRATCH'],
    est: [['FRONT FENDER LH', 1, '', '', 750, 3200], ['FRONT LH DOOR PANEL', 1, '', '', 1100, 4800], ['REAR LH DOOR PANEL', 1, '', '', 1100, 4800], ['REAR LH QTR PANEL', 1, '', '', 950, 3200]],
    parts: [], labour: [['DENT & PAINT – LH SIDE', '998714', 16000]],
    status: 'In progress', ago: 2, tech: 'RAJA',
  },
  {
    c: ['Mr', 'DHINESH S', 'VARATTAMPATTI VILLAGE, KAVERIPATTINAM, KRISHNAGIRI', '635112', '9876501234', 'dhinesh@example.com'],
    v: ['TN24BK1190', 'MA3FJEB1S00A12345', 'MARUTI SWIFT', '2021', '41200', 'RED', 'PMS'],
    voice: ['PERIODIC MAINTENANCE SERVICE', 'BRAKE NOISE CHECK', 'AC COOLING LESS'],
    est: [['ENGINE OIL 5W30 (3.5L)', 4, 850, '', '', ''], ['OIL FILTER', 1, 260, '', '', ''], ['AIR FILTER', 1, 665, '', '', ''], ['BRAKE PAD FRONT SET', 1, 1450, 350, '', '']],
    parts: [['5W30 SYNTHETIC OIL (PER LTR)', '27101980', 4, 850], ['OIL FILTER BS6', '87089900', 1, 260], ['AIR FILTER BS6', '84212300', 1, 665], ['BRAKE PAD FRONT SET', '87083000', 1, 1450], ['CABIN FILTER', '87089900', 1, 420]],
    labour: [['PMS SERVICE', '998713', 1450], ['BRAKE PAD REPLACEMENT', '998713', 350], ['AC GAS CHECK & TOP-UP', '998713', 600]],
    status: 'Delivered', ago: 38, tech: 'MURUGAN', tax: 18, discL: 100,
  },
  {
    c: ['Mrs', 'LAKSHMI P', '12, GANDHI ROAD, KRISHNAGIRI', '635001', '9790482501', 'lakshmi.p@example.com'],
    v: ['TN29CD7755', 'MA3NYA62SKJ445566', 'HYUNDAI i20', '2020', '58800', 'SILVER', 'GENERAL SERVICE'],
    voice: ['ENGINE MISFIRE AT IDLE', 'CHECK ENGINE LIGHT ON', 'WHEEL ALIGNMENT & BALANCING'],
    est: [['SPARK PLUG SET', 1, 1200, '', '', ''], ['IGNITION COIL', 2, 1800, 400, '', ''], ['THROTTLE BODY CLEANING', 1, 0, 600, '', '']],
    parts: [['SPARK PLUG SET (4)', '85111000', 1, 1200], ['IGNITION COIL', '85113000', 2, 1800]],
    labour: [['SCAN & DIAGNOSIS', '998719', 500], ['IGNITION COIL REPLACEMENT', '998719', 400], ['WHEEL ALIGNMENT & BALANCING', '998719', 800]],
    status: 'Ready', ago: 4, tech: 'RAJA', tax: 18,
  },
  {
    c: ['Mr', 'KARTHIKEYAN R', '45, ANNA NAGAR, HOSUR, TAMILNADU', '635109', '9842211007', 'karthik.r@example.com'],
    v: ['TN70AB3021', 'MALA851CLKM778899', 'HONDA CITY', '2018', '112400', 'BLACK', 'BODYSHOP'],
    voice: ['REAR BUMPER CRACKED', 'BOOT LID DENT', 'FULL REAR PAINT'],
    est: [['REAR BUMPER', 1, 6800, 900, '', 3800], ['BOOT LID', 1, '', 1200, '', 4500], ['REAR LAMP RH', 1, 3200, 300, '', '']],
    parts: [], labour: [],
    status: 'Open', ago: 0, tech: '',
  },
  {
    c: ['Mr', 'ARUN KUMAR M', '7, MARKET STREET, BARGUR', '635104', '9500123456', 'arun.m@example.com'],
    v: ['TN24AX9902', 'MA3EWDE1S00667788', 'MARUTI ERTIGA', '2022', '28900', 'GREY', 'PMS'],
    voice: ['FREE SERVICE', 'WASHING & POLISHING'],
    est: [['ENGINE OIL 5W30 (3.5L)', 4, 850, '', '', ''], ['OIL FILTER', 1, 260, '', '', '']],
    parts: [['5W30 SYNTHETIC OIL (PER LTR)', '27101980', 4, 850], ['OIL FILTER BS6', '87089900', 1, 260]],
    labour: [['PMS SERVICE', '998713', 1450], ['WASHING & POLISHING', '998713', 500]],
    status: 'Delivered', ago: 75, tech: 'MURUGAN', tax: 18,
  },
  {
    c: ['M/s', 'SRI VINAYAGA TRAVELS', 'NH-44, KRISHNAGIRI BYPASS', '635001', '9361478520', 'travels@example.com'],
    v: ['TN24T4455', 'MA1TA2YCKH1234567', 'MAHINDRA TUV300', '2019', '184000', 'WHITE', 'REPAIR'],
    voice: ['CLUTCH SLIPPING', 'FRONT SHOCK ABSORBER LEAK'],
    est: [['CLUTCH PLATE ASSY', 1, 5200, 1800, '', ''], ['FRONT SHOCK ABSORBER', 2, 2400, 600, '', '']],
    parts: [['CLUTCH PLATE ASSY', '87089300', 1, 5200], ['FRONT SHOCK ABSORBER', '87088000', 2, 2400]],
    labour: [['CLUTCH OVERHAUL', '998719', 1800], ['SHOCK ABSORBER REPLACEMENT', '998719', 600]],
    status: 'In progress', ago: 1, tech: 'RAJA', tax: 18,
  },
  {
    c: ['Ms', 'NISHA K', '23, TEMPLE STREET, KAVERIPATTINAM, KRISHNAGIRI', '635112', '9884412233', 'nisha.k@example.com'],
    v: ['TN24BM2468', 'MA3FJEB1S00B22446', 'MARUTI BALENO', '2020', '47800', 'BLUE', 'PMS'],
    voice: ['PERIODIC SERVICE', 'WIPER BLADES REPLACEMENT', 'TYRE ROTATION'],
    est: [['ENGINE OIL 5W30 (3.5L)', 4, 850, '', '', ''], ['OIL FILTER', 1, 260, '', '', ''], ['WIPER BLADE SET', 1, 480, '', '', '']],
    parts: [['5W30 SYNTHETIC OIL (PER LTR)', '27101980', 4, 850], ['OIL FILTER BS6', '87089900', 1, 260], ['WIPER BLADE SET', '85122000', 1, 480]],
    labour: [['PMS SERVICE', '998713', 1450], ['TYRE ROTATION', '998713', 300]],
    status: 'Ready', ago: 1, tech: 'MURUGAN', tax: 18,
  },
  {
    c: ['Mr', 'VIJAY M', '9/4, NEHRU STREET, BARGUR, KRISHNAGIRI', '635104', '9677001122', 'vijay.m@example.com'],
    v: ['TN24CF5812', 'MA3EWDE1S00C33557', 'MARUTI ERTIGA', '2021', '63500', 'SILVER', 'BODYSHOP'],
    voice: ['FRONT BUMPER DAMAGE (ACCIDENT)', 'BONNET DENT', 'RIGHT HEADLAMP BROKEN'],
    est: [['FRONT BUMPER', 1, 5400, 800, '', 3500], ['BONNET', 1, '', 1400, '', 4800], ['HEADLAMP RH', 1, 6200, 350, '', '']],
    parts: [['FRONT BUMPER', '87081000', 1, 5400], ['HEADLAMP RH', '85122000', 1, 6200]],
    labour: [['BUMPER FITTING & PAINT', '998714', 4300], ['BONNET DENT & PAINT', '998714', 6200], ['HEADLAMP FITTING', '998714', 350]],
    status: 'In progress', ago: 3, tech: 'RAJA', tax: 18,
  },
  {
    c: ['Mr', 'ARAVIND S', '88, SALAI ROAD, KRISHNAGIRI', '635001', '9791234500', 'aravind.s@example.com'],
    v: ['TN24DE7090', 'MALA851CLKM990011', 'HONDA AMAZE', '2017', '121000', 'WHITE', 'REPAIR'],
    voice: ['GEARBOX NOISE', 'CLUTCH HARD', 'SUSPENSION KNOCKING SOUND'],
    est: [['CLUTCH KIT', 1, 6800, 2200, '', ''], ['STABILIZER LINK', 2, 650, 300, '', '']],
    parts: [['CLUTCH KIT', '87089300', 1, 6800], ['STABILIZER LINK', '87088000', 2, 650]],
    labour: [['CLUTCH OVERHAUL', '998719', 2200], ['STABILIZER LINK REPLACEMENT', '998719', 300]],
    status: 'Delivered', ago: 52, tech: 'MURUGAN', tax: 18, discL: 200,
  },
  {
    c: ['Ms', 'KRITHI R', '5, RAJAJI NAGAR, HOSUR', '635109', '9500876543', 'krithi.r@example.com'],
    v: ['TN70FG1357', 'MA3NYA62SKJ556677', 'HYUNDAI CRETA', '2022', '22400', 'RED', 'GENERAL SERVICE'],
    voice: ['FREE SERVICE', 'AC SMELL', 'LEFT REAR DOOR SCRATCH'],
    est: [['CABIN FILTER', 1, 420, '', '', ''], ['AC CLEANING', 1, 0, 700, '', ''], ['REAR LH DOOR', 1, '', 600, '', 1800]],
    parts: [['CABIN FILTER', '87089900', 1, 420]],
    labour: [['GENERAL SERVICE', '998713', 1200], ['AC CLEANING', '998713', 700], ['REAR LH DOOR SCRATCH PAINT', '998714', 2400]],
    status: 'Open', ago: 0, tech: '', tax: 18,
  },
]

export function buildDemoJobs(settingsIn = DEFAULT_SETTINGS) {
  const settings = { ...DEFAULT_SETTINGS, ...settingsIn, counters: { ...DEFAULT_SETTINGS.counters, ...settingsIn.counters } }
  const counters = { ...settings.counters }
  const jobs = PEOPLE.map((p, i) => {
    const s = { ...settings, counters }
    const j = newJob(s)
    const nn = nextNumbers(counters)
    counters.es++; counters.jc++; counters.inv++
    j.customer = { title: p.c[0], name: p.c[1], address: p.c[2], pincode: p.c[3], state: 'TAMILNADU & 33', phone: p.c[4], email: p.c[5], gstin: '' }
    j.vehicle = { no: p.v[0], chassis: p.v[1], model: p.v[2], year: p.v[3], km: p.v[4], colour: p.v[5], service: p.v[6], insurance: '' }
    j.status = p.status
    j.createdAt = new Date(Date.now() - p.ago * 86400000).toISOString()
    j.slip.inDate = daysAgo(p.ago)
    j.slip.accessories = { 'Tool Kit': true, 'Spare Wheel': true, 'Jack & Handle': true, 'Mats': i % 2 === 0, 'Stereo and Remote': i % 3 === 0 }
    j.slip.voice = fill(j.slip.voice, p.voice, (t) => t)
    j.slip.parts = fill(j.slip.parts, p.parts, (r) => ({ desc: r[0], amount: String(r[2] * r[3]) }))
    j.slip.labour = fill(j.slip.labour, p.labour, (r) => ({ desc: r[0], amount: String(r[2]) }))
    j.estimate.no = nn.est
    j.estimate.date = daysAgo(p.ago).slice(0, 10)
    j.estimate.taxPct = 0
    j.estimate.items = fill(j.estimate.items, p.est, (r) => ({ name: r[0], qty: String(r[1]), price: String(r[2] ?? ''), rr: String(r[3] ?? ''), tink: String(r[4] ?? ''), paint: String(r[5] ?? '') }))
    j.estimate.note = 'Estimate valid for 7 days. Extra work will be informed before starting.'
    j.jobcard.no = nn.jc
    j.jobcard.date = daysAgo(p.ago, 11, 0)
    j.jobcard.technician = p.tech
    j.jobcard.promiseDate = daysAgo(p.ago - 3).slice(0, 10)
    if (p.status !== 'Open') j.jobcard.process = { service: 'Done', roadTest: p.status === 'In progress' ? '' : 'Done', washing: p.status === 'In progress' ? '' : 'Done', finalInspection: p.status === 'Delivered' ? 'OK' : '' }
    j.bill.invoiceNo = nn.inv
    j.bill.invoiceDate = daysAgo(Math.max(p.ago - 1, 0), 17, 15)
    j.bill.taxPct = p.tax || 0
    j.bill.discountLabour = p.discL ? String(p.discL) : ''
    j.bill.parts = fill(j.bill.parts, p.parts, (r) => ({ desc: r[0], hsn: r[1], qty: String(r[2]), rate: String(r[3]) }))
    j.bill.labour = fill(j.bill.labour, p.labour, (r) => ({ desc: r[0], hsn: r[1], amount: String(r[2]) }))
    j.bill.remarks = p.status === 'Delivered' ? 'Thank you. Next service due after 10,000 km / 6 months.' : ''
    return j
  })
  return { jobs, counters }
}
