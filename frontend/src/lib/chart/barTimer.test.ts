import { describe, expect, it } from 'vitest'
import {
  ALL_CHART_INTERVALS,
  formatBarCountdown,
  formatIntervalLabel,
  istBucketStart,
  mergeIntervalOptions,
  secondsUntilBarClose,
} from './barTimer'

describe('barTimer', () => {
  it('includes all intervals from 1m through years in duration order', () => {
    expect(ALL_CHART_INTERVALS).toEqual([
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
    ])
    expect(mergeIntervalOptions(['15m', '1m'])).toEqual([...ALL_CHART_INTERVALS])
    expect(formatIntervalLabel('D')).toBe('1D')
    expect(formatIntervalLabel('Y')).toBe('1Y')
    expect(formatIntervalLabel('5m')).toBe('5m')
  })

  it('computes countdown timers cleanly across minute, hour, and year frames', () => {
    // 2026-06-15 04:00:15 UTC = 2026-06-15 09:30:15 IST
    const nowMs = Date.UTC(2026, 5, 15, 4, 0, 15)
    expect(secondsUntilBarClose('1m', nowMs)).toBe(45)
    expect(formatBarCountdown('1m', nowMs)).toBe('00:45')
    expect(formatBarCountdown('5m', nowMs)).toBe('04:45')
    expect(formatBarCountdown('1h', nowMs)).toBe('29:45')
    expect(formatBarCountdown('Y', nowMs)).toMatch(/^\d+d \d{2}h$/)
  })

  it('buckets IST timestamps cleanly for intraday and calendar intervals', () => {
    const utcSec = Math.floor(Date.UTC(2026, 5, 15, 4, 2, 30) / 1000) // 09:32:30 IST
    const b1m = istBucketStart(utcSec, '1m')
    const b5m = istBucketStart(utcSec, '5m')
    const bY = istBucketStart(utcSec, 'Y')
    expect(b1m % 60).toBe(0)
    expect(b5m % 300).toBe(0)
    expect(b5m).toBeLessThanOrEqual(b1m)
    expect(bY).toBe(Math.floor(Date.UTC(2026, 0, 1) / 1000))
  })
})
