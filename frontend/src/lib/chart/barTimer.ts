/**
 * Shared timeframe catalog, IST bar-bucketing, and bar-close countdown helpers
 * covering 1 minute (`1m`) through years (`Y`) for lightweight-charts surfaces.
 */

export const IST_OFFSET_SEC = 19800

export const ALL_CHART_INTERVALS = [
  '1m',
  '3m',
  '5m',
  '10m',
  '15m',
  '30m',
  '1h',
  '2h',
  '4h',
  'D',
  'W',
  'M',
  'Q',
  'Y',
] as const

const FIXED_INTERVAL_SEC: Record<string, number> = {
  '1s': 1,
  '5s': 5,
  '10s': 10,
  '15s': 15,
  '30s': 30,
  '45s': 45,
  '1m': 60,
  '2m': 120,
  '3m': 180,
  '5m': 300,
  '10m': 600,
  '15m': 900,
  '20m': 1200,
  '30m': 1800,
  '1h': 3600,
  '2h': 7200,
  '3h': 10800,
  '4h': 14400,
}

const INTERVAL_RANK: Record<string, number> = {
  ...FIXED_INTERVAL_SEC,
  D: 86_400,
  W: 7 * 86_400,
  M: 30 * 86_400,
  Q: 90 * 86_400,
  Y: 365 * 86_400,
}

/** Human-friendly label for timeframe controls (`D` -> `1D`, `Y` -> `1Y`, etc.). */
export function formatIntervalLabel(interval: string): string {
  if (
    interval === 'D' ||
    interval === 'W' ||
    interval === 'M' ||
    interval === 'Q' ||
    interval === 'Y'
  ) {
    return `1${interval}`
  }
  return interval
}

/** Parse numeric/calendar duration in seconds for sorting interval lists. */
export function intervalSortKey(interval: string): number {
  if (INTERVAL_RANK[interval] != null) return INTERVAL_RANK[interval]
  const m = /^(\d+)([smhDWMQY])$/.exec(interval)
  if (!m) return Number.MAX_SAFE_INTEGER
  const n = Number(m[1])
  const unit = m[2]
  if (unit === 's') return n
  if (unit === 'm') return n * 60
  if (unit === 'h') return n * 3600
  if (unit === 'D') return n * 86_400
  if (unit === 'W') return n * 7 * 86_400
  if (unit === 'M') return n * 30 * 86_400
  if (unit === 'Q') return n * 90 * 86_400
  return n * 365 * 86_400
}

/** Merge broker-supported intervals with full 1m..Y intervals in duration order. */
export function mergeIntervalOptions(
  intervals: readonly string[],
  extras: readonly string[] = ALL_CHART_INTERVALS
): string[] {
  const unique = Array.from(new Set([...intervals, ...extras].filter(Boolean)))
  return unique.sort((a, b) => intervalSortKey(a) - intervalSortKey(b))
}

/**
 * Compute the IST-shifted bar bucket start time (for `lightweight-charts`)
 * given a UTC epoch timestamp in seconds and an interval token (`1m`..`Y`).
 */
export function istBucketStart(epochUtcSec: number, interval: string): number {
  const fixed = FIXED_INTERVAL_SEC[interval]
  if (fixed) {
    return Math.floor((epochUtcSec + IST_OFFSET_SEC) / fixed) * fixed
  }

  // Shift UTC epoch into IST wall-clock components read via UTC getters
  const istMs = (epochUtcSec + IST_OFFSET_SEC) * 1000
  const d = new Date(istMs)
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth()
  const day = d.getUTCDate()

  if (interval === 'D') {
    return Math.floor(Date.UTC(y, m, day) / 1000)
  }
  if (interval === 'W') {
    const weekday = (d.getUTCDay() + 6) % 7 // Monday = 0
    return Math.floor(Date.UTC(y, m, day - weekday) / 1000)
  }
  if (interval === 'M') {
    return Math.floor(Date.UTC(y, m, 1) / 1000)
  }
  if (interval === 'Q') {
    const qMonth = Math.floor(m / 3) * 3
    return Math.floor(Date.UTC(y, qMonth, 1) / 1000)
  }
  if (interval === 'Y') {
    return Math.floor(Date.UTC(y, 0, 1) / 1000)
  }

  const parsed = /^(\d+)([smh])$/.exec(interval)
  if (parsed) {
    const n = Number(parsed[1])
    const mult = parsed[2] === 's' ? 1 : parsed[2] === 'm' ? 60 : 3600
    const sec = Math.max(1, n * mult)
    return Math.floor((epochUtcSec + IST_OFFSET_SEC) / sec) * sec
  }

  return Math.floor((epochUtcSec + IST_OFFSET_SEC) / 60) * 60
}

/** Compute the remaining seconds until the current IST bar closes. */
export function secondsUntilBarClose(interval: string, nowMs = Date.now()): number {
  const epochUtcSec = Math.floor(nowMs / 1000)
  const fixed = FIXED_INTERVAL_SEC[interval]
  if (fixed) {
    const istSec = epochUtcSec + IST_OFFSET_SEC
    const rem = fixed - (istSec % fixed)
    return rem === 0 ? fixed : rem
  }

  const parsed = /^(\d+)([smh])$/.exec(interval)
  if (parsed) {
    const n = Number(parsed[1])
    const mult = parsed[2] === 's' ? 1 : parsed[2] === 'm' ? 60 : 3600
    const sec = Math.max(1, n * mult)
    const istSec = epochUtcSec + IST_OFFSET_SEC
    const rem = sec - (istSec % sec)
    return rem === 0 ? sec : rem
  }

  const istSec = epochUtcSec + IST_OFFSET_SEC
  const d = new Date(istSec * 1000)
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth()
  const day = d.getUTCDate()

  let nextStartIstSec: number
  if (interval === 'W') {
    const weekday = (d.getUTCDay() + 6) % 7
    nextStartIstSec = Math.floor(Date.UTC(y, m, day - weekday + 7) / 1000)
  } else if (interval === 'M') {
    nextStartIstSec = Math.floor(Date.UTC(y, m + 1, 1) / 1000)
  } else if (interval === 'Q') {
    const nextQMonth = Math.floor(m / 3) * 3 + 3
    nextStartIstSec = Math.floor(Date.UTC(y, nextQMonth, 1) / 1000)
  } else if (interval === 'Y') {
    nextStartIstSec = Math.floor(Date.UTC(y + 1, 0, 1) / 1000)
  } else {
    // Default daily boundary ('D' or fallback)
    nextStartIstSec = Math.floor(Date.UTC(y, m, day + 1) / 1000)
  }

  return Math.max(1, nextStartIstSec - istSec)
}

/** Format remaining time to bar close (`MM:SS`, `HH:MM:SS`, or `Xd Yh`). */
export function formatBarCountdown(interval: string, nowMs = Date.now()): string {
  const totalSec = secondsUntilBarClose(interval, nowMs)
  const days = Math.floor(totalSec / 86_400)
  const hours = Math.floor((totalSec % 86_400) / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60

  const pad = (n: number) => String(n).padStart(2, '0')
  if (days > 0) {
    return `${days}d ${pad(hours)}h`
  }
  if (hours > 0) {
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`
  }
  return `${pad(mins)}:${pad(secs)}`
}
