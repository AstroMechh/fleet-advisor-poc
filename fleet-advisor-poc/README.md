# Fleet Connection Advisor

A Next.js POC that pulls 5-day weather forecasts for one or more cities and turns them into a connectivity risk assessment and infrastructure investment recommendation for vehicle fleets.

---

## Stack

- **Next.js 15** (App Router) + **React 19** + **TypeScript**
- **OpenWeatherMap Forecast API** — 5-day / 3-hour forecast data
- **JSON flat-file store** — persists the last 100 analysis runs locally

---

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Set environment variables

Copy the example file and fill in your key:

```bash
cp .env.local.example .env.local
```

| Variable | Description |
|---|---|
| `OPENWEATHER_API_KEY` | Free API key from [openweathermap.org](https://openweathermap.org/api) |

### 3. Run

```bash
npm run dev   # development — http://localhost:3000
npm run build && npm start  # production
```

---

## How It Works

### 1. Forecast fetch

When you click **Analyze**, the frontend POSTs `{ locations, fleetSize }` to `/api/analyze`.

For each city the API calls OpenWeatherMap's 5-day forecast endpoint, which returns **40 data points** in 3-hour intervals:

```
GET /data/2.5/forecast?q={city}&units=metric&cnt=40
```

---

### 2. Per-city risk scores

Two independent scores are calculated per city — **Communication Risk** and **Route Risk** — both on a `0.0 – 1.0` scale.

Each of the 40 forecast slots is evaluated and the **worst single slot drives the final score** (i.e. `Math.max` across all slots, clamped to 1).

#### Communication Risk (`commScore`)

Measures conditions that disrupt wireless connectivity and vehicle telematics.

| Condition | Weather code range | Score added |
|---|---|---|
| Thunderstorm | `200–299` | `+0.35` |
| High wind (> 13.9 m/s / 50 km/h) | — | `+0.40` |
| Heavy rain (> 10 mm / 3 h) | — | `+0.20` |
| Light rain (> 0 mm / 3 h) | — | `+0.05` |

Multiple conditions in the same slot **stack** before clamping to 1. Example: a thunderstorm with heavy rain scores `0.35 + 0.20 = 0.55` → **Moderate**.

#### Route Risk (`routeScore`)

Measures conditions that physically impede vehicle movement.

| Condition | Weather code range | Score added |
|---|---|---|
| Snow / sleet | `600–699` | `+0.50` |
| Fog / haze / dust | `700–799` | `+0.30` |
| Heavy rain (> 25 mm / 3 h) | — | `+0.40` |
| Moderate rain (> 10 mm / 3 h) | — | `+0.25` |

---

### 3. Risk label thresholds

Both per-city scores and the combined regional score are bucketed using the same thresholds:

| Score range | Label |
|---|---|
| `0.00 – 0.24` | **Low** |
| `0.25 – 0.49` | **Moderate** |
| `0.50 – 0.74` | **High** |
| `0.75 – 1.00` | **Critical** |

---

### 4. Regional combined score

After all cities are scored individually, a single **regional score** is derived:

```
avgComm  = mean( commRisk_index / 3 )   across all cities
avgRoute = mean( routeRisk_index / 3 )  across all cities

combinedScore = (avgComm + avgRoute) / 2
```

Where `risk_index` maps `Low → 0`, `Moderate → 1`, `High → 2`, `Critical → 3`. Dividing by 3 normalises each back to `0.0 – 1.0` before averaging. The combined score is then converted to a label using the same thresholds above.

---

### 5. Investment recommendation

The investment figure represents the estimated connectivity infrastructure cost for the fleet under the assessed risk level.

| Regional risk | Cost per vehicle |
|---|---|
| Low | $200 |
| Moderate | $600 |
| High | $1,200 |
| Critical | $2,500 |

```
investmentUsd = costPerVehicle × fleetSize
```

Example: a fleet of 50 vehicles in a **High** risk region → `$1,200 × 50 = $60,000`.

---

## Data Persistence

Each analysis run is saved to `data/runs.json` with a UUID and timestamp. The store keeps the **100 most recent runs**. The **History** tab reads this file via `GET /api/history`.

---

## API

### `POST /api/analyze`

**Request body:**
```json
{
  "locations": ["Mexico City", "Guadalajara"],
  "fleetSize": 50
}
```

**Response:** a `FleetRun` object containing per-city breakdowns, the combined risk level, and the investment recommendation.

### `GET /api/history`

Returns an array of all saved `FleetRun` objects, newest first.
