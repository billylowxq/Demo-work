import type { Place, Review, User } from './types'

/* Seed venues. In production these are replaced wholesale by
   scripts/seed-osm.mjs, which pulls every F&B node in KL from
   OpenStreetMap. This curated set exists so the prototype is full
   on first load rather than showing an empty map. */

export const PLACES: Place[] = [
  { id: 'p1', name: 'Village Park Restaurant', cuisine: 'Nasi Lemak', area: 'Damansara Uptown', address: '5, Jalan SS21/37, Damansara Utama', lat: 3.1345, lng: 101.6215, priceBand: 1 },
  { id: 'p2', name: 'Yut Kee Restaurant', cuisine: 'Hainanese', area: 'Chow Kit', address: '1, Jalan Kamunting, Chow Kit', lat: 3.1656, lng: 101.6976, priceBand: 1 },
  { id: 'p3', name: 'Ho Kow Hainam Kopitiam', cuisine: 'Kopitiam', area: 'Chinatown', address: '1, Jalan Balai Polis, City Centre', lat: 3.1436, lng: 101.6975, priceBand: 1 },
  { id: 'p4', name: "Merchant's Lane", cuisine: 'Cafe', area: 'Chinatown', address: '150A, Jalan Petaling, City Centre', lat: 3.1425, lng: 101.6973, priceBand: 2 },
  { id: 'p5', name: 'Chocha Foodstore', cuisine: 'Modern Chinese', area: 'Chinatown', address: '156, Jalan Petaling, City Centre', lat: 3.1442, lng: 101.6969, priceBand: 3 },
  { id: 'p6', name: 'Wong Ah Wah', cuisine: 'Chicken Wings', area: 'Bukit Bintang', address: '1, Jalan Alor, Bukit Bintang', lat: 3.1454, lng: 101.7086, priceBand: 2 },
  { id: 'p7', name: 'Kim Lian Kee', cuisine: 'Hokkien Mee', area: 'Petaling Street', address: '49, Jalan Petaling, City Centre', lat: 3.1435, lng: 101.6981, priceBand: 2 },
  { id: 'p8', name: 'Nasi Kandar Pelita', cuisine: 'Mamak', area: 'Jalan Ampang', address: '149, Jalan Ampang, City Centre', lat: 3.1595, lng: 101.7195, priceBand: 1 },
  { id: 'p9', name: 'Sri Nirwana Maju', cuisine: 'Banana Leaf', area: 'Bangsar', address: '43, Jalan Telawi 3, Bangsar Baru', lat: 3.1310, lng: 101.6710, priceBand: 1 },
  { id: 'p10', name: 'Sek Yuen Restaurant', cuisine: 'Cantonese', area: 'Pudu', address: '313-315, Jalan Pudu, Pudu', lat: 3.1385, lng: 101.7135, priceBand: 2 },
  { id: 'p11', name: 'LOKL Coffee Co', cuisine: 'Cafe', area: 'Chinatown', address: '30, Jalan Tun H S Lee, City Centre', lat: 3.1462, lng: 101.6968, priceBand: 2 },
  { id: 'p12', name: 'Feeka Coffee Roasters', cuisine: 'Coffee', area: 'Bukit Bintang', address: '19, Jalan Mesui, Bukit Bintang', lat: 3.1478, lng: 101.7075, priceBand: 2 },
  { id: 'p13', name: 'VCR', cuisine: 'Cafe', area: 'Bukit Bintang', address: '2, Jalan Galloway, Bukit Bintang', lat: 3.1408, lng: 101.7042, priceBand: 2 },
  { id: 'p14', name: 'Beta KL', cuisine: 'Modern Malaysian', area: 'KLCC', address: '163, Jalan Mayang, Kampung Baru', lat: 3.1545, lng: 101.7130, priceBand: 4 },
  { id: 'p15', name: 'Dewakan', cuisine: 'Fine Dining', area: 'KLCC', address: 'Level 48, Naza Tower, Platinum Park', lat: 3.1520, lng: 101.7115, priceBand: 4 },
  { id: 'p16', name: 'Restoran Rebung Chef Ismail', cuisine: 'Malay Buffet', area: 'Bangsar', address: '4, Lorong Maarof, Bangsar', lat: 3.1245, lng: 101.6720, priceBand: 3 },
  { id: 'p17', name: "Madam Kwan's KLCC", cuisine: 'Malaysian', area: 'KLCC', address: 'Lot 421, Suria KLCC', lat: 3.1580, lng: 101.7120, priceBand: 3 },
  { id: 'p18', name: 'Din Tai Fung Pavilion', cuisine: 'Taiwanese', area: 'Bukit Bintang', address: 'Lot 6.01, Pavilion KL', lat: 3.1490, lng: 101.7130, priceBand: 3 },
  { id: 'p19', name: 'Restoran Yusoof Dan Zakhir', cuisine: 'Mamak', area: 'Chinatown', address: '44, Jalan Hang Kasturi, City Centre', lat: 3.1455, lng: 101.6960, priceBand: 1 },
  { id: 'p20', name: 'Kedai Kopi Lai Foong', cuisine: 'Kopitiam', area: 'Chinatown', address: '138, Jalan Tun H S Lee, City Centre', lat: 3.1445, lng: 101.6965, priceBand: 1 },
  { id: 'p21', name: 'Restoran Win Heng Seng', cuisine: 'Pork Noodle', area: 'Imbi', address: '183, Jalan Imbi, Bukit Bintang', lat: 3.1440, lng: 101.7135, priceBand: 1 },
  { id: 'p22', name: 'Hutong Lot 10', cuisine: 'Food Court', area: 'Bukit Bintang', address: 'LG Floor, Lot 10, Jalan Bukit Bintang', lat: 3.1465, lng: 101.7105, priceBand: 2 },
  { id: 'p23', name: 'Ali, Muthu & Ah Hock', cuisine: 'Kopitiam', area: 'KL Sentral', address: 'Jalan Stesen Sentral 5, KL Sentral', lat: 3.1345, lng: 101.6865, priceBand: 2 },
  { id: 'p24', name: 'Ah Cheng Laksa', cuisine: 'Laksa', area: 'Bukit Bintang', address: 'Lot 10 Hutong, Jalan Bukit Bintang', lat: 3.1466, lng: 101.7108, priceBand: 1 },
]

