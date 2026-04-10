import { NextRequest, NextResponse } from 'next/server'
import { store } from '@/lib/store'
import type { CityResult } from '@/lib/store'

const OW_BASE = 'https://api.openweathermap.org/data/2.5/forecast'

function riskLabel(score: number): 'Low' | 'Moderate' | 'High' | 'Critical' {
  if (score < 0.25) return 'Low'
  if (score < 0.50) return 'Moderate'
  if (score < 0.75) return 'High'
  return 'Critical'
}

function calcInvestment(level: string, fleetSize: number): number {
  const perVehicle = { Low: 200, Moderate: 600, High: 1200, Critical: 2500 }
  return (perVehicle[level as keyof typeof perVehicle] ?? 600) * fleetSize
}

async function fetchCity(city: string, apiKey: string): Promise<CityResult> {
  const url = `${OW_BASE}?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric&cnt=40`
  const res = await fetch(url)
  if (res.status === 404) throw new Error(`City not found: "${city}"`)
  if (!res.ok) throw new Error(`Weather API error for "${city}"`)

  const data = await res.json() as {
    list: Array<{
      weather: Array<{ id: number; description: string; icon: string }>
      main: { temp_min: number; temp_max: number }
      wind: { speed: number }
      rain?: { '3h'?: number }
      snow?: { '3h'?: number }
    }>
    city: { name: string }
  }

  const items = data.list
  // comm risk: thunderstorm or high wind
  let commScore = 0
  let routeScore = 0
  for (const item of items) {
    const id = item.weather[0]?.id ?? 800
    let c = 0, r = 0
    if (id >= 200 && id < 300) c += 0.35
    if (item.wind.speed > 13.9) c += 0.40
    const rain = item.rain?.['3h'] ?? 0
    if (rain > 10) c += 0.20; else if (rain > 0) c += 0.05
    if (id >= 600 && id < 700) r += 0.50
    if (id >= 700 && id < 800) r += 0.30
    if (rain > 25) r += 0.40; else if (rain > 10) r += 0.25
    commScore = Math.max(commScore, Math.min(1, c))
    routeScore = Math.max(routeScore, Math.min(1, r))
  }

  const first = items[0]
  return {
    city: data.city.name,
    condition: first?.weather[0]?.description ?? 'unknown',
    icon: first?.weather[0]?.icon ?? '01d',
    tempMin: Math.round(Math.min(...items.map(i => i.main.temp_min))),
    tempMax: Math.round(Math.max(...items.map(i => i.main.temp_max))),
    windSpeed: Math.round((items[0]?.wind.speed ?? 0) * 3.6),
    commRisk: riskLabel(commScore),
    routeRisk: riskLabel(routeScore),
  }
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.OPENWEATHER_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'OPENWEATHER_API_KEY not set' }, { status: 500 })

  const body = await req.json().catch(() => null) as { locations?: string[]; fleetSize?: number } | null
  const locations = body?.locations?.filter(Boolean) ?? []
  const fleetSize = Number(body?.fleetSize ?? 50)
  if (locations.length === 0) return NextResponse.json({ error: 'No cities provided' }, { status: 400 })

  let cities: CityResult[]
  try {
    cities = await Promise.all(locations.map(c => fetchCity(c, apiKey)))
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 })
  }

  const avgComm = cities.reduce((s, c) => s + ['Low','Moderate','High','Critical'].indexOf(c.commRisk), 0) / cities.length / 3
  const avgRoute = cities.reduce((s, c) => s + ['Low','Moderate','High','Critical'].indexOf(c.routeRisk), 0) / cities.length / 3
  const combinedScore = (avgComm + avgRoute) / 2
  const riskLevel = riskLabel(combinedScore)
  const investmentUsd = calcInvestment(riskLevel, fleetSize)

  const run = store.save({ locations, fleetSize, cities, combinedScore, riskLevel, investmentUsd })
  return NextResponse.json(run)
}
