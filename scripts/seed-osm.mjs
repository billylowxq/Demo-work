#!/usr/bin/env node
/**
 * Seed KL food & beverage venues from OpenStreetMap into Supabase.
 *
 *   node scripts/seed-osm.mjs            # dry run, writes seed-preview.json
 *   node scripts/seed-osm.mjs --write    # upsert into Supabase
 *
 * Needs (only for --write):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY     <- server-side key, never ship to the client
 *
 * Why OSM and not Google Places: Google requires an active billing
 * account and charges per request, so a public test with unpredictable
 * traffic is an uncapped meter. Overpass is free, and seeding into your
 * own table means venue lookups cost nothing at runtime.
 */

import { writeFileSync } from 'node:fs'

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]

const QUERY = `
[out:json][timeout:90];
area["name"="Kuala Lumpur"]["boundary"="administrative"]->.kl;
(
  node["amenity"~"^(restaurant|cafe|fast_food|food_court)$"]["name"](area.kl);
  way["amenity"~"^(restaurant|cafe|fast_food|food_court)$"]["name"](area.kl);
);
out center tags;
`

// Rough price banding from OSM tags; refined later by real usage.
function priceBand(tags) {
  const c = (tags.cuisine ?? '').toLowerCase()
  if (tags.amenity === 'fast_food' || tags.amenity === 'food_court') return 1
  if (/fine_dining|french|japanese_fusion/.test(c)) return 4
  if (tags.amenity === 'cafe') return 2
  return 2
}

function tidyCuisine(tags) {
  const raw = tags.cuisine ?? tags.amenity ?? 'Food'
  return raw
    .split(';')[0]
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase())
}

function area(tags) {
  return (
    tags['addr:suburb'] ??
    tags['addr:neighbourhood'] ??
    tags['addr:city'] ??
    'Kuala Lumpur'
  )
}

function address(tags) {
  const parts = [tags['addr:housenumber'], tags['addr:street'], tags['addr:postcode'], tags['addr:city']]
  return parts.filter(Boolean).join(', ') || 'Kuala Lumpur'
}

async function fetchOverpass() {
  let lastErr
  for (const url of ENDPOINTS) {
    try {
      console.log(`Querying ${url} …`)
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ data: QUERY }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.json()
    } catch (err) {
      console.warn(`  failed: ${err.message}`)
      lastErr = err
    }
  }
  throw new Error(`All Overpass endpoints failed. Last: ${lastErr?.message}`)
}

const json = await fetchOverpass()

const places = json.elements
  .map((el) => {
    const lat = el.lat ?? el.center?.lat
    const lng = el.lon ?? el.center?.lon
    if (!lat || !lng || !el.tags?.name) return null
    return {
      osm_id: el.id,
      name: el.tags.name.trim(),
      cuisine: tidyCuisine(el.tags),
      area: area(el.tags),
      address: address(el.tags),
      lat,
      lng,
      price_band: priceBand(el.tags),
    }
  })
  .filter(Boolean)

// Deduplicate: OSM often carries the same venue as both node and way.
const seen = new Set()
const unique = places.filter((p) => {
  const key = `${p.name.toLowerCase()}|${p.lat.toFixed(4)}|${p.lng.toFixed(4)}`
  if (seen.has(key)) return false
  seen.add(key)
  return true
})

console.log(`\n${unique.length} unique venues (from ${json.elements.length} OSM elements)`)
console.log('Sample:', unique.slice(0, 5).map((p) => `${p.name} (${p.area})`).join(', '))

if (!process.argv.includes('--write')) {
  writeFileSync('seed-preview.json', JSON.stringify(unique, null, 2))
  console.log('\nDry run. Wrote seed-preview.json — re-run with --write to upsert into Supabase.')
  process.exit(0)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const { createClient } = await import('@supabase/supabase-js')
const supabase = createClient(url, key, { auth: { persistSession: false } })

const BATCH = 500
let written = 0
for (let i = 0; i < unique.length; i += BATCH) {
  const chunk = unique.slice(i, i + BATCH)
  const { error } = await supabase.from('places').upsert(chunk, { onConflict: 'osm_id' })
  if (error) {
    console.error('Upsert failed:', error.message)
    process.exit(1)
  }
  written += chunk.length
  console.log(`  ${written}/${unique.length}`)
}

console.log(`\nDone. ${written} venues in the places table.`)
