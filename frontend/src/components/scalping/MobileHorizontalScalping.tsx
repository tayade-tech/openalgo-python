import { Maximize2, Minimize2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ScalpChart } from '@/components/scalping/ScalpChart'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { priceDecimals } from '@/lib/scalpingPrice'
import type { TickView } from '@/lib/scalpingTick'
import type { AppMode } from '@/stores/themeStore'
import type {
  OptionChainRow,
  PendingLimit,
  ScalpingAction,
  ScalpingPositionRow,
  ScalpingProduct,
  SearchInstrument,
  Segment,
  SelectedLeg,
} from '@/types/scalping'

export type ChartLegChoice = 'UNDERLYING' | 'CE' | 'PE'

interface ViewportOrientation {
  isPortrait: boolean
  isMobileViewport: boolean
  isCompactWidth: boolean
}

function readViewportOrientation(): ViewportOrientation {
  if (typeof window === 'undefined') {
    return { isPortrait: false, isMobileViewport: false, isCompactWidth: false }
  }
  const hasMatchMedia = typeof window.matchMedia === 'function'
  const isPortrait = hasMatchMedia
      ? window.matchMedia('(orientation: portrait)').matches
      : window.innerHeight > window.innerWidth
  const isMobileViewport = hasMatchMedia
      ? isPortrait
          ? window.matchMedia('(max-width: 960px)').matches
          : window.matchMedia('(max-width: 960px) and (max-height: 540px)').matches
      : isPortrait
          ? window.innerWidth <= 960
          : window.innerWidth <= 960 && window.innerHeight <= 540
  const isCompactWidth = hasMatchMedia
      ? window.matchMedia('(max-width: 1023px)').matches
      : window.innerWidth < 1024
  return { isPortrait, isMobileViewport, isCompactWidth }
}

interface MobileHorizontalScalpingProps {
  // Mode / header
  armed: boolean
  setArmed: (armed: boolean) => void
  onExit: () => void
  wsBadge: { label: string; variant: 'default' | 'secondary' | 'destructive' }
  isAuthenticated: boolean
  isFallbackMode: boolean
  lastLatencyMs: number | null
  appMode: AppMode
  isTogglingMode: boolean
  onToggleAppMode: () => void

  // Instrument selectors
  exchanges: readonly string[]
  exchange: string
  setExchange: (ex: string) => void
  segment: Segment
  setSegment: (seg: Segment) => void
  isEquityExch: boolean
  optionsMode: boolean
  isSingle: boolean
  underlying: string
  allUnderlyings: string[]
  onSelectUnderlying: (und: string) => void
  expiry: string
  setExpiry: (exp: string) => void
  expiries: string[]
  ceStrike: string
  setCeStrike: (s: string) => void
  peStrike: string
  setPeStrike: (s: string) => void
  chain: OptionChainRow[]
  foExchange: string

  // Single-instrument (Equity / Futures)
  instrument: SearchInstrument | null
  setInstrument: (inst: SearchInstrument | null) => void
  searchQuery: string
  setSearchQuery: (q: string) => void
  equityResults: SearchInstrument[]
  futContracts: Array<{ symbol: string; expiry: string; lotsize: number; tick_size: number | null }>

  // Order parameters
  lots: number
  setLots: (fn: (n: number) => number) => void
  setLotsDirect: (n: number) => void
  maxLots: number
  equityShares: number
  setEquityShares: (fn: (q: number) => number) => void
  setEquitySharesDirect: (q: number) => void
  product: ScalpingProduct
  setProduct: (p: ScalpingProduct) => void
  orderType: 'MARKET' | 'LIMIT'
  setOrderType: (t: 'MARKET' | 'LIMIT') => void
  limitPrice: string
  setLimitPrice: (v: string) => void
  predefSlOn: boolean
  setPredefSlOn: (v: boolean) => void
  predefSlValue: string
  setPredefSlValue: (v: string) => void
  predefSlUnit: 'PTS' | 'PCT'
  setPredefSlUnit: (u: 'PTS' | 'PCT') => void
  predefTgtOn: boolean
  setPredefTgtOn: (v: boolean) => void
  predefTgtValue: string
  setPredefTgtValue: (v: string) => void
  predefTgtUnit: 'PTS' | 'PCT'
  setPredefTgtUnit: (u: 'PTS' | 'PCT') => void

  // Summary strip
  activeLotsize: number
  perOrderLots: number
  ceOrderValue: number | null
  peOrderValue: number | null
  orderValue: number | null
  formatOrderValue: (n: number) => string
  netQty: number
  mtm: number

  // Legs, ticks & chart
  ceLeg: SelectedLeg | null
  peLeg: SelectedLeg | null
  singleLeg: SelectedLeg | null
  ceTick?: TickView
  peTick?: TickView
  singleTick?: TickView
  underlyingTick?: TickView
  underlyingSym: string
  underlyingExch: string
  chartTf: string
  setChartTf: (tf: string) => void
  chartTimeframes: readonly string[]

  // Actions
  onSubmitOrder: (leg: SelectedLeg | null, action: ScalpingAction) => void
  onCloseAll: () => void
  onCancelAll: () => void
  onCloseRow: (row: ScalpingPositionRow) => void
  onOpenRowSL: (row: ScalpingPositionRow) => void
  positionRows: ScalpingPositionRow[]
  pendingLimits: PendingLimit[]
  onCancelLimit: (id: number) => void
}