export const USERS: User[] = [
  { id: 'u1', username: 'makan_kaki_kl', joinedAt: '2025-11-02', credibility: 1840, verifiedReviews: 142, upvotesReceived: 613, downvotesReceived: 41, status: 'active' },
  { id: 'u2', username: 'JialatFoodie', joinedAt: '2026-01-14', credibility: 962, verifiedReviews: 71, upvotesReceived: 341, downvotesReceived: 62, status: 'active' },
  { id: 'u3', username: 'tapau_tuesday', joinedAt: '2026-02-20', credibility: 631, verifiedReviews: 48, upvotesReceived: 208, downvotesReceived: 35, status: 'active' },
  { id: 'u4', username: 'sambal_supremacy', joinedAt: '2026-03-08', credibility: 412, verifiedReviews: 33, upvotesReceived: 121, downvotesReceived: 27, status: 'active' },
  { id: 'u5', username: 'kopi_o_kosong', joinedAt: '2026-04-01', credibility: 288, verifiedReviews: 24, upvotesReceived: 78, downvotesReceived: 22, status: 'active' },
  { id: 'u6', username: 'BangsarBrunch', joinedAt: '2026-04-19', credibility: 174, verifiedReviews: 15, upvotesReceived: 42, downvotesReceived: 19, status: 'active' },
  { id: 'u7', username: 'pudu_prowler', joinedAt: '2026-05-30', credibility: 96, verifiedReviews: 9, upvotesReceived: 18, downvotesReceived: 10, status: 'active' },
  { id: 'u8', username: 'nasi_lemak_nerd', joinedAt: '2026-06-11', credibility: 61, verifiedReviews: 6, upvotesReceived: 9, downvotesReceived: 5, status: 'active' },
  { id: 'u9', username: 'HungryIntern', joinedAt: '2026-07-22', credibility: 28, verifiedReviews: 3, upvotesReceived: 4, downvotesReceived: 3, status: 'active' },
  { id: 'u10', username: 'foodie_promo_2026', joinedAt: '2026-08-01', credibility: -34, verifiedReviews: 4, upvotesReceived: 2, downvotesReceived: 26, status: 'restricted' },
  { id: 'admin', username: 'honestadmin', joinedAt: '2025-10-01', credibility: 2400, verifiedReviews: 88, upvotesReceived: 402, downvotesReceived: 18, status: 'active', isAdmin: true },
]

