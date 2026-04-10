'use client'
import { useState, useEffect } from 'react'
import type { FleetRun, CityResult } from '@/lib/store'

const RISK_COLOR = {
  Low: '#4ade80',
  Moderate: '#facc15',
  High: '#fb923c',
  Critical: '#f87171',
}

const RISK_BG = {
  Low: '#14532d33',
  Moderate: '#71350033',
  High: '#7c290033',
  Critical: '#7f1d1d33',
}

export default function Home() {
  const [tab, setTab] = useState<'analyze' | 'history'>('analyze')
  const [cityInput, setCityInput] = useState('')
  const [cities, setCities] = useState<string[]>([])
  const [fleetSize, setFleetSize] = useState(50)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<FleetRun | null>(null)
  const [history, setHistory] = useState<FleetRun[]>([])
  const [histLoading, setHistLoading] = useState(false)

  function addCity() {
    const v = cityInput.trim().replace(/,$/, '')
    if (!v || cities.includes(v)) return
    setCities(p => [...p, v])
    setCityInput('')
  }

  function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addCity() }
  }

  async function analyze() {
    if (loading) return
    // auto-add whatever is still typed in the input
    const pending = cityInput.trim().replace(/,$/, '')
    const finalCities = pending && !cities.includes(pending) ? [...cities, pending] : cities
    if (!finalCities.length) { setError('Add at least one city'); return }
    if (pending) { setCities(finalCities); setCityInput('') }
    setLoading(true); setError(null)
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locations: finalCities, fleetSize }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Error'); return }
      setResult(data as FleetRun)
    } catch { setError('Network error') }
    finally { setLoading(false) }
  }

  async function loadHistory() {
    setHistLoading(true)
    try {
      const res = await fetch('/api/history')
      setHistory(await res.json() as FleetRun[])
    } finally { setHistLoading(false) }
  }

  useEffect(() => { if (tab === 'history') loadHistory() }, [tab])

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '2rem 1.5rem' }}>
      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: '#60a5fa', marginBottom: 4 }}>
          ⚡ Fleet Connection Advisor
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
          Weather-based investment recommendation for fleet connectivity
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: '1.5rem', borderBottom: '1px solid #1e293b', paddingBottom: 8 }}>
        {(['analyze', 'history'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '6px 16px', borderRadius: 6, border: 'none', fontSize: '0.875rem', fontWeight: 600,
              background: tab === t ? '#1d4ed8' : 'transparent',
              color: tab === t ? '#fff' : '#94a3b8',
              transition: 'all 0.15s',
            }}
          >
            {t === 'analyze' ? 'Analyze' : 'History'}
          </button>
        ))}
      </div>

      {/* Analyze Tab */}
      {tab === 'analyze' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Form */}
          <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 10, padding: '1.25rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 12 }}>
              <input
                value={cityInput}
                onChange={e => setCityInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Add city (Enter or comma)"
                style={{
                  flex: '1 1 220px', background: '#1e293b', border: '1px solid #334155',
                  borderRadius: 6, padding: '8px 12px', color: '#e2e8f0', fontSize: '0.875rem', outline: 'none',
                }}
              />
              <button
                onClick={addCity}
                style={{ padding: '8px 16px', background: '#334155', border: 'none', borderRadius: 6, color: '#e2e8f0', fontSize: '0.875rem' }}
              >
                Add
              </button>
              <label style={{ color: '#94a3b8', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>Fleet size</label>
              <input
                type="number" value={fleetSize} min={1} max={500}
                onChange={e => setFleetSize(Math.max(1, Math.min(500, Number(e.target.value))))}
                style={{
                  width: 80, background: '#1e293b', border: '1px solid #334155',
                  borderRadius: 6, padding: '8px 12px', color: '#e2e8f0', fontSize: '0.875rem', outline: 'none',
                }}
              />
              <button
                onClick={analyze}
                disabled={loading || (cities.length === 0 && !cityInput.trim())}
                style={{
                  padding: '8px 20px', background: loading || (cities.length === 0 && !cityInput.trim()) ? '#1e3a5f' : '#2563eb',
                  border: 'none', borderRadius: 6, color: '#fff', fontSize: '0.875rem', fontWeight: 600,
                  opacity: loading || (cities.length === 0 && !cityInput.trim()) ? 0.6 : 1,
                  cursor: loading || (cities.length === 0 && !cityInput.trim()) ? 'not-allowed' : 'pointer',
                }}
              >
                {loading ? 'Analyzing…' : 'Analyze →'}
              </button>
            </div>

            {/* City tags */}
            {cities.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {cities.map(c => (
                  <span key={c} style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    background: '#1e293b', border: '1px solid #334155', borderRadius: 20,
                    padding: '4px 12px', fontSize: '0.8rem', color: '#cbd5e1',
                  }}>
                    📍 {c}
                    <button
                      onClick={() => setCities(p => p.filter(x => x !== c))}
                      style={{ background: 'none', border: 'none', color: '#64748b', fontSize: 16, lineHeight: 1, padding: 0 }}
                    >×</button>
                  </span>
                ))}
              </div>
            )}

            {error && <p style={{ color: '#f87171', fontSize: '0.875rem', marginTop: 10 }}>{error}</p>}
          </div>

          {/* Results */}
          {result && (
            <>
              {/* Investment Banner */}
              <div style={{
                background: RISK_BG[result.riskLevel],
                border: `2px solid ${RISK_COLOR[result.riskLevel]}44`,
                borderRadius: 10, padding: '1.5rem',
              }}>
                <p style={{ fontSize: '0.75rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
                  Investment Recommendation
                </p>
                <p style={{ fontSize: '2.5rem', fontWeight: 800, color: '#60a5fa', marginBottom: 4 }}>
                  ${result.investmentUsd.toLocaleString()} USD
                </p>
                <p style={{ fontSize: '0.875rem', color: '#94a3b8' }}>
                  {result.fleetSize} vehicles ·{' '}
                  <span style={{ color: RISK_COLOR[result.riskLevel], fontWeight: 700 }}>{result.riskLevel}</span>{' '}
                  regional risk · 5-day forecast
                </p>
              </div>

              {/* City Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                {result.cities.map((c: CityResult) => (
                  <CityCard key={c.city} city={c} />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* History Tab */}
      {tab === 'history' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 10, padding: '1.25rem' }}>
          {histLoading ? (
            <p style={{ color: '#64748b', fontSize: '0.875rem' }}>Loading…</p>
          ) : history.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '0.875rem' }}>No analyses yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #1e293b', color: '#64748b', textAlign: 'left' }}>
                  {['Date', 'Cities', 'Fleet', 'Risk', 'Investment'].map(h => (
                    <th key={h} style={{ padding: '8px 12px 8px 0', fontWeight: 500, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map(run => (
                  <tr key={run.id} style={{ borderBottom: '1px solid #1e293b22' }}>
                    <td style={{ padding: '10px 12px 10px 0', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                      {new Date(run.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td style={{ padding: '10px 12px 10px 0' }}>{run.locations.join(', ')}</td>
                    <td style={{ padding: '10px 12px 10px 0', color: '#94a3b8' }}>{run.fleetSize}</td>
                    <td style={{ padding: '10px 12px 10px 0', fontWeight: 700, color: RISK_COLOR[run.riskLevel] }}>{run.riskLevel}</td>
                    <td style={{ padding: '10px 0', fontWeight: 700, color: '#60a5fa' }}>${run.investmentUsd.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}

function CityCard({ city }: { city: CityResult }) {
  return (
    <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 10, padding: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`https://openweathermap.org/img/wn/${city.icon}.png`} alt={city.condition} width={40} height={40} />
        <div>
          <p style={{ fontWeight: 600, color: '#e2e8f0' }}>{city.city}</p>
          <p style={{ fontSize: '0.75rem', color: '#94a3b8', textTransform: 'capitalize' }}>{city.condition}</p>
        </div>
      </div>
      <p style={{ fontSize: '0.875rem', color: '#cbd5e1', marginBottom: 8 }}>
        {city.tempMin}°–{city.tempMax}°C · {city.windSpeed} km/h
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <RiskBadge label="Comms" level={city.commRisk} />
        <RiskBadge label="Route" level={city.routeRisk} />
      </div>
    </div>
  )
}

function RiskBadge({ label, level }: { label: string; level: string }) {
  const color = RISK_COLOR[level as keyof typeof RISK_COLOR] ?? '#94a3b8'
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      background: '#1e293b', borderRadius: 4, padding: '4px 8px', fontSize: '0.75rem',
    }}>
      <span style={{ color: '#94a3b8' }}>{label}</span>
      <span style={{ color, fontWeight: 700 }}>{level}</span>
    </div>
  )
}
