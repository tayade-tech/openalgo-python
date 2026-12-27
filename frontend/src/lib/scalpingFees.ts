import type { ScalpingAction, ScalpingProduct, Segment } from '@/types/scalping'
import type { Trade } from '@/types/trading'

export interface FeeSummary {
  total: number
  brokerage: number
  statutory: number
  orderCount: number
}

export interface OrderFeeInput {
  orderValue: number | null
  lots?: number
  perOrderLots?: number
  segment: Segment
  exchange: string
  product: ScalpingProduct | string
  action?: ScalpingAction
}

const DEFAULT_BROKERAGE_PER_ORDER = 20
const SEBI_RATE = 0.000001 // Rs 10 per crore
const GST_RATE = 0.18

function isOptionSymbol(symbol: string): boolean {
  const upper = symbol.toUpperCase()
  return upper.endsWith('CE') || upper.endsWith('PE')
}

function isDerivativeExchange(exchange: string): boolean {
  const upper = exchange.toUpperCase()
  return upper === 'NFO' || upper === 'BFO' || upper === 'MCX' || upper === 'CDS'
}

interface LegChargeRates {
  brokeragePerOrder: number
  sttBuy: number
  sttSell: number
  exchTxn: number
  stampBuy: number
}

function getChargeRates(
  exchange: string,
  kind: 'OPTION' | 'FUTURE' | 'EQUITY',
  product: string,
  brokeragePerOrder = DEFAULT_BROKERAGE_PER_ORDER
): LegChargeRates {
  const upperExch = exchange.toUpperCase()
  const upperProd = product.toUpperCase()

  if (kind === 'OPTION') {
    return {
      brokeragePerOrder,
      sttBuy: 0,
      sttSell: 0.001, // 0.1% on sell premium
      exchTxn: upperExch === 'BFO' ? 0.000325 : 0.0003503,
      stampBuy: 0.00003, // 0.003% on buy value
    }
  }

  if (kind === 'FUTURE') {
    return {
      brokeragePerOrder,
      sttBuy: 0,
      sttSell: 0.0002, // 0.02% on sell value
      exchTxn: 0.0000173,
      stampBuy: 0.00002, // 0.002% on buy value
    }
  }

  // EQUITY
  const isDelivery = upperProd === 'CNC'
  return {
    brokeragePerOrder: isDelivery ? 0 : brokeragePerOrder,
    sttBuy: isDelivery ? 0.001 : 0,
    sttSell: isDelivery ? 0.001 : 0.00025,
    exchTxn: upperExch === 'BSE' ? 0.0000375 : 0.0000297,
    stampBuy: isDelivery ? 0.00015 : 0.00003,
  }
}

function computeStatutoryForTurnover(
  turnover: number,
  action: string,
  rates: LegChargeRates,
  brokerageFee: number
): number {
  const isBuy = action.toUpperCase() === 'BUY'
  const stt = turnover * (isBuy ? rates.sttBuy : rates.sttSell)
  const exchTxn = turnover * rates.exchTxn
  const sebi = turnover * SEBI_RATE
  const stamp = isBuy ? turnover * rates.stampBuy : 0
  const gst = (brokerageFee + exchTxn + sebi) * GST_RATE
  return stt + exchTxn + sebi + stamp + gst
}

/**
 * Estimates total brokerage + Indian statutory charges for executed scalping trades.
 * Flat per-order brokerage is deduplicated by unique orderid so partial fills on one
 * order are not double-counted.
 */
export function estimateTradesCharges(
  trades: Trade[],
  brokeragePerOrder = DEFAULT_BROKERAGE_PER_ORDER
): FeeSummary {
  if (!trades.length) {
    return { total: 0, brokerage: 0, statutory: 0, orderCount: 0 }
  }

  const seenOrders = new Set<string>()
  let brokerage = 0
  let statutory = 0
  let fallbackOrders = 0

  for (const t of trades) {
    const turnover =
      t.trade_value > 0 ? t.trade_value : Math.abs((t.quantity || 0) * (t.average_price || 0))
    const kind = !isDerivativeExchange(t.exchange)
      ? 'EQUITY'
      : isOptionSymbol(t.symbol)
        ? 'OPTION'
        : 'FUTURE'
    const rates = getChargeRates(t.exchange, kind, t.product || 'NRML', brokeragePerOrder)

    const orderKey = t.orderid ? `${t.exchange}:${t.orderid}` : ''
    let orderBrokerage = 0
    if (orderKey) {
      if (!seenOrders.has(orderKey)) {
        seenOrders.add(orderKey)
        orderBrokerage = rates.brokeragePerOrder
      }
    } else {
      fallbackOrders += 1
      orderBrokerage = rates.brokeragePerOrder
    }

    brokerage += orderBrokerage
    statutory += computeStatutoryForTurnover(turnover, t.action, rates, orderBrokerage)
  }

  const orderCount = seenOrders.size + fallbackOrders
  return {
    total: brokerage + statutory,
    brokerage,
    statutory,
    orderCount,
  }
}

/**
 * Estimates total charges (brokerage + statutory fees) for a prospective single-click entry,
 * accounting for freeze-qty split orders when lots > perOrderLots.
 */
export function estimateOrderCharges(
  input: OrderFeeInput,
  brokeragePerOrder = DEFAULT_BROKERAGE_PER_ORDER
): number | null {
  const { orderValue, segment, exchange, product, action = 'BUY' } = input
  if (orderValue === null || !Number.isFinite(orderValue) || orderValue <= 0) {
    return null
  }

  const kind = segment === 'OPTIONS' ? 'OPTION' : segment === 'FUTURES' ? 'FUTURE' : 'EQUITY'
  const rates = getChargeRates(exchange, kind, product, brokeragePerOrder)
  const lots = input.lots ?? 1
  const perOrderLots = input.perOrderLots ?? lots
  const orderSlices =
    segment !== 'EQUITY' && perOrderLots > 0 ? Math.max(1, Math.ceil(lots / perOrderLots)) : 1

  const brokerage = rates.brokeragePerOrder * orderSlices
  const statutory = computeStatutoryForTurnover(orderValue, action, rates, brokerage)
  return brokerage + statutory
}