export function MobileHorizontalScalping({
                                           armed,
                                           setArmed,
                                           onExit,
                                           wsBadge,
                                           isAuthenticated,
                                           isFallbackMode,
                                           lastLatencyMs,
                                           appMode,
                                           isTogglingMode,
                                           onToggleAppMode,
                                           exchanges,
                                           exchange,
                                           setExchange,
                                           segment,
                                           setSegment,
                                           isEquityExch,
                                           optionsMode,
                                           isSingle,
                                           underlying,
                                           allUnderlyings,
                                           onSelectUnderlying,
                                           expiry,
                                           setExpiry,
                                           expiries,
                                           ceStrike,
                                           setCeStrike,
                                           peStrike,
                                           setPeStrike,
                                           chain,
                                           foExchange,
                                           instrument,
                                           setInstrument,
                                           searchQuery,
                                           setSearchQuery,
                                           equityResults,
                                           futContracts,
                                           lots,
                                           setLots,
                                           setLotsDirect,
                                           maxLots,
                                           equityShares,
                                           setEquityShares,
                                           setEquitySharesDirect,
                                           product,
                                           setProduct,
                                           orderType,
                                           setOrderType,
                                           limitPrice,
                                           setLimitPrice,
                                           predefSlOn,
                                           setPredefSlOn,
                                           predefSlValue,
                                           setPredefSlValue,
                                           predefSlUnit,
                                           setPredefSlUnit,
                                           predefTgtOn,
                                           setPredefTgtOn,
                                           predefTgtValue,
                                           setPredefTgtValue,
                                           predefTgtUnit,
                                           setPredefTgtUnit,
                                           activeLotsize,
                                           perOrderLots,
                                           ceOrderValue,
                                           peOrderValue,
                                           orderValue,
                                           formatOrderValue,
                                           netQty,
                                           mtm,
                                           ceLeg,
                                           peLeg,
                                           singleLeg,
                                           ceTick,
                                           peTick,
                                           singleTick,
                                           underlyingTick,
                                           underlyingSym,
                                           underlyingExch,
                                           chartTf,
                                           setChartTf,
                                           chartTimeframes,
                                           onSubmitOrder,
                                           onCloseAll,
                                           onCancelAll,
                                           onCloseRow,
                                           onOpenRowSL,
                                           positionRows,
                                           pendingLimits,
                                           onCancelLimit,
                                         }: MobileHorizontalScalpingProps) {
  const [chartLeg, setChartLeg] = useState<ChartLegChoice>('UNDERLYING')
  const [topExpanded, setTopExpanded] = useState(true)
  const [{ isPortrait, isMobileViewport, isCompactWidth }, setOrientation] =
      useState<ViewportOrientation>(readViewportOrientation)

  // Listen to screen orientation and viewport changes automatically
  useEffect(() => {
    if (typeof window === 'undefined') return
    const update = () => setOrientation(readViewportOrientation())
    const mqPortrait =
        typeof window.matchMedia === 'function' ? window.matchMedia('(orientation: portrait)') : null

    mqPortrait?.addEventListener('change', update)
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    return () => {
      mqPortrait?.removeEventListener('change', update)
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])

  // Lock background document scrollbars while horizontal cockpit overlay is active
  useEffect(() => {
    if (typeof document === 'undefined') return
    const prevBodyOverflow = document.body.style.overflow
    const prevHtmlOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevBodyOverflow
      document.documentElement.style.overflow = prevHtmlOverflow
    }
  }, [])

  const underlyingOptions =
      underlying && !allUnderlyings.includes(underlying)
          ? [underlying, ...allUnderlyings]
          : allUnderlyings

  const activeGraph = (() => {
    if (isSingle) {
      return {
        symbol: singleLeg?.symbol ?? '',
        exchange: singleLeg?.exchange ?? '',
        title: singleLeg?.symbol || (segment === 'EQUITY' ? 'Equity' : 'Futures'),
        ltp: singleTick?.ltp,
        dec: priceDecimals(singleLeg?.exchange ?? exchange),
      }
    }
    if (chartLeg === 'CE') {
      return {
        symbol: ceLeg?.symbol ?? '',
        exchange: ceLeg?.exchange ?? foExchange,
        title: ceStrike ? `CE ${ceStrike}` : 'Call (CE)',
        ltp: ceTick?.ltp,
        dec: priceDecimals(ceLeg?.exchange ?? foExchange),
      }
    }
    if (chartLeg === 'PE') {
      return {
        symbol: peLeg?.symbol ?? '',
        exchange: peLeg?.exchange ?? foExchange,
        title: peStrike ? `PE ${peStrike}` : 'Put (PE)',
        ltp: peTick?.ltp,
        dec: priceDecimals(peLeg?.exchange ?? foExchange),
      }
    }
    return {
      symbol: underlyingSym,
      exchange: underlyingExch,
      title: underlying || 'Underlying',
      ltp: underlyingTick?.ltp,
      dec: priceDecimals(underlyingExch),
    }
  })()

  const ceDecimals = priceDecimals(ceLeg?.exchange ?? foExchange)
  const peDecimals = priceDecimals(peLeg?.exchange ?? foExchange)
  const singleDecimals = priceDecimals(singleLeg?.exchange ?? exchange)

  const ceLtpLabel = ceTick?.ltp != null ? ceTick.ltp.toFixed(ceDecimals) : '—'
  const peLtpLabel = peTick?.ltp != null ? peTick.ltp.toFixed(peDecimals) : '—'
  const singleLtpLabel = singleTick?.ltp != null ? singleTick.ltp.toFixed(singleDecimals) : '—'

  const ceStrikeLabel = ceStrike ? `CE ${ceStrike}` : 'CE —'
  const peStrikeLabel = peStrike ? `PE ${peStrike}` : 'PE —'

  const isPortraitLayout = isPortrait && isMobileViewport

  // Shared responsive classes for identical Buy Call / Sell Call / Buy Put / Sell Put button sizes
  const buyButtonClass = isPortraitLayout
      ? 'h-14 w-full flex-col gap-0.5 rounded-xl bg-green-600 px-1.5 py-1 text-white hover:bg-green-700'
      : 'min-h-0 w-full flex-1 flex-col gap-0.5 rounded-xl bg-green-600 px-1.5 py-1 text-white hover:bg-green-700'

  const sellButtonClass = isPortraitLayout
      ? 'h-14 w-full flex-col gap-0.5 rounded-xl border-red-500/40 px-1.5 py-1 text-red-600 hover:bg-red-600 hover:text-white dark:text-red-400'
      : 'min-h-0 w-full flex-1 flex-col gap-0.5 rounded-xl border-red-500/40 px-1.5 py-1 text-red-600 hover:bg-red-600 hover:text-white dark:text-red-400'

  const topActionSlotClass = isPortraitLayout ? 'h-9 w-full' : 'h-7 w-full shrink-0 sm:h-8'

  const modeToggleControl = (
      <div
          className={`${topActionSlotClass} flex items-center justify-center gap-1 rounded-xl border px-1 text-[10px] font-medium ${
              appMode === 'analyzer'
                  ? 'border-purple-500/40 bg-purple-500/15 text-purple-400'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
          }`}
      >
      <span
          className={appMode === 'live' ? 'font-semibold text-emerald-500' : 'text-muted-foreground'}
      >
        Live
      </span>
        <Switch
            checked={appMode === 'analyzer'}
            onCheckedChange={() => onToggleAppMode()}
            disabled={isTogglingMode}
            aria-label="Toggle Live or Analyze mode"
            data-testid="live-analyze-toggle"
            className="scale-75 sm:scale-90"
        />
        <span
            className={
              appMode === 'analyzer' ? 'font-semibold text-purple-400' : 'text-muted-foreground'
            }
        >
        Analyze
      </span>
      </div>
  )

  const callActionColumn = (
      <div
          className={
            isPortraitLayout
                ? 'flex flex-col justify-between gap-1.5'
                : 'flex min-h-0 w-[104px] shrink-0 flex-col justify-between gap-1 sm:w-[116px]'
          }
      >
        {modeToggleControl}
        {isSingle ? (
            <Button
                className={buyButtonClass}
                disabled={!singleLeg}
                onClick={() => onSubmitOrder(singleLeg, 'BUY')}
            >
              <span className="text-xs font-semibold leading-tight sm:text-sm">Buy</span>
              <span className="truncate max-w-full font-mono text-[10px] font-medium text-white/90">
            ({singleLeg?.symbol ?? '—'} @ {singleLtpLabel})
          </span>
            </Button>
        ) : (
            <>
              <Button
                  className={buyButtonClass}
                  disabled={!ceLeg}
                  onClick={() => onSubmitOrder(ceLeg, 'BUY')}
              >
                <span className="text-xs font-semibold leading-tight sm:text-sm">Buy Call</span>
                <span className="truncate max-w-full font-mono text-[10px] font-medium text-white/95">
              ({ceStrikeLabel} @ {ceLtpLabel})
            </span>
              </Button>
              <Button
                  variant="outline"
                  className={sellButtonClass}
                  disabled={!ceLeg}
                  onClick={() => onSubmitOrder(ceLeg, 'SELL')}
              >
                <span className="text-xs font-semibold leading-tight sm:text-sm">Sell Call</span>{' '}
                <span className="font-mono text-[10px] font-medium">({ceStrikeLabel})</span>
              </Button>
            </>
        )}
      </div>
  )

  const putActionColumn = (
      <div
          className={
            isPortraitLayout
                ? 'flex flex-col justify-between gap-1.5'
                : 'flex min-h-0 w-[104px] shrink-0 flex-col justify-between gap-1 sm:w-[116px]'
          }
      >
        <Button
            variant="outline"
            onClick={onCloseAll}
            className={`${topActionSlotClass} rounded-xl border-red-500/60 bg-red-500/10 px-1 text-[10px] font-semibold leading-tight text-red-500 hover:bg-red-600 hover:text-white dark:text-red-400`}
            title="Closes only the scalping strategy's positions (freeze-safe)"
        >
          Close All Positions
        </Button>
        {isSingle ? (
            <Button
                className={
                  isPortraitLayout
                      ? 'h-14 w-full flex-col gap-0.5 rounded-xl bg-red-600 px-1.5 py-1 text-white hover:bg-red-700'
                      : 'min-h-0 w-full flex-1 flex-col gap-0.5 rounded-xl bg-red-600 px-1.5 py-1 text-white hover:bg-red-700'
                }
                disabled={!singleLeg}
                onClick={() => onSubmitOrder(singleLeg, 'SELL')}
            >
              <span className="text-xs font-semibold leading-tight sm:text-sm">Sell</span>
              <span className="truncate max-w-full font-mono text-[10px] font-medium text-white/90">
            ({singleLeg?.symbol ?? '—'} @ {singleLtpLabel})
          </span>
            </Button>
        ) : (
            <>
              <Button
                  className={buyButtonClass}
                  disabled={!peLeg}
                  onClick={() => onSubmitOrder(peLeg, 'BUY')}
              >
                <span className="text-xs font-semibold leading-tight sm:text-sm">Buy Put</span>
                <span className="truncate max-w-full font-mono text-[10px] font-medium text-white/95">
              ({peStrikeLabel} @ {peLtpLabel})
            </span>
              </Button>
              <Button
                  variant="outline"
                  className={sellButtonClass}
                  disabled={!peLeg}
                  onClick={() => onSubmitOrder(peLeg, 'SELL')}
              >
                <span className="text-xs font-semibold leading-tight sm:text-sm">Sell Put</span>{' '}
                <span className="font-mono text-[10px] font-medium">({peStrikeLabel})</span>
              </Button>
            </>
        )}
      </div>
  )

  const graphPanel = (
      <div
          data-testid="mobile-horizontal-graph-panel"
          className={
            isPortraitLayout
                ? 'flex min-h-[240px] flex-1 flex-col overflow-hidden rounded-xl border bg-card'
                : 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card'
          }
      >
        <div className="flex flex-wrap items-center justify-between gap-1 border-b px-2 py-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold">Graph</span>
            {optionsMode ? (
                <div className="inline-flex rounded-md border p-0.5 text-[10px]">
                  {(
                      [
                        { key: 'UNDERLYING', label: underlying || 'Index' },
                        { key: 'CE', label: `CE ${ceStrike || ''}`.trim() },
                        { key: 'PE', label: `PE ${peStrike || ''}`.trim() },
                      ] as const
                  ).map((item) => (
                      <button
                          type="button"
                          key={item.key}
                          onClick={() => setChartLeg(item.key)}
                          className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                              chartLeg === item.key
                                  ? 'bg-primary text-primary-foreground'
                                  : 'text-muted-foreground hover:text-foreground'
                          }`}
                      >
                        {item.label}
                      </button>
                  ))}
                </div>
            ) : (
                <span className="font-mono text-[10px] text-muted-foreground">{activeGraph.title}</span>
            )}
            {activeGraph.ltp != null && (
                <span className="font-mono text-[11px] font-semibold tabular-nums">
              {activeGraph.ltp.toFixed(activeGraph.dec)}
            </span>
            )}
          </div>

          <div className="inline-flex items-center rounded-md border p-0.5">
            {chartTimeframes.map((tf) => (
                <button
                    type="button"
                    key={tf}
                    onClick={() => setChartTf(tf)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                        chartTf === tf
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                  {tf}
                </button>
            ))}
          </div>
        </div>

        <div className="relative min-h-0 flex-1">
          <ScalpChart
              symbol={activeGraph.symbol}
              exchange={activeGraph.exchange}
              interval={chartTf}
              title={activeGraph.title}
          />
        </div>
      </div>
  )

  return (
      <div
          data-testid="mobile-horizontal-scalping"
          data-orientation={isPortraitLayout ? 'portrait' : 'landscape'}
          className={`fixed inset-0 z-50 bg-background ${
              isPortraitLayout
                  ? 'h-dvh w-full overflow-x-hidden overflow-y-auto'
                  : 'h-dvh w-screen overflow-hidden'
          }`}
      >
        {/* Primary cockpit container — strictly bounded inside viewport in landscape with zero page scrollbars */}
        <div
            className={`flex min-w-0 flex-col ${
                isPortraitLayout ? 'min-h-dvh gap-2 p-2' : 'h-full w-full gap-1 overflow-hidden p-1.5'
            }`}
        >
          {/* Row 1: Consolidated Upper Section (Instrument selectors + Lots + ProductType + OrderType + SL + Target + Collapse/Exit) */}
          <div className="flex shrink-0 items-start gap-1">
            <div className="flex min-w-0 flex-1 flex-wrap items-end gap-x-1.5 gap-y-0.5 rounded-xl border bg-card px-1.5 py-0.5">
              {/* Collapse & 1-Click controls */}
              <div className="flex shrink-0 items-center gap-1 border-r pr-1.5">
                <button
                    type="button"
                    onClick={() => setTopExpanded((v) => !v)}
                    className="flex h-7 w-7 items-center justify-center rounded-md border bg-background text-muted-foreground hover:text-foreground"
                    title={topExpanded ? 'Collapse selectors' : 'Expand selectors'}
                    aria-label={topExpanded ? 'Collapse selectors' : 'Expand selectors'}
                >
                  {topExpanded ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                  )}
                </button>
                <label
                    className="flex cursor-pointer items-center gap-1 rounded-md border px-1.5 py-1 text-[11px] font-medium whitespace-nowrap"
                    title="One-Click trading (skip confirmation)"
                >
                  <Checkbox checked={armed} onCheckedChange={(v) => setArmed(v === true)} />
                  <span className={armed ? 'font-semibold text-red-500' : 'text-muted-foreground'}>
                  1-Click
                </span>
                </label>
              </div>

              {topExpanded ? (
                  <>
                    <div className="flex shrink-0 flex-col">
                  <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                    Exchange
                  </span>
                      <Select value={exchange} onValueChange={setExchange}>
                        <SelectTrigger className="h-7 min-w-[70px] px-2 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[60]">
                          {exchanges.map((x) => (
                              <SelectItem key={x} value={x}>
                                {x}
                              </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex shrink-0 flex-col">
                  <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                    Segment
                  </span>
                      <Select value={segment} onValueChange={(v) => setSegment(v as Segment)}>
                        <SelectTrigger className="h-7 min-w-[88px] px-2 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[60]">
                          {isEquityExch ? (
                              <SelectItem value="EQUITY">Equity</SelectItem>
                          ) : (
                              <>
                                <SelectItem value="OPTIONS">Options</SelectItem>
                                <SelectItem value="FUTURES">Futures</SelectItem>
                              </>
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    {isEquityExch ? (
                        <div className="flex shrink-0 flex-col">
                    <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                      Symbol
                    </span>
                          <div className="flex items-center gap-1">
                            <Input
                                value={instrument ? instrument.symbol : searchQuery}
                                placeholder="Search symbol"
                                className="h-7 w-[125px] px-2 text-xs"
                                onChange={(e) => {
                                  setInstrument(null)
                                  setSearchQuery(e.target.value)
                                }}
                            />
                            {!instrument && equityResults.length > 0 && (
                                <Select
                                    value=""
                                    onValueChange={(sym) => {
                                      const match = equityResults.find((r) => r.symbol === sym)
                                      if (match) {
                                        setInstrument(match)
                                        setSearchQuery('')
                                      }
                                    }}
                                >
                                  <SelectTrigger className="h-7 min-w-[92px] px-2 text-xs">
                                    <SelectValue placeholder="Pick…" />
                                  </SelectTrigger>
                                  <SelectContent className="z-[60] max-h-60">
                                    {equityResults.slice(0, 25).map((r) => (
                                        <SelectItem key={`${r.exchange}:${r.symbol}`} value={r.symbol}>
                                          {r.symbol}
                                        </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                            )}
                          </div>
                        </div>
                    ) : (
                        <div className="flex shrink-0 flex-col">
                    <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                      Underlying
                    </span>
                          <Select value={underlying} onValueChange={onSelectUnderlying}>
                            <SelectTrigger className="h-7 min-w-[96px] px-2 font-mono text-xs">
                              <SelectValue placeholder="Underlying" />
                            </SelectTrigger>
                            <SelectContent className="z-[60] max-h-64">
                              {underlyingOptions.slice(0, 200).map((nm) => (
                                  <SelectItem key={nm} value={nm}>
                                    {nm}
                                  </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                    )}

                    {optionsMode && (
                        <>
                          <div className="flex shrink-0 flex-col">
                      <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                        Expiry
                      </span>
                            <Select value={expiry} onValueChange={setExpiry} disabled={!underlying}>
                              <SelectTrigger className="h-7 min-w-[100px] px-2 text-xs">
                                <SelectValue placeholder="Expiry" />
                              </SelectTrigger>
                              <SelectContent className="z-[60] max-h-64">
                                {expiries.map((e) => (
                                    <SelectItem key={e} value={e}>
                                      {e}
                                    </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="flex shrink-0 flex-col">
                      <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                        Call Strike
                      </span>
                            <Select
                                value={ceStrike}
                                onValueChange={setCeStrike}
                                disabled={chain.length === 0}
                            >
                              <SelectTrigger className="h-7 min-w-[122px] px-2 text-xs">
                                <SelectValue placeholder="CE" />
                              </SelectTrigger>
                              <SelectContent className="z-[60] max-h-64">
                                {chain.map((r) => (
                                    <SelectItem key={`mh-ce-${r.strike}`} value={String(r.strike)}>
                                      {r.strike} {r.ce.label ? `(${r.ce.label})` : ''}
                                    </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="flex shrink-0 flex-col">
                      <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                        Put Strike
                      </span>
                            <Select
                                value={peStrike}
                                onValueChange={setPeStrike}
                                disabled={chain.length === 0}
                            >
                              <SelectTrigger className="h-7 min-w-[122px] px-2 text-xs">
                                <SelectValue placeholder="PE" />
                              </SelectTrigger>
                              <SelectContent className="z-[60] max-h-64">
                                {chain.map((r) => (
                                    <SelectItem key={`mh-pe-${r.strike}`} value={String(r.strike)}>
                                      {r.strike} {r.pe.label ? `(${r.pe.label})` : ''}
                                    </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </>
                    )}

                    {!isEquityExch && segment === 'FUTURES' && (
                        <div className="flex shrink-0 flex-col">
                    <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                      Expiry
                    </span>
                          <Select
                              value={instrument?.symbol ?? ''}
                              disabled={!underlying || futContracts.length === 0}
                              onValueChange={(sym) => {
                                const c = futContracts.find((x) => x.symbol === sym)
                                if (c) {
                                  setInstrument({
                                    symbol: c.symbol,
                                    exchange,
                                    lotsize: c.lotsize,
                                    name: underlying,
                                  })
                                }
                              }}
                          >
                            <SelectTrigger className="h-7 min-w-[112px] px-2 text-xs">
                              <SelectValue placeholder="Expiry" />
                            </SelectTrigger>
                            <SelectContent className="z-[60] max-h-64">
                              {futContracts.map((c) => (
                                  <SelectItem key={c.symbol} value={c.symbol}>
                                    {c.expiry}
                                  </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                    )}

                    {/* Order Parameters inside the upper collapsible section alongside CE/PE strikes */}
                    <div className="flex shrink-0 flex-col">
                  <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                    {segment === 'EQUITY' ? 'Qty' : 'Lots'}
                  </span>
                      <div className="flex items-center gap-1">
                        {segment === 'EQUITY' ? (
                            <>
                              <Button
                                  variant="outline"
                                  size="icon-sm"
                                  className="h-7 w-7"
                                  onClick={() => setEquityShares((q) => Math.max(1, q - 1))}
                              >
                                −
                              </Button>
                              <Input
                                  type="number"
                                  inputMode="numeric"
                                  min={1}
                                  value={equityShares}
                                  onChange={(e) =>
                                      setEquitySharesDirect(Math.max(1, Number(e.target.value) || 1))
                                  }
                                  className="h-7 w-14 px-1 text-center font-mono text-xs tabular-nums"
                              />
                              <Button
                                  variant="outline"
                                  size="icon-sm"
                                  className="h-7 w-7"
                                  onClick={() => setEquityShares((q) => q + 1)}
                              >
                                +
                              </Button>
                            </>
                        ) : (
                            <>
                              <Button
                                  variant="outline"
                                  size="icon-sm"
                                  className="h-7 w-7"
                                  onClick={() => setLots((n) => Math.max(1, n - 1))}
                              >
                                −
                              </Button>
                              <Input
                                  type="number"
                                  inputMode="numeric"
                                  min={1}
                                  max={maxLots}
                                  value={lots}
                                  onChange={(e) =>
                                      setLotsDirect(
                                          Math.max(
                                              1,
                                              Math.min(maxLots, Math.floor(Number(e.target.value) || 1))
                                          )
                                      )
                                  }
                                  className="h-7 w-14 px-1 text-center font-mono text-xs tabular-nums"
                              />
                              <Button
                                  variant="outline"
                                  size="icon-sm"
                                  className="h-7 w-7"
                                  onClick={() => setLots((n) => Math.min(maxLots, n + 1))}
                              >
                                +
                              </Button>
                            </>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col">
                  <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                    ProductType
                  </span>
                      <Select value={product} onValueChange={(v) => setProduct(v as ScalpingProduct)}>
                        <SelectTrigger className="h-7 min-w-[78px] px-2 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[60]">
                          <SelectItem value="MIS">MIS</SelectItem>
                          {segment !== 'EQUITY' && <SelectItem value="NRML">NRML</SelectItem>}
                          {segment === 'EQUITY' && <SelectItem value="CNC">CNC</SelectItem>}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex shrink-0 flex-col">
                  <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                    OrderType
                  </span>
                      <div className="flex items-center gap-1">
                        <Select
                            value={orderType}
                            onValueChange={(v) => setOrderType(v as 'MARKET' | 'LIMIT')}
                        >
                          <SelectTrigger className="h-7 min-w-[84px] px-2 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="z-[60]">
                            <SelectItem value="MARKET">Market</SelectItem>
                            <SelectItem value="LIMIT">Limit</SelectItem>
                          </SelectContent>
                        </Select>
                        {orderType === 'LIMIT' && (
                            <Input
                                type="number"
                                inputMode="decimal"
                                value={limitPrice}
                                onChange={(e) => setLimitPrice(e.target.value)}
                                placeholder="Price"
                                className="h-7 w-16 px-1.5 font-mono text-xs"
                            />
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col" title="Auto stop-loss on every entry">
                      <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">SL</span>
                      <div className="flex items-center gap-1">
                        <Checkbox
                            checked={predefSlOn}
                            onCheckedChange={(v) => setPredefSlOn(v === true)}
                        />
                        <Input
                            type="number"
                            inputMode="decimal"
                            disabled={!predefSlOn}
                            value={predefSlValue}
                            onChange={(e) => setPredefSlValue(e.target.value)}
                            placeholder="0"
                            className="h-7 w-12 px-1 text-center font-mono text-xs"
                        />
                        <Select
                            value={predefSlUnit}
                            onValueChange={(v) => setPredefSlUnit(v as 'PTS' | 'PCT')}
                        >
                          <SelectTrigger className="h-7 min-w-[60px] px-1.5 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="z-[60]">
                            <SelectItem value="PTS">Pts</SelectItem>
                            <SelectItem value="PCT">%</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col" title="Auto target on every entry">
                  <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">
                    Target
                  </span>
                      <div className="flex items-center gap-1">
                        <Checkbox
                            checked={predefTgtOn}
                            onCheckedChange={(v) => setPredefTgtOn(v === true)}
                        />
                        <Input
                            type="number"
                            inputMode="decimal"
                            disabled={!predefTgtOn}
                            value={predefTgtValue}
                            onChange={(e) => setPredefTgtValue(e.target.value)}
                            placeholder="0"
                            className="h-7 w-12 px-1 text-center font-mono text-xs"
                        />
                        <Select
                            value={predefTgtUnit}
                            onValueChange={(v) => setPredefTgtUnit(v as 'PTS' | 'PCT')}
                        >
                          <SelectTrigger className="h-7 min-w-[60px] px-1.5 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="z-[60]">
                            <SelectItem value="PTS">Pts</SelectItem>
                            <SelectItem value="PCT">%</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </>
              ) : (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs">
                <span className="font-semibold">
                  {exchange} · {optionsMode ? `${underlying} ${expiry}` : singleLeg?.symbol || '—'}
                </span>
                    {optionsMode && (
                        <span className="text-muted-foreground">
                    CE {ceStrike || '—'} · PE {peStrike || '—'}
                  </span>
                    )}
                    <span className="text-muted-foreground">
                  · {segment === 'EQUITY' ? `${equityShares} qty` : `${lots} lot`} · {product} ·{' '}
                      {orderType}
                </span>
                  </div>
              )}
            </div>

            <Button
                variant="ghost"
                size="icon-sm"
                onClick={onExit}
                className="h-9 w-8 shrink-0 rounded-xl border"
                title="Exit Horizontal View"
                aria-label="Exit Mobile Horizontal View"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Summary strip + inline armed limits */}
          <div className="flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[10px] leading-tight sm:text-[11px]">
            {segment !== 'EQUITY' && (
                <span className="text-muted-foreground">
              {lots} × {activeLotsize || '?'} = {lots * (activeLotsize || 0)} qty
                  {lots > perOrderLots
                      ? ` · split into ${Math.ceil(lots / perOrderLots)} orders (max ${perOrderLots} lots/order)`
                      : activeLotsize > 0
                          ? ` · single order (max ${perOrderLots} lots/order)`
                          : ''}
            </span>
            )}
            {optionsMode
                ? (ceOrderValue !== null || peOrderValue !== null) && (
                <span>
                  Order Value:{' '}
                  <span className="font-semibold">CE {formatOrderValue(ceOrderValue ?? 0)}</span>
                  {' · '}
                  <span className="font-semibold">PE {formatOrderValue(peOrderValue ?? 0)}</span>
                </span>
            )
                : orderValue !== null && (
                <span>
                  Order Value: <span className="font-semibold">{formatOrderValue(orderValue)}</span>
                </span>
            )}
            <span>
            Net Qty: <span className="font-semibold">{netQty}</span>
          </span>
            <span>
            MTM:{' '}
              <span className={`font-semibold ${mtm >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {mtm.toFixed(2)}
            </span>
          </span>

            {pendingLimits.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 font-sans">
                  {pendingLimits.map((pl) => (
                      <span
                          key={pl.id}
                          className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0 font-mono text-[10px]"
                      >
                  <span className={pl.action === 'BUY' ? 'text-green-600' : 'text-red-600'}>
                    {pl.action}
                  </span>
                        {pl.quantity} {pl.symbol} @ {pl.limit_price}
                        <button
                            type="button"
                            onClick={() => onCancelLimit(pl.id)}
                            className="px-0.5 text-muted-foreground hover:text-foreground"
                        >
                    ×
                  </button>
                </span>
                  ))}
                  <Button
                      variant="outline"
                      size="sm"
                      className="h-5 px-1.5 text-[10px]"
                      onClick={onCancelAll}
                  >
                    Cancel Limits
                  </Button>
                </div>
            )}

            <div className="ml-auto flex items-center gap-1.5 font-sans">
              {lastLatencyMs != null && (
                  <span className="font-mono text-[10px] text-muted-foreground">{lastLatencyMs}ms</span>
              )}
              <Badge variant={wsBadge.variant} className="h-4 px-1.5 text-[10px]">
                {!isAuthenticated && isFallbackMode ? 'REST' : wsBadge.label}
              </Badge>
            </div>
          </div>

          {/* Full 18-field Positions strip directly below summary strip (2-tier 9-col layout on <1024px avoids horizontal scrollbars) */}
          <div
              data-testid="mobile-horizontal-positions"
              className="max-h-[68px] w-full min-w-0 shrink-0 overflow-y-auto overflow-x-hidden rounded-lg border bg-card"
          >
            {isCompactWidth ? (
                <div className="font-mono text-[9px] leading-tight">
                  <div className="sticky top-0 z-[1] border-b bg-muted/80 px-1.5 py-0.5 text-muted-foreground backdrop-blur-xs">
                    <div className="grid grid-cols-9 gap-x-1">
                      <span className="truncate">Symbol</span>
                      <span>Product</span>
                      <span>Side</span>
                      <span className="text-right">Net Qty</span>
                      <span className="text-right">LTP</span>
                      <span className="text-right">SL</span>
                      <span className="text-right">TP</span>
                      <span className="text-right">TSL</span>
                      <span className="text-right">Risk</span>
                    </div>
                    <div className="grid grid-cols-9 gap-x-1">
                      <span className="text-right">R. P&amp;L</span>
                      <span className="text-right">UR. P&amp;L</span>
                      <span className="text-right">P&amp;L</span>
                      <span>Action</span>
                      <span className="text-right">Avg Price</span>
                      <span className="text-right">Buy Qty</span>
                      <span className="text-right">Buy Price</span>
                      <span className="text-right">Sell Price</span>
                      <span className="text-right">Sell Qty</span>
                    </div>
                  </div>
                  {positionRows.map((r) => {
                    const open = r.netQty !== 0
                    const dec = priceDecimals(r.exchange)
                    return (
                        <div
                            key={`mh-grid-${r.exchange}:${r.symbol}:${r.product}`}
                            className="border-b px-1.5 py-0.5 last:border-0"
                        >
                          <div className="grid grid-cols-9 items-center gap-x-1">
                            <span className="truncate font-semibold">{r.symbol}</span>
                            <span>{r.product}</span>
                            <span
                                className={
                                  r.side === 'BUY'
                                      ? 'text-green-600'
                                      : r.side === 'SELL'
                                          ? 'text-red-600'
                                          : 'text-muted-foreground'
                                }
                            >
                        {r.side}
                      </span>
                            <span className="text-right tabular-nums">{r.netQty}</span>
                            <span className="text-right tabular-nums">
                        {r.ltp ? r.ltp.toFixed(dec) : '—'}
                      </span>
                            <span className="text-right tabular-nums">
                        {r.sl != null ? r.sl.toFixed(dec) : '-'}
                      </span>
                            <span className="text-right tabular-nums">
                        {r.target != null ? r.target.toFixed(dec) : '-'}
                      </span>
                            <span className="text-right tabular-nums">
                        {r.trailingStep != null ? `±${r.trailingStep}` : '-'}
                      </span>
                            <span className="text-right">
                        {open ? (
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-4 px-1 text-[9px]"
                                onClick={() => onOpenRowSL(r)}
                            >
                              {r.sl != null || r.target != null ? 'Edit' : 'Set'}
                            </Button>
                        ) : (
                            '-'
                        )}
                      </span>
                          </div>
                          <div className="grid grid-cols-9 items-center gap-x-1">
                      <span
                          className={`text-right tabular-nums ${
                              r.realizedPnl >= 0 ? 'text-green-600' : 'text-red-600'
                          }`}
                      >
                        {r.realizedPnl.toFixed(2)}
                      </span>
                            <span
                                className={`text-right tabular-nums ${
                                    r.unrealizedPnl >= 0 ? 'text-green-600' : 'text-red-600'
                                }`}
                            >
                        {r.unrealizedPnl.toFixed(2)}
                      </span>
                            <span
                                className={`text-right font-semibold tabular-nums ${
                                    r.totalPnl >= 0 ? 'text-green-600' : 'text-red-600'
                                }`}
                            >
                        {r.totalPnl.toFixed(2)}
                      </span>
                            <span>
                        {open ? (
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-4 px-1 text-[9px]"
                                onClick={() => onCloseRow(r)}
                            >
                              Close
                            </Button>
                        ) : (
                            '-'
                        )}
                      </span>
                            <span className="text-right tabular-nums">
                        {r.avgPrice ? r.avgPrice.toFixed(dec) : '—'}
                      </span>
                            <span className="text-right tabular-nums">{r.buyQty}</span>
                            <span className="text-right tabular-nums">
                        {r.buyAvg ? r.buyAvg.toFixed(dec) : '—'}
                      </span>
                            <span className="text-right tabular-nums">
                        {r.sellAvg ? r.sellAvg.toFixed(dec) : '—'}
                      </span>
                            <span className="text-right tabular-nums">{r.sellQty}</span>
                          </div>
                        </div>
                    )
                  })}
                  {positionRows.length === 0 && (
                      <div className="px-2 py-0.5 text-center text-muted-foreground">
                        No positions or trades today
                      </div>
                  )}
                </div>
            ) : (
                <table className="w-full text-left font-mono text-[10px] leading-tight">
                  <thead className="sticky top-0 z-[1] border-b bg-muted/80 text-muted-foreground backdrop-blur-xs">
                  <tr>
                    <th className="whitespace-nowrap px-1.5 py-0.5">Symbol</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5">Product</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5">Side</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">Net Qty</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">LTP</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">SL</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">TP</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">TSL</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5">Risk</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">R. P&amp;L</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">UR. P&amp;L</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">P&amp;L</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5">Action</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">Avg Price</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">Buy Qty</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">Buy Price</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">Sell Price</th>
                    <th className="whitespace-nowrap px-1.5 py-0.5 text-right">Sell Qty</th>
                  </tr>
                  </thead>
                  <tbody>
                  {positionRows.map((r) => {
                    const open = r.netQty !== 0
                    const dec = priceDecimals(r.exchange)
                    return (
                        <tr
                            key={`mh-${r.exchange}:${r.symbol}:${r.product}`}
                            className="border-b last:border-0"
                        >
                          <td className="whitespace-nowrap px-1.5 py-0.5">{r.symbol}</td>
                          <td className="whitespace-nowrap px-1.5 py-0.5">{r.product}</td>
                          <td
                              className={`whitespace-nowrap px-1.5 py-0.5 ${
                                  r.side === 'BUY'
                                      ? 'text-green-600'
                                      : r.side === 'SELL'
                                          ? 'text-red-600'
                                          : 'text-muted-foreground'
                              }`}
                          >
                            {r.side}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                            {r.netQty}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                            {r.ltp ? r.ltp.toFixed(dec) : '—'}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                            {r.sl != null ? r.sl.toFixed(dec) : '-'}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                            {r.target != null ? r.target.toFixed(dec) : '-'}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                            {r.trailingStep != null ? `±${r.trailingStep}` : '-'}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5">
                            {open ? (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-5 px-1.5 text-[10px]"
                                    onClick={() => onOpenRowSL(r)}
                                >
                                  {r.sl != null || r.target != null ? 'Edit' : 'Set'}
                                </Button>
                            ) : (
                                '-'
                            )}
                          </td>
                          <td
                              className={`whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums ${
                                  r.realizedPnl >= 0 ? 'text-green-600' : 'text-red-600'
                              }`}
                          >
                            {r.realizedPnl.toFixed(2)}
                          </td>
                          <td
                              className={`whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums ${
                                  r.unrealizedPnl >= 0 ? 'text-green-600' : 'text-red-600'
                              }`}
                          >
                            {r.unrealizedPnl.toFixed(2)}
                          </td>
                          <td
                              className={`whitespace-nowrap px-1.5 py-0.5 text-right font-semibold tabular-nums ${
                                  r.totalPnl >= 0 ? 'text-green-600' : 'text-red-600'
                              }`}
                          >
                            {r.totalPnl.toFixed(2)}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5">
                            {open ? (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-5 px-1.5 text-[10px]"
                                    onClick={() => onCloseRow(r)}
                                >
                                  Close
                                </Button>
                            ) : (
                                '-'
                            )}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                            {r.avgPrice ? r.avgPrice.toFixed(dec) : '—'}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                            {r.buyQty}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                            {r.buyAvg ? r.buyAvg.toFixed(dec) : '—'}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                            {r.sellAvg ? r.sellAvg.toFixed(dec) : '—'}
                          </td>
                          <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                            {r.sellQty}
                          </td>
                        </tr>
                    )
                  })}
                  {positionRows.length === 0 && (
                      <tr>
                        <td colSpan={18} className="px-2 py-0.5 text-center text-muted-foreground">
                          No positions or trades today
                        </td>
                      </tr>
                  )}
                  </tbody>
                </table>
            )}
          </div>

          {/* Row 4: Call Actions | Center Graph | Close All + Put Actions */}
          {isPortraitLayout ? (
              <div className="flex min-h-0 flex-1 flex-col gap-2">
                {graphPanel}
                <div className="grid grid-cols-2 items-end gap-2">
                  {callActionColumn}
                  {putActionColumn}
                </div>
              </div>
          ) : (
              <div className="flex min-h-0 w-full min-w-0 flex-1 items-stretch gap-1.5">
                {callActionColumn}
                {graphPanel}
                {putActionColumn}
              </div>
          )}
        </div>
      </div>
  )
}