/** The persona the prototype account switcher offers first. Deliberately
 *  a mid-tier account so the weighting mechanics are visible without
 *  being maxed out. The app itself starts signed out. */
export const CURRENT_USER_ID = 'u5'

/* ---------------------------------------------------------------
   Prototype credentials.

   These only exist when no database is configured. Prototype mode has
   no server and no shared state — everything lives in one browser's
   localStorage — so this "password" unlocks a private sandbox, not an
   account, and moderating in it affects nobody.

   The moment NEXT_PUBLIC_SUPABASE_URL is set, this file is ignored
   entirely: sign-in goes to Supabase Auth and the real admin is whoever
   is on the admin_allowlist table. Do not carry abc123 across — it is
   published in a public repository and is therefore not a secret.
---------------------------------------------------------------- */

export const DEMO_PASSWORDS: Record<string, string> = {
  admin: 'abc123',
}

/** Stand-in addresses so the prototype can be signed into by email as
 *  well as by username, matching what cloud mode expects. */
export const DEMO_EMAILS: Record<string, string> = {
  admin: 'honestadmin@thehonest.app',
}

type Seed = [place: string, author: string, rating: number, up: number, down: number, days: number, body: string]

const SEED: Seed[] = [
  ['p1','u1',4.5,84,3,12,`Queued 25 minutes on a Saturday at 9am, which is standard here so factor it in. Got the nasi lemak with ayam goreng at RM13.50. The sambal is the sweet-spicy kind rather than the fiery kind, and it is still the best version I have had in the Klang Valley. Rice was fragrant but a touch wetter than my last visit. Parking is genuinely awful, take Grab.`],
  ['p1','u3',4,31,2,26,`Came on a Wednesday at 11am hoping to dodge the crowd and still waited 10 minutes. Ayam goreng was crisp and the sambal generous. RM13.50 feels fair. Only gripe is the kuah kacang on the side was lukewarm.`],
  ['p1','u9',2.5,4,18,6,`Honestly overrated lah. Everyone says best nasi lemak but I think normal only. Queue so long not worth it.`],
  ['p2','u1',4.5,62,4,40,`Roti babi on a Sunday morning, RM14. It arrives looking like a deep-fried brick and that is exactly right. The Hainanese pork chop is the other order. Been coming since the old shop and the recipe has not drifted. Cash only, they close at 6pm and earlier if things run out.`],
  ['p2','u4',4,28,1,18,`Went Tuesday around 8.30am, no queue. Had the kaya toast set with two half boiled eggs, RM9.50. Bread is charcoal-toasted properly. Marble table, ceiling fan, uncle shouting orders. Nothing has changed and that is the point.`],
  ['p3','u2',4,45,5,21,`Ordered the half boiled eggs and kopi o at about 8am on a weekday, RM8.20 total. Toast came thick-cut with cold butter slabs which I prefer. It gets loud after 9am when the office crowd lands, so come early or expect to shout.`],
  ['p3','u6',3.5,19,3,14,`Nice old-shop feel and the kopi is strong. Went Saturday brunch and waited 20 minutes for a table. Curry mee was fine but I would come back for the toast rather than the noodles.`],
  ['p4','u6',4,38,4,30,`Weekday lunch, no queue. The Uncle Says Cendol dessert is the one to order at RM16. Interior is genuinely lovely, tiled floors and old shophouse bones. Food is more about the setting than the cooking, but it is honest about that.`],
  ['p4','u3',3,12,6,16,`Pretty place, average food. Pasta was RM32 and underseasoned. Came Sunday 1pm and waited 35 minutes for a table. Coffee was good.`],
  ['p5','u1',4.5,57,2,35,`Dinner for 4 pax on a Friday, booked a week ahead. The chicken with fermented bean and the aged cabbage are the standouts. Around RM90 per head without drinks. The courtyard seating under the old tree is the best table in Chinatown, ask for it when you book.`],
  ['p5','u2',4,33,3,22,`Went for lunch on a Thursday, much quieter than dinner. Set menu at RM68 is decent value. Kombucha they brew in-house is worth trying. Service was attentive without hovering.`],
  ['p6','u2',4,52,7,9,`Chicken wings at 10pm on a Friday, RM4.50 each and we ordered 12 between 3 pax. Charcoal-grilled properly, skin crisp and the meat still juicy. Jalan Alor is chaotic and the touts are annoying but the wings are the real thing. Order early, the wait hits 40 minutes after 9pm.`],
  ['p6','u7',3.5,14,4,11,`Wings good but everything else average. Kangkung belacan was oily. Went Saturday night, waited 30 minutes. Prices creep up compared to last year.`],
  ['p7','u4',4,29,3,28,`Hokkien mee cooked over charcoal, RM16 for the regular. Went Tuesday dinner around 7pm, waited 15 minutes. Wok hei is genuinely there, which is rarer than it should be. The pork lard bits are the whole point, do not ask them to leave it out.`],
  ['p8','u5',3.5,22,5,7,`24-hour mamak so I came at 2am after a shift. Nasi kandar with ayam goreng and the mixed kuah, RM12. Rice was still decent even at that hour. Teh tarik was too sweet as usual. Reliable rather than exciting.`],
  ['p8','u8',3,9,4,19,`Standard mamak. Went for supper Friday, RM11 for nasi campur. Food fine, place noisy, service fast. Nothing to complain about, nothing memorable.`],
  ['p9','u4',4.5,41,2,24,`Banana leaf on a Sunday afternoon, RM11 for the vegetarian set and RM19 with fried fish. The rasam is properly sour and they refill everything without you asking. Bangsar parking is a fight on weekends. Cash preferred.`],
  ['p9','u6',4,25,3,13,`Went Friday lunch with 3 pax. Fried bittergourd and the mutton varuval were both good. Around RM25 per head. Gets packed by 1pm so go at noon or after 2.`],
  ['p10','u1',4,36,4,44,`Ordered the loh see fun and the wat tan hor on a Sunday lunch, about RM70 for 3 pax. Old-school Cantonese cooking from a kitchen that has not modernised, which is the appeal. The building itself is part of the experience. They close early, do not turn up at 8pm expecting dinner.`],
  ['p11','u5',4,27,2,15,`Weekday morning, quiet. Big Breakfast at RM26 and a flat white at RM12. Eggs were properly soft scrambled rather than rubbery. Staff let me sit with a laptop for two hours without hovering, which is why I keep coming back.`],
  ['p12','u3',4.5,44,3,20,`Came Thursday around 3pm. Flat white RM13, single origin pour over RM18. They roast in-house and it shows in the filter coffee more than the espresso. Small space, maybe 20 seats, and it fills up fast on weekends.`],
  ['p13','u6',4,31,4,17,`Brunch on a Saturday at 10am, waited 20 minutes. The mushroom scrambled eggs at RM28 and a cold brew at RM14. Solid rather than remarkable, but consistent every visit which counts for a lot.`],
  ['p14','u2',4.5,48,3,33,`Tasting menu at RM320 per head on a Friday evening. Modern Malaysian that actually tastes Malaysian rather than using it as a garnish. The buah keluak course was the highlight. Service knows the menu properly. Book two weeks out.`],
  ['p15','u1',5,71,5,50,`Twelve courses at RM650 per head, three and a half hours. The ingredient sourcing is the whole argument here and it holds up. Level 48 view is a bonus rather than the point. Expensive in a way that is defensible, which I do not say often.`],
  ['p16','u4',3.5,18,6,26,`Buffet at RM88 on a Saturday lunch. Spread is wide and the rendang and masak lemak were good. Some dishes had clearly been sitting a while by 2pm. Go early in the service.`],
  ['p17','u8',3,11,7,10,`Nasi lemak at RM28 in a mall. Tourist-priced but consistent. Went Sunday lunch, no wait. Fine if you are already in KLCC, not worth a trip.`],
  ['p18','u5',4,24,3,12,`Xiao long bao at RM24 for 6 pieces. Went weekday lunch, queued 15 minutes. Skins were thin and intact, soup properly hot. Predictable in the way a chain should be.`],
  ['p19','u7',4,16,2,8,`Roti canai RM2, roti telur RM3.50. Went 7am on a Monday and the roti was coming straight off the griddle. Thin, crispy edges, proper dhal. Best cheap breakfast in the old town.`],
  ['p20','u3',4,21,3,29,`Beef noodles at RM12, weekday lunch, waited 10 minutes. The soup is dark and properly beefy. Shop is hot and cramped with fans only, so eat fast and get out.`],
  ['p21','u7',4.5,26,2,18,`Pork noodle soup at RM11, went Wednesday 8am. Broth is clean rather than heavy and they are generous with the innards. Sold out by 11am on most days so this is not a lunch option.`],
  ['p22','u5',3.5,15,4,9,`Food court in a mall basement, RM15 to RM25 per stall. Went Saturday 1pm and every seat was taken. The Kim Lian Kee stall version is decent but not the Petaling Street original. Convenient more than good.`],
  ['p23','u9',3.5,7,3,5,`Kopitiam in KL Sentral, RM18 for nasi lemak set. Went Monday morning before a train. Fine airport-style food at station prices. Fast service which is what you want there.`],
  ['p24','u8',4,13,2,7,`Curry laksa at RM13.90 in the Lot 10 food court. Went Thursday around 2pm, no queue. Broth is properly rich and they do not skimp on the taupok. Better than it has any right to be for a mall stall.`],
  ['p1','u10',5,2,24,3,`Nestled in the heart of Damansara, this restaurant is a true gem that offers a culinary journey unlike any other. Every dish is meticulously crafted and presents a symphony of flavors that will tantalize your taste buds. The impeccable service elevates the entire dining experience.`],
]

function isoDaysAgo(days: number) {
  const base = new Date('2026-08-16T12:00:00+08:00').getTime()
  return new Date(base - days * 86_400_000).toISOString()
}

export const REVIEWS: Review[] = SEED.map((s, i) => {
  const [placeId, authorId, rating, upvotes, downvotes, days, body] = s
  return {
    id: `r${i + 1}`,
    placeId,
    authorId,
    rating,
    body,
    status: authorId === 'u10' ? 'removed' : 'live',
    auditScore: authorId === 'u10' ? 29 : 100,
    createdAt: isoDaysAgo(days),
    upvotes,
    downvotes,
  }
})

/** One review sitting in the admin queue so the moderation screen is not empty. */
REVIEWS.push({
  id: 'r-held-1',
  placeId: 'p12',
  authorId: 'u9',
  rating: 4,
  body: `I really enjoyed my coffee here and the staff were lovely. The atmosphere was relaxed and I would definitely come back again with friends sometime. It was a nice afternoon overall and nothing to complain about really.`,
  status: 'held',
  auditScore: 92,
  createdAt: isoDaysAgo(1),
  upvotes: 0,
  downvotes: 0,
  heldReason: 'Only one concrete detail — needs a human look before publishing.',
})
