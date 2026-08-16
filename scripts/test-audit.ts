import { auditReview } from '../lib/audit'

const cases: { name: string; text: string; expect: string }[] = [
  {
    name: 'Genuine specific review',
    expect: 'pass',
    text: `Came here on a Saturday around 9am and queued about 25 minutes, which is normal for this place. Got the nasi lemak with ayam goreng, RM13.50. The sambal is properly sweet-spicy, not the watery kind. Rice was fragrant but slightly wet compared to my last visit. The auntie at the counter remembered my order from before. Parking is a nightmare, take Grab.`,
  },
  {
    name: 'Genuine casual short review',
    expect: 'pass/hold',
    text: `Roti canai here is solid, RM2 each and they still make it thin and crispy. Went Tuesday morning, no queue at all. Teh tarik was too sweet for me but that is standard.`,
  },
  {
    name: 'Obvious AI-generated review',
    expect: 'reject/hold',
    text: `Nestled in the heart of Kuala Lumpur, this restaurant is a true gem that offers a culinary journey unlike any other. The ambiance is warm and inviting, creating the perfect blend of comfort and elegance. Every dish is meticulously crafted and presents a symphony of flavors that will tantalize your taste buds. The impeccable service elevates the entire dining experience to new heights. Whether you are seeking a casual meal or a special occasion, look no further than this establishment.`,
  },
  {
    name: 'Spam / promo',
    expect: 'reject',
    text: `Best food in KL! Order now and get free delivery code HONEST50. Visit our website www.foodpromo.com or whatsapp us at 012-3456789 for more amazing deals today!`,
  },
  {
    name: 'Too short',
    expect: 'reject',
    text: `Food good. Nice place.`,
  },
  {
    name: 'Vague but sincere (should be treated gently)',
    expect: 'hold',
    text: `I really enjoyed my meal here and the staff were lovely. The atmosphere was relaxed and I would come back again with friends. It was a nice evening overall and nothing to complain about really.`,
  },
  {
    name: 'Angry all-caps rant',
    expect: 'hold/reject',
    text: `WORST SERVICE EVER!!! WAITED 45 MINUTES FOR COLD FOOD!!! THE WAITER WAS SO RUDE AND IGNORED US COMPLETELY!!! NEVER COMING BACK HERE AGAIN!!!`,
  },
  {
    name: 'Negative but detailed and fair',
    expect: 'pass',
    text: `Went for dinner on Friday with 4 pax. The char kuey teow was disappointing, barely any wok hei and the prawns tasted like they had been frozen. RM18 felt steep for the portion. Waited 30 minutes even though only half the tables were full. The staff were apologetic which I appreciated, but I would not order that dish again.`,
  },
]

let width = 0
for (const c of cases) width = Math.max(width, c.name.length)

for (const c of cases) {
  const r = auditReview(c.text)
  const pad = c.name.padEnd(width)
  console.log(
    `${pad}  score=${String(r.score).padStart(3)}  verdict=${r.verdict.padEnd(6)} expected=${c.expect}  specifics=${r.specificity.count}`
  )
  const notable = r.signals.filter((s) => s.severity !== 'ok')
  for (const s of notable) console.log(`${' '.repeat(width)}    · [${s.severity}] ${s.label}`)
  console.log()
}

// duplicate detection
const base = cases[0].text
const r2 = auditReview(base, { authorHistory: [base] })
console.log(`Duplicate of own review        verdict=${r2.verdict} (expect reject)`)
