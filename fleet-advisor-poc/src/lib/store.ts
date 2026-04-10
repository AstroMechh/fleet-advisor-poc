import fs from 'fs'
import path from 'path'

const FILE = path.join(process.cwd(), 'data', 'runs.json')

export type CityResult = {
  city: string
  condition: string
  icon: string
  tempMin: number
  tempMax: number
  windSpeed: number
  commRisk: 'Low' | 'Moderate' | 'High' | 'Critical'
  routeRisk: 'Low' | 'Moderate' | 'High' | 'Critical'
}

export type FleetRun = {
  id: string
  createdAt: string
  locations: string[]
  fleetSize: number
  cities: CityResult[]
  combinedScore: number
  riskLevel: 'Low' | 'Moderate' | 'High' | 'Critical'
  investmentUsd: number
}

function read(): FleetRun[] {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8')) as FleetRun[]
  } catch {
    return []
  }
}

function write(runs: FleetRun[]) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  fs.writeFileSync(FILE, JSON.stringify(runs, null, 2))
}

export const store = {
  save(run: Omit<FleetRun, 'id' | 'createdAt'>): FleetRun {
    const full: FleetRun = {
      ...run,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    }
    const runs = read()
    runs.unshift(full)
    write(runs.slice(0, 100)) // keep last 100
    return full
  },
  getAll(): FleetRun[] {
    return read()
  },
}
