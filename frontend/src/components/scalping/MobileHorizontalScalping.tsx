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
import { ALL_CHART_INTERVALS, formatIntervalLabel } from '@/lib/chart/barTimer'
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
  availableCapital?: number | null
  usedMargin?: number | null
  collateral?: number | null
  sessionFee?: number
  sessionBrokerage?: number
  sessionStatutory?: number
  sessionOrderCount?: number
  nextOrderFee?: number | null
  formatFeeValue?: (n: number) => string

  // Legs, ticks & chart
  ceLeg: SelectedLeg | null
  peLeg: SelectedLeg | null
  singleLeg: SelectedLeg | null
  ceTick?: TickView
  peTick?: TickView
  singleTick?: TickView
  underlyingTick?: TickView
  getStrikeLtp?: (symbol: string) => number | undefined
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
  availableCapital = null,
  usedMargin = null,
  collateral = null,
  sessionFee = 0,
  sessionBrokerage = 0,
  sessionStatutory = 0,
  sessionOrderCount = 0,
  nextOrderFee = null,
  formatFeeValue,
  ceLeg,
  peLeg,
  singleLeg,
  ceTick,
  peTick,
  singleTick,
  underlyingTick,
  getStrikeLtp,
  underlyingSym,
  underlyingExch,
  chartTf,
  setChartTf,
  chartTimeframes,
  onSubmitOrder,
  onCloseAll,
  onCancelAll,
  onCloseRow: _onCloseRow,
  onOpenRowSL: _onOpenRowSL,
  positionRows,
  pendingLimits,
  onCancelLimit,
}: MobileHorizontalScalpingProps) {
  const [chartLeg, setChartLeg] = useState<ChartLegChoice>('UNDERLYING')
  const [topExpanded, setTopExpanded] = useState(false)
  const [{ isPortrait, isMobileViewport }, setOrientation] =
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

  const rightActionButtonBase = isPortraitLayout
    ? 'h-14 w-full flex-col justify-center gap-0.5 whitespace-normal rounded-xl px-1.5 py-1.5'
    : 'h-auto min-h-0 w-full flex-1 flex-col justify-center gap-0.5 whitespace-normal rounded-xl px-1.5 py-1'

  const buyButtonClass = `${rightActionButtonBase} bg-green-600 text-white hover:bg-green-700`

  const closeAllButtonClass = `${rightActionButtonBase} border-red-500/60 bg-red-500/10 text-xs font-semibold leading-tight text-red-500 hover:bg-red-600 hover:text-white dark:text-red-400 sm:text-sm`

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

  const optionChainPanel = optionsMode ? (
    <div
      data-testid="mobile-horizontal-option-chain"
      className={
        isPortraitLayout
          ? 'flex max-h-40 min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card'
          : 'flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card'
      }
    >
      <div className="grid shrink-0 grid-cols-3 border-b bg-muted/60 px-1 py-0.5 text-center font-mono text-[9px] font-semibold text-muted-foreground">
        <span>CE</span>
        <span>Strike</span>
        <span>PE</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-border/60 font-mono text-[10px] leading-tight">
        {chain.length === 0 ? (
          <div className="px-2 py-3 text-center text-[10px] text-muted-foreground">No strikes</div>
        ) : (
          chain.map((r) => {
            const strikeStr = String(r.strike)
            const ceSelected = strikeStr === ceStrike
            const peSelected = strikeStr === peStrike
            const isAtm = r.ce.label === 'ATM' || r.pe.label === 'ATM'
            const ceRowLtp =
              (ceSelected ? ceTick?.ltp : undefined) ?? getStrikeLtp?.(r.ce.symbol) ?? r.ce.ltp
            const peRowLtp =
              (peSelected ? peTick?.ltp : undefined) ?? getStrikeLtp?.(r.pe.symbol) ?? r.pe.ltp

            return (
              <div
                key={`mh-oc-${strikeStr}`}
                className={`grid grid-cols-3 items-center gap-0.5 px-0.5 py-0.5 ${
                  isAtm ? 'bg-amber-500/10' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => setCeStrike(strikeStr)}
                  title={`Select CE ${strikeStr}`}
                  className={`rounded px-0.5 py-0.5 text-left text-[9.5px] tabular-nums transition-colors sm:text-[10px] ${
                    ceSelected
                      ? 'bg-emerald-600 font-semibold text-white'
                      : 'text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-400'
                  }`}
                >
                  {ceRowLtp != null ? ceRowLtp.toFixed(ceDecimals) : r.ce.label || 'CE'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCeStrike(strikeStr)
                    setPeStrike(strikeStr)
                  }}
                  title={`Select CE & PE ${strikeStr}`}
                  className={`rounded px-0.5 py-0.5 text-center text-[9.5px] font-semibold tabular-nums transition-colors sm:text-[10px] ${
                    ceSelected && peSelected
                      ? 'bg-primary text-primary-foreground'
                      : isAtm
                        ? 'text-amber-500 hover:bg-muted'
                        : 'text-foreground hover:bg-muted'
                  }`}
                >
                  {strikeStr}
                </button>
                <button
                  type="button"
                  onClick={() => setPeStrike(strikeStr)}
                  title={`Select PE ${strikeStr}`}
                  className={`rounded px-0.5 py-0.5 text-right text-[9.5px] tabular-nums transition-colors sm:text-[10px] ${
                    peSelected
                      ? 'bg-emerald-600 font-semibold text-white'
                      : 'text-red-500 hover:bg-red-500/15 dark:text-red-400'
                  }`}
                >
                  {peRowLtp != null ? peRowLtp.toFixed(peDecimals) : r.pe.label || 'PE'}
                </button>
              </div>
            )
          })
        )}
      </div>
    </div>
  ) : (
    <div
      data-testid="mobile-horizontal-option-chain"
      className="flex min-h-0 flex-1 flex-col justify-center gap-1 rounded-xl border bg-card p-2 text-center font-mono text-[10px]"
    >
      <span className="truncate font-semibold">{singleLeg?.symbol ?? '—'}</span>
      <span className="text-xs font-bold tabular-nums text-emerald-500">LTP {singleLtpLabel}</span>
    </div>
  )

  const callActionColumn = (
    <div
      className={
        isPortraitLayout
          ? 'flex flex-col justify-between gap-1.5'
          : 'flex min-h-0 w-[148px] shrink-0 flex-col justify-between gap-1 sm:w-[168px]'
      }
    >
      {modeToggleControl}
      {optionChainPanel}
    </div>
  )

  const putActionColumn = (
    <div
      className={
        isPortraitLayout
          ? 'flex flex-col justify-between gap-1.5'
          : 'flex min-h-0 w-[114px] shrink-0 flex-col justify-between gap-1 sm:w-[126px]'
      }
    >
      <Button
        variant="outline"
        onClick={onCloseAll}
        className={closeAllButtonClass}
        title="Closes only the scalping strategy's positions (freeze-safe)"
      >
        <span>Close All</span> <span>Positions</span>
      </Button>
      {isSingle ? (
        <Button
          className={buyButtonClass}
          disabled={!singleLeg}
          onClick={() => onSubmitOrder(singleLeg, 'BUY')}
        >
          <span className="text-xs font-semibold leading-tight sm:text-sm">Buy</span>
          <span className="max-w-full truncate font-mono text-[10px] leading-tight text-white/85">
            {singleLeg?.symbol ?? '—'}
          </span>
          <span className="font-mono text-xs font-bold leading-tight tabular-nums text-white sm:text-[13px]">
            @ {singleLtpLabel}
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
            <span className="font-mono text-[10px] font-medium leading-tight text-white/90">
              {ceStrikeLabel}
            </span>{' '}
            <span className="font-mono text-xs font-bold leading-tight tabular-nums text-white sm:text-[13px]">
              @ {ceLtpLabel}
            </span>
          </Button>
          <Button
            className={buyButtonClass}
            disabled={!peLeg}
            onClick={() => onSubmitOrder(peLeg, 'BUY')}
          >
            <span className="text-xs font-semibold leading-tight sm:text-sm">Buy Put</span>
            <span className="font-mono text-[10px] font-medium leading-tight text-white/90">
              {peStrikeLabel}
            </span>{' '}
            <span className="font-mono text-xs font-bold leading-tight tabular-nums text-white sm:text-[13px]">
              @ {peLtpLabel}
            </span>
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
      <div className="flex flex-wrap items-center justify-between gap-1 border-b px-2 py-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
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
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 py-1 font-mono text-[11px] leading-tight">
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
                  {predefSlOn && predefSlValue
                    ? ` · SL ${predefSlValue}${predefSlUnit === 'PCT' ? '%' : 'pt'}`
                    : ''}
                  {predefTgtOn && predefTgtValue
                    ? ` · TP ${predefTgtValue}${predefTgtUnit === 'PCT' ? '%' : 'pt'}`
                    : ''}
                </span>
              </div>
            )}
          </div>

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onExit}
            className="h-8 w-8 shrink-0 rounded-xl border"
            title="Exit Horizontal View"
            aria-label="Exit Mobile Horizontal View"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Compact 1-line summary strip + inline armed limits + chart timeframe */}
        <div
          data-testid="mobile-horizontal-summary"
          className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] leading-tight"
        >
          {segment !== 'EQUITY' && (
            <span className="text-muted-foreground">
              {lots * (activeLotsize || 0)} qty ({lots}×{activeLotsize || '?'}
              {lots > perOrderLots
                ? ` · ${Math.ceil(lots / perOrderLots)} ord`
                : activeLotsize > 0
                  ? ` · max ${perOrderLots}/ord`
                  : ''}
              )
            </span>
          )}
          {optionsMode
            ? (ceOrderValue !== null || peOrderValue !== null) && (
                <span>
                  Val:{' '}
                  <span className="font-semibold">CE {formatOrderValue(ceOrderValue ?? 0)}</span>
                  {' · '}
                  <span className="font-semibold">PE {formatOrderValue(peOrderValue ?? 0)}</span>
                </span>
              )
            : orderValue !== null && (
                <span>
                  Val: <span className="font-semibold">{formatOrderValue(orderValue)}</span>
                </span>
              )}
          <span>
            Net: <span className="font-semibold">{netQty}</span>
          </span>
          <span
            className={`rounded px-1.5 py-0.5 font-semibold tabular-nums ${
              mtm >= 0
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-red-500/15 text-red-600 dark:text-red-400'
            }`}
          >
            MTM {mtm.toFixed(2)}
          </span>
          {availableCapital !== null && (
            <span
              data-testid="mobile-horizontal-capital"
              title={[
                `Available Capital: ${availableCapital.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
                usedMargin !== null
                  ? `Used Margin: ${usedMargin.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
                  : null,
                collateral !== null && collateral > 0
                  ? `Collateral: ${collateral.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              className="rounded border border-border/60 bg-muted/40 px-1.5 py-0.5 tabular-nums"
            >
              Cap <span className="font-semibold">{formatOrderValue(availableCapital)}</span>
            </span>
          )}
          <span
            data-testid="mobile-horizontal-fee"
            title={[
              `Today's Est. Fee (${sessionOrderCount} ord): Brokerage ${sessionBrokerage.toFixed(2)} + Taxes ${sessionStatutory.toFixed(2)}`,
              nextOrderFee !== null && nextOrderFee > 0
                ? `Next order est: ${nextOrderFee.toFixed(2)}`
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            className="rounded border border-border/60 bg-muted/40 px-1.5 py-0.5 text-amber-600 tabular-nums dark:text-amber-400"
          >
            Fee{' '}
            <span className="font-semibold">
              {formatFeeValue
                ? formatFeeValue(sessionFee)
                : `₹${sessionFee.toFixed(sessionFee > 0 && sessionFee < 100 ? 2 : 0)}`}
            </span>
            {sessionFee === 0 && nextOrderFee !== null && nextOrderFee > 0 && (
              <span className="ml-1 font-normal text-muted-foreground">
                (~
                {formatFeeValue
                  ? formatFeeValue(nextOrderFee)
                  : `₹${nextOrderFee.toFixed(nextOrderFee < 100 ? 2 : 0)}`}
                /ord)
              </span>
            )}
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
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-muted-foreground">TF</span>
              <Select value={chartTf} onValueChange={setChartTf}>
                <SelectTrigger
                  className="h-5 min-w-[60px] px-1.5 text-[10px] font-medium"
                  aria-label="Chart timeframe"
                  data-testid="mobile-chart-timeframe-select"
                >
                  <SelectValue placeholder="TF" />
                </SelectTrigger>
                <SelectContent className="z-[60]">
                  {(chartTimeframes.length ? chartTimeframes : ALL_CHART_INTERVALS).map((tf) => (
                    <SelectItem key={tf} value={tf}>
                      {formatIntervalLabel(tf)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {lastLatencyMs != null && (
              <span className="font-mono text-[10px] text-muted-foreground">{lastLatencyMs}ms</span>
            )}
            <Badge variant={wsBadge.variant} className="h-4 px-1.5 text-[10px]">
              {!isAuthenticated && isFallbackMode ? 'REST' : wsBadge.label}
            </Badge>
          </div>
        </div>

        {/* Compact 7-column running-positions strip directly below summary strip (hidden when no open positions so chart gets full height) */}
        {(() => {
          const runningPositions = positionRows.filter((r) => r.netQty !== 0)
          if (runningPositions.length === 0) return null
          return (
            <div
              data-testid="mobile-horizontal-positions"
              className="max-h-[56px] w-full min-w-0 shrink-0 overflow-y-auto overflow-x-hidden rounded-lg border bg-card"
            >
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
                  </tr>
                </thead>
                <tbody>
                  {runningPositions.map((r) => {
                    const dec = priceDecimals(r.exchange)
                    return (
                      <tr
                        key={`mh-${r.exchange}:${r.symbol}:${r.product}`}
                        className="border-b last:border-0"
                      >
                        <td className="max-w-[140px] truncate whitespace-nowrap px-1.5 py-0.5 font-semibold">
                          {r.symbol}
                        </td>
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
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        })()}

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
