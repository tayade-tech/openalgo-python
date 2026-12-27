import { describe, expect, it } from 'vitest'
import type { Trade } from '@/types/trading'
import { estimateOrderCharges, estimateTradesCharges } from './scalpingFees'

function makeTrade(overrides: Partial<Trade> = {}): Trade {
  return {
    symbol: 'NIFTY26DEC2425000CE',
    exchange: 'NFO',
    action: 'BUY',
    quantity: 65,
    average_price: 150,
    trade_value: 9750,
    product: 'NRML',
    orderid: 'ORD-1',
    timestamp: '2026-12-25 10:00:00',
    ...overrides,
  }
}

describe('scalpingFees', () => {
  it('returns zeroes when there are no trades', () => {
    expect(estimateTradesCharges([])).toEqual({
      total: 0,
      brokerage: 0,
      statutory: 0,
      orderCount: 0,
    })
  })

  it('deduplicates flat brokerage across partial fills of the same orderid', () => {
    const fills = [
      makeTrade({ orderid: 'ORD-1', quantity: 35, trade_value: 5250 }),
      makeTrade({ orderid: 'ORD-1', quantity: 30, trade_value: 4500 }),
      makeTrade({ orderid: 'ORD-2', action: 'SELL', quantity: 65, trade_value: 10400 }),
    ]

    const result = estimateTradesCharges(fills)
    expect(result.orderCount).toBe(2)
    expect(result.brokerage).toBe(40)
    // Sell trade carries 0.1% STT (~10.40) + exch txn + GST on brokerage+txn+sebi (~7.2+)
    expect(result.statutory).toBeGreaterThan(17)
    expect(result.total).toBeCloseTo(result.brokerage + result.statutory, 6)
  })

  it('falls back to quantity * average_price when trade_value is 0', () => {
    const result = estimateTradesCharges([makeTrade({ trade_value: 0 })])
    expect(result.orderCount).toBe(1)
    expect(result.brokerage).toBe(20)
    expect(result.total).toBeGreaterThan(24)
  })

  it('accounts for freeze-qty split orders in estimateOrderCharges', () => {
    const singleSlice = estimateOrderCharges({
      orderValue: 10000,
      lots: 10,
      perOrderLots: 27,
      segment: 'OPTIONS',
      exchange: 'NFO',
      product: 'NRML',
    })
    const twoSlices = estimateOrderCharges({
      orderValue: 10000,
      lots: 30,
      perOrderLots: 27,
      segment: 'OPTIONS',
      exchange: 'NFO',
      product: 'NRML',
    })

    expect(singleSlice).not.toBeNull()
    expect(twoSlices).not.toBeNull()
    // Second slice adds Rs 20 brokerage + 18% GST = Rs 23.60
    expect((twoSlices ?? 0) - (singleSlice ?? 0)).toBeCloseTo(23.6, 2)
  })
})
