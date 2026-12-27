import { ChevronDown, ChevronUp, Maximize2, Minimize2, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ScalpChart } from '@/components/scalping/ScalpChart'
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

const DEFAULT_LANDSCAPE_CHAIN_WIDTH = 140
const MIN_LANDSCAPE_CHAIN_WIDTH = 96
const MAX_LANDSCAPE_CHAIN_WIDTH = 320
const DEFAULT_PORTRAIT_CHAIN_HEIGHT = 116
const MIN_PORTRAIT_CHAIN_HEIGHT = 64
const MAX_PORTRAIT_CHAIN_HEIGHT = 340

export type ChartLegChoice = 'UNDERLYING' | 'CE' | 'PE'
export type PanelFocusMode = 'balanced' | 'chart' | 'chain'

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
  wsBadge: _wsBadge,
  isAuthenticated: _isAuthenticated,
  isFallbackMode: _isFallbackMode,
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
  const [chainExpandedPortrait, setChainExpandedPortrait] = useState(true)
  const [panelFocus, setPanelFocus] = useState<PanelFocusMode>('balanced')
  const [landscapeChainWidth, setLandscapeChainWidth] = useState<number | null>(null)
  const [portraitChainHeight, setPortraitChainHeight] = useState<number | null>(null)
  const landscapeChainWrapRef = useRef<HTMLDivElement | null>(null)
  const portraitChainWrapRef = useRef<HTMLDivElement | null>(null)
  const dragCleanupRef = useRef<(() => void) | null>(null)
  const [{ isPortrait, isMobileViewport }, setOrientation] =
    useState<ViewportOrientation>(readViewportOrientation)

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.()
    }
  }, [])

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

  const toggleChartExpand = () => {
    setPanelFocus((prev) => (prev === 'chart' ? 'balanced' : 'chart'))
  }

  const toggleChainExpand = () => {
    setChainExpandedPortrait(true)
    setPanelFocus((prev) => (prev === 'chain' ? 'balanced' : 'chain'))
  }

  const startPanelResize = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    dragCleanupRef.current?.()

    const portrait = isPortraitLayout
    const startCoord = portrait ? e.clientY : e.clientX
    const measuredSize = portrait
      ? portraitChainWrapRef.current?.getBoundingClientRect().height
      : landscapeChainWrapRef.current?.getBoundingClientRect().width
    const fallbackSize = portrait ? DEFAULT_PORTRAIT_CHAIN_HEIGHT : DEFAULT_LANDSCAPE_CHAIN_WIDTH
    const startSize =
      (portrait ? portraitChainHeight : landscapeChainWidth) ??
      (measuredSize && measuredSize > 0 ? measuredSize : fallbackSize)

    setPanelFocus('balanced')
    if (portrait) setChainExpandedPortrait(true)

    const onMove = (ev: PointerEvent) => {
      const delta = portrait ? startCoord - ev.clientY : ev.clientX - startCoord
      if (portrait) {
        setPortraitChainHeight(
          Math.max(
            MIN_PORTRAIT_CHAIN_HEIGHT,
            Math.min(MAX_PORTRAIT_CHAIN_HEIGHT, startSize + delta)
          )
        )
      } else {
        setLandscapeChainWidth(
          Math.max(
            MIN_LANDSCAPE_CHAIN_WIDTH,
            Math.min(MAX_LANDSCAPE_CHAIN_WIDTH, startSize + delta)
          )
        )
      }
    }

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', cleanup)
      window.removeEventListener('pointercancel', cleanup)
      dragCleanupRef.current = null
    }

    dragCleanupRef.current = cleanup
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', cleanup)
    window.addEventListener('pointercancel', cleanup)
  }

  const resetPanelSizes = () => {
    setPanelFocus('balanced')
    setLandscapeChainWidth(null)
    setPortraitChainHeight(null)
  }

  const actionButtonBase = isPortraitLayout
    ? 'h-14 w-full flex-1 flex-col justify-center gap-0.5 whitespace-normal rounded-xl px-1 py-1'
    : 'h-auto min-h-0 w-full flex-1 flex-col justify-center gap-0.5 whitespace-normal rounded-xl px-1.5 py-1'

  const buyButtonClass = `${actionButtonBase} bg-green-600 text-white hover:bg-green-700`

  const closeAllButtonClass = `${actionButtonBase} border-red-500/60 bg-red-500/10 text-[11px] font-semibold leading-tight text-red-500 hover:bg-red-600 hover:text-white dark:text-red-400 sm:text-xs`

  const modeToggleControl = (
    <button
      type="button"
      role="switch"
      aria-checked={appMode === 'analyzer'}
      data-state={appMode === 'analyzer' ? 'checked' : 'unchecked'}
      onClick={() => onToggleAppMode()}
      disabled={isTogglingMode}
      aria-label="Toggle Live or Analyze mode"
      data-testid="live-analyze-toggle"
      title={
        appMode === 'analyzer'
          ? 'Analyze (Sandbox) mode — tap to switch to Live'
          : 'Live mode — tap to switch to Analyze'
      }
      className={`flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10px] font-semibold transition-colors ${
        appMode === 'analyzer'
          ? 'border-purple-500/50 bg-purple-500/15 text-purple-400 hover:bg-purple-500/25'
          : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          appMode === 'analyzer' ? 'bg-purple-400' : 'bg-emerald-500'
        }`}
      />
      <span>{appMode === 'analyzer' ? 'Analyze' : 'Live'}</span>
    </button>
  )

  const showChainBodyPortrait = chainExpandedPortrait && panelFocus !== 'chart'

  const optionChainPanel = optionsMode ? (
    <div
      ref={portraitChainWrapRef}
      data-testid="mobile-horizontal-option-chain"
      style={
        isPortraitLayout &&
        showChainBodyPortrait &&
        panelFocus === 'balanced' &&
        portraitChainHeight != null
          ? { height: portraitChainHeight }
          : undefined
      }
      className={
        isPortraitLayout
          ? `flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card ${
              !showChainBodyPortrait
                ? 'h-6 shrink-0'
                : panelFocus === 'chain'
                  ? 'flex-[2] min-h-[140px]'
                  : portraitChainHeight != null
                    ? 'shrink-0'
                    : 'h-[116px] shrink-0'
            }`
          : 'flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card'
      }
    >
      <div className="flex shrink-0 items-center gap-0.5 border-b bg-muted/60 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-muted-foreground">
        <div className="grid flex-1 grid-cols-3 text-center">
          <span>CE</span>
          <span>Strike</span>
          <span>PE</span>
        </div>
        <button
          type="button"
          onClick={toggleChainExpand}
          data-testid="expand-option-chain-btn"
          className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={panelFocus === 'chain' ? 'Restore option chain size' : 'Expand option chain'}
          title={panelFocus === 'chain' ? 'Restore option chain size' : 'Expand option chain'}
        >
          {panelFocus === 'chain' ? (
            <Minimize2 className="h-3 w-3" />
          ) : (
            <Maximize2 className="h-3 w-3" />
          )}
        </button>
        {isPortraitLayout && (
          <button
            type="button"
            onClick={() => {
              if (!showChainBodyPortrait) {
                setChainExpandedPortrait(true)
                if (panelFocus === 'chart') setPanelFocus('balanced')
              } else {
                setChainExpandedPortrait(false)
              }
            }}
            className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={showChainBodyPortrait ? 'Minimize option chain' : 'Show option chain'}
            title={showChainBodyPortrait ? 'Minimize Option Chain' : 'Show Option Chain'}
          >
            {showChainBodyPortrait ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronUp className="h-3 w-3" />
            )}
          </button>
        )}
      </div>
      {(!isPortraitLayout || showChainBodyPortrait) && (
        <div className="min-h-0 flex-1 divide-y divide-border/60 overflow-y-auto font-mono text-[10px] leading-tight">
          {chain.length === 0 ? (
            <div className="px-2 py-3 text-center text-[10px] text-muted-foreground">
              No strikes
            </div>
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
                  className={`grid grid-cols-3 items-center gap-0.5 px-1 py-0.5 ${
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
      )}
    </div>
  ) : (
    <div
      data-testid="mobile-horizontal-option-chain"
      className={
        isPortraitLayout
          ? 'flex shrink-0 items-center justify-between rounded-xl border bg-card px-2.5 py-1 font-mono text-[10px]'
          : 'flex min-h-0 flex-1 flex-col justify-center gap-1 rounded-xl border bg-card p-2 text-center font-mono text-[10px]'
      }
    >
      <span className="truncate font-semibold">{singleLeg?.symbol ?? '—'}</span>
      <span className="text-xs font-bold text-emerald-500 tabular-nums">LTP {singleLtpLabel}</span>
    </div>
  )

  const closeAllButton = (
    <Button
      variant="outline"
      onClick={onCloseAll}
      className={closeAllButtonClass}
      title="Closes only the scalping strategy's positions (freeze-safe)"
    >
      <span>Close All</span> <span>Positions</span>
    </Button>
  )

  const buyActions = isSingle ? (
    <Button
      className={buyButtonClass}
      disabled={!singleLeg}
      onClick={() => onSubmitOrder(singleLeg, 'BUY')}
    >
      <span className="text-xs font-semibold leading-tight">Buy</span>
      <span className="max-w-full truncate font-mono text-[9.5px] leading-tight text-white/85">
        {singleLeg?.symbol ?? '—'}
      </span>
      <span className="font-mono text-xs font-bold leading-tight text-white tabular-nums">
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
        <span className="font-mono text-[9.5px] font-medium leading-tight text-white/90">
          {ceStrikeLabel}
        </span>{' '}
        <span className="font-mono text-xs font-bold leading-tight text-white tabular-nums sm:text-[13px]">
          @ {ceLtpLabel}
        </span>
      </Button>
      <Button
        className={buyButtonClass}
        disabled={!peLeg}
        onClick={() => onSubmitOrder(peLeg, 'BUY')}
      >
        <span className="text-xs font-semibold leading-tight sm:text-sm">Buy Put</span>
        <span className="font-mono text-[9.5px] font-medium leading-tight text-white/90">
          {peStrikeLabel}
        </span>{' '}
        <span className="font-mono text-xs font-bold leading-tight text-white tabular-nums sm:text-[13px]">
          @ {peLtpLabel}
        </span>
      </Button>
    </>
  )

  const actionDock = (
    <div
      data-testid="mobile-action-dock"
      className={
        isPortraitLayout
          ? `grid shrink-0 gap-1.5 ${isSingle ? 'grid-cols-2' : 'grid-cols-3'}`
          : 'flex min-h-0 w-[104px] shrink-0 flex-col justify-between gap-1 sm:w-[116px]'
      }
    >
      {closeAllButton}
      {buyActions}
    </div>
  )

  const graphPanel = (
    <div
      data-testid="mobile-horizontal-graph-panel"
      className={
        isPortraitLayout
          ? `flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card ${
              panelFocus === 'chain' ? 'min-h-[120px] flex-1' : 'min-h-[200px] flex-[3]'
            }`
          : `flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border bg-card ${
              panelFocus === 'chain' ? 'flex-1 min-w-[140px]' : 'flex-1'
            }`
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
        <button
          type="button"
          onClick={toggleChartExpand}
          data-testid="expand-chart-btn"
          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={panelFocus === 'chart' ? 'Restore chart size' : 'Expand chart'}
          title={panelFocus === 'chart' ? 'Restore chart size' : 'Expand chart'}
        >
          {panelFocus === 'chart' ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
        </button>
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

  const handleResizerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = 16
    if (isPortraitLayout) {
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setPanelFocus('balanced')
        setChainExpandedPortrait(true)
        setPortraitChainHeight((h) =>
          Math.min(MAX_PORTRAIT_CHAIN_HEIGHT, (h ?? DEFAULT_PORTRAIT_CHAIN_HEIGHT) + step)
        )
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setPanelFocus('balanced')
        setPortraitChainHeight((h) =>
          Math.max(MIN_PORTRAIT_CHAIN_HEIGHT, (h ?? DEFAULT_PORTRAIT_CHAIN_HEIGHT) - step)
        )
      }
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      setPanelFocus('balanced')
      setLandscapeChainWidth((w) =>
        Math.min(MAX_LANDSCAPE_CHAIN_WIDTH, (w ?? DEFAULT_LANDSCAPE_CHAIN_WIDTH) + step)
      )
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setPanelFocus('balanced')
      setLandscapeChainWidth((w) =>
        Math.max(MIN_LANDSCAPE_CHAIN_WIDTH, (w ?? DEFAULT_LANDSCAPE_CHAIN_WIDTH) - step)
      )
    }
  }

  const panelResizer = (
    <button
      type="button"
      aria-label="Resize chart and option chain"
      data-testid="mobile-panel-resizer"
      onPointerDown={startPanelResize}
      onDoubleClick={resetPanelSizes}
      onKeyDown={handleResizerKeyDown}
      title="Drag to resize Chart & Option Chain (double-tap to reset)"
      className={
        isPortraitLayout
          ? 'flex h-2 w-full shrink-0 cursor-row-resize touch-none items-center justify-center bg-transparent p-0'
          : 'flex h-full w-2 shrink-0 cursor-col-resize touch-none items-center justify-center bg-transparent p-0'
      }
    >
      <span
        className={
          isPortraitLayout
            ? 'h-1 w-10 rounded-full bg-border transition-colors hover:bg-primary/60'
            : 'h-10 w-1 rounded-full bg-border transition-colors hover:bg-primary/60'
        }
      />
    </button>
  )

  return (
    <div
      data-testid="mobile-horizontal-scalping"
      data-orientation={isPortraitLayout ? 'portrait' : 'landscape'}
      className="fixed inset-0 z-50 h-dvh w-full overflow-hidden bg-background"
    >
      {/* Primary cockpit container — strictly bounded inside viewport in both orientations with zero page scrollbars */}
      <div className="flex h-full w-full min-w-0 flex-col gap-1 overflow-hidden p-1.5">
        {/* Row 1: Ultra-slim single-row top bar — Instrument summary, quick Qty/Lots, 1-Click, Live/Analyze, TF, Settings drawer & Exit */}
        <div
          data-testid="mobile-horizontal-topbar"
          className="flex shrink-0 flex-col gap-1 rounded-xl border bg-card px-1.5 py-1"
        >
          <div
            className={`flex items-center justify-between gap-1 ${
              isPortraitLayout ? 'flex-nowrap' : 'flex-wrap'
            }`}
          >
            <div
              className={`flex min-w-0 items-center gap-1 ${
                isPortraitLayout ? 'flex-nowrap' : 'flex-wrap'
              }`}
            >
              <button
                type="button"
                onClick={() => setTopExpanded((v) => !v)}
                className={`flex h-6 shrink-0 items-center gap-1 rounded-md border px-1 text-[10px] font-medium transition-colors ${
                  topExpanded
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'bg-background text-foreground hover:bg-muted'
                }`}
                title={topExpanded ? 'Collapse selectors' : 'Expand selectors'}
                aria-label={topExpanded ? 'Collapse selectors' : 'Expand selectors'}
              >
                <SlidersHorizontal className="h-3 w-3 shrink-0" />
                <span className="max-w-[68px] truncate font-mono font-semibold lg:max-w-[110px]">
                  {optionsMode ? (
                    <>
                      {underlying || '—'}
                      {expiry && <span className="hidden lg:inline"> {expiry}</span>}
                    </>
                  ) : (
                    singleLeg?.symbol || '—'
                  )}
                </span>
              </button>

              {/* Quick Lot / Share stepper always reachable with 1 tap */}
              <div
                className="flex h-6 shrink-0 items-center rounded-md border bg-background px-0.5 font-mono text-[10px]"
                title={segment === 'EQUITY' ? 'Quick Shares' : 'Quick Lots'}
              >
                <button
                  type="button"
                  onClick={() =>
                    segment === 'EQUITY'
                      ? setEquityShares((q) => Math.max(1, q - 1))
                      : setLots((n) => Math.max(1, n - 1))
                  }
                  aria-label="Decrease quantity"
                  className="flex h-5 w-4 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  −
                </button>
                <span className="min-w-[18px] px-0.5 text-center font-semibold tabular-nums">
                  {segment === 'EQUITY' ? equityShares : `${lots}L`}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    segment === 'EQUITY'
                      ? setEquityShares((q) => q + 1)
                      : setLots((n) => Math.min(maxLots, n + 1))
                  }
                  aria-label="Increase quantity"
                  className="flex h-5 w-4 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  +
                </button>
              </div>

              <label
                className="flex h-6 shrink-0 cursor-pointer items-center gap-0.5 rounded-md border bg-background px-1 text-[10px] font-medium whitespace-nowrap"
                title="One-Click trading (skip confirmation)"
              >
                <Checkbox
                  checked={armed}
                  onCheckedChange={(v) => setArmed(v === true)}
                  className="h-3 w-3"
                />
                <span className={armed ? 'font-semibold text-red-500' : 'text-muted-foreground'}>
                  1-Click
                </span>
              </label>

              {modeToggleControl}

              {/* Horizontal-mode inline CE/PE strike dropdowns + SL & Target controls right beside Live/Analyze */}
              {!isPortraitLayout && (
                <>
                  {optionsMode &&
                    (
                      [
                        {
                          testId: 'mobile-inline-ce-strike',
                          ariaLabel: 'Inline CE strike',
                          prefix: 'CE',
                          value: ceStrike,
                          onChange: setCeStrike,
                          getLabel: (r: OptionChainRow) => r.ce.label,
                        },
                        {
                          testId: 'mobile-inline-pe-strike',
                          ariaLabel: 'Inline PE strike',
                          prefix: 'PE',
                          value: peStrike,
                          onChange: setPeStrike,
                          getLabel: (r: OptionChainRow) => r.pe.label,
                        },
                      ] as const
                    ).map((strikeCfg) => (
                      <Select
                        key={strikeCfg.testId}
                        value={strikeCfg.value}
                        onValueChange={strikeCfg.onChange}
                        disabled={chain.length === 0}
                      >
                        <SelectTrigger
                          data-testid={strikeCfg.testId}
                          aria-label={strikeCfg.ariaLabel}
                          className="h-6 w-fit max-w-[74px] min-w-[54px] shrink-0 gap-0.5 px-1 font-mono text-[9.5px] font-semibold [&>svg]:size-3"
                        >
                          <span className="truncate">
                            {strikeCfg.prefix} {strikeCfg.value || '—'}
                          </span>
                        </SelectTrigger>
                        <SelectContent className="z-[60] max-h-64">
                          {chain.map((r) => {
                            const lbl = strikeCfg.getLabel(r)
                            return (
                              <SelectItem
                                key={`${strikeCfg.testId}-${r.strike}`}
                                value={String(r.strike)}
                              >
                                {r.strike} {lbl ? `(${lbl})` : ''}
                              </SelectItem>
                            )
                          })}
                        </SelectContent>
                      </Select>
                    ))}

                  {(
                    [
                      {
                        testId: 'mobile-inline-sl',
                        label: 'SL',
                        title: 'Auto stop-loss on every entry',
                        enabled: predefSlOn,
                        setEnabled: setPredefSlOn,
                        value: predefSlValue,
                        setValue: setPredefSlValue,
                        unit: predefSlUnit,
                        setUnit: setPredefSlUnit,
                      },
                      {
                        testId: 'mobile-inline-target',
                        label: 'TP',
                        title: 'Auto target on every entry',
                        enabled: predefTgtOn,
                        setEnabled: setPredefTgtOn,
                        value: predefTgtValue,
                        setValue: setPredefTgtValue,
                        unit: predefTgtUnit,
                        setUnit: setPredefTgtUnit,
                      },
                    ] as const
                  ).map((riskCfg) => (
                    <div
                      key={riskCfg.testId}
                      data-testid={riskCfg.testId}
                      title={riskCfg.title}
                      className="flex h-6 shrink-0 items-center gap-0.5 rounded-md border bg-background px-1 text-[9.5px]"
                    >
                      <Checkbox
                        checked={riskCfg.enabled}
                        onCheckedChange={(v) => riskCfg.setEnabled(v === true)}
                        aria-label={`Enable inline ${riskCfg.label}`}
                        className="h-3 w-3"
                      />
                      <span className="font-medium text-muted-foreground">{riskCfg.label}</span>
                      <Input
                        type="number"
                        inputMode="decimal"
                        value={riskCfg.value}
                        onChange={(e) => {
                          const next = e.target.value
                          riskCfg.setValue(next)
                          if (next && !riskCfg.enabled) riskCfg.setEnabled(true)
                        }}
                        aria-label={`Inline ${riskCfg.label} value`}
                        placeholder="0"
                        className="h-5 w-7 border-0 bg-transparent px-0 text-center font-mono text-[9.5px] shadow-none focus-visible:ring-0"
                      />
                      <Select
                        value={riskCfg.unit}
                        onValueChange={(v) => riskCfg.setUnit(v as 'PTS' | 'PCT')}
                      >
                        <SelectTrigger
                          aria-label={`Inline ${riskCfg.label} unit`}
                          className="h-5 w-fit min-w-[28px] gap-0.5 border-0 bg-muted/60 px-1 text-[9.5px] [&>svg]:size-2.5"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[60]">
                          <SelectItem value="PTS">Pt</SelectItem>
                          <SelectItem value="PCT">%</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Select value={chartTf} onValueChange={setChartTf}>
                <SelectTrigger
                  className="h-6 w-fit min-w-[40px] gap-0.5 px-1 font-mono text-[10px] font-medium [&>svg]:size-3"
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
              {lastLatencyMs != null && (
                <span className="hidden font-mono text-[10px] text-muted-foreground lg:inline">
                  {lastLatencyMs}ms
                </span>
              )}
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={onExit}
                className="h-6 w-6 shrink-0 rounded-md border"
                title="Exit Horizontal View"
                aria-label="Exit Mobile Horizontal View"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Expandable selector & order-settings drawer */}
          {topExpanded && (
            <div className="flex max-h-[38dvh] flex-wrap items-end gap-x-1.5 gap-y-1 overflow-y-auto border-t pt-1">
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
                            Math.max(1, Math.min(maxLots, Math.floor(Number(e.target.value) || 1)))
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
                <span className="mb-0.5 text-[9px] leading-none text-muted-foreground">Target</span>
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
            </div>
          )}
        </div>

        {/* Single-line KPI summary strip — horizontal swipe if narrow, zero vertical line bloat */}
        <div
          data-testid="mobile-horizontal-summary"
          className="flex shrink-0 flex-nowrap items-center gap-1.5 overflow-x-auto font-mono text-[10px] leading-tight whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <span
            className={`rounded px-1.5 py-0.5 font-semibold tabular-nums ${
              mtm >= 0
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-red-500/15 text-red-600 dark:text-red-400'
            }`}
          >
            MTM {mtm.toFixed(2)}
          </span>
          {segment !== 'EQUITY' && (
            <span
              className="text-muted-foreground tabular-nums"
              title={
                lots > perOrderLots
                  ? `Auto-splits into ${Math.ceil(lots / perOrderLots)} orders (max ${perOrderLots}/ord)`
                  : `Max ${perOrderLots} lots/order`
              }
            >
              {lots * (activeLotsize || 0)} ({lots}×{activeLotsize || '?'})
            </span>
          )}
          {optionsMode
            ? (ceOrderValue !== null || peOrderValue !== null) && (
                <span className="text-muted-foreground tabular-nums">
                  <span className="font-semibold text-foreground">
                    CE {formatOrderValue(ceOrderValue ?? 0)}
                  </span>
                  {' · '}
                  <span className="font-semibold text-foreground">
                    PE {formatOrderValue(peOrderValue ?? 0)}
                  </span>
                </span>
              )
            : orderValue !== null && (
                <span className="text-muted-foreground tabular-nums">
                  Val{' '}
                  <span className="font-semibold text-foreground">
                    {formatOrderValue(orderValue)}
                  </span>
                </span>
              )}
          <span
            data-testid="mobile-horizontal-net"
            className="rounded border border-border/60 bg-muted/40 px-1.5 py-0.5 tabular-nums"
          >
            Net <span className="font-semibold">{netQty}</span>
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
            <div className="ml-auto flex shrink-0 items-center gap-1 font-sans">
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
                Cancel
              </Button>
            </div>
          )}
        </div>

        {/* Compact 7-column running-positions strip directly below summary strip (hidden when no open positions so chart gets full height) */}
        {(() => {
          const runningPositions = positionRows.filter((r) => r.netQty !== 0)
          if (runningPositions.length === 0) return null
          return (
            <div
              data-testid="mobile-horizontal-positions"
              className="max-h-[48px] w-full min-w-0 shrink-0 overflow-x-hidden overflow-y-auto rounded-lg border bg-card"
            >
              <table className="w-full text-left font-mono text-[9.5px] leading-tight">
                <thead className="sticky top-0 z-[1] border-b bg-muted/80 text-muted-foreground backdrop-blur-xs">
                  <tr>
                    <th className="px-1 py-0.5 whitespace-nowrap">Symbol</th>
                    <th className="px-1 py-0.5 whitespace-nowrap">Product</th>
                    <th className="px-1 py-0.5 whitespace-nowrap">Side</th>
                    <th className="px-1 py-0.5 text-right whitespace-nowrap">Net Qty</th>
                    <th className="px-1 py-0.5 text-right whitespace-nowrap">LTP</th>
                    <th className="px-1 py-0.5 text-right whitespace-nowrap">SL</th>
                    <th className="px-1 py-0.5 text-right whitespace-nowrap">TP</th>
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
                        <td className="max-w-[130px] truncate px-1 py-0.5 font-semibold whitespace-nowrap">
                          {r.symbol}
                        </td>
                        <td className="px-1 py-0.5 whitespace-nowrap">{r.product}</td>
                        <td
                          className={`px-1 py-0.5 whitespace-nowrap ${
                            r.side === 'BUY'
                              ? 'text-green-600'
                              : r.side === 'SELL'
                                ? 'text-red-600'
                                : 'text-muted-foreground'
                          }`}
                        >
                          {r.side}
                        </td>
                        <td className="px-1 py-0.5 text-right tabular-nums whitespace-nowrap">
                          {r.netQty}
                        </td>
                        <td className="px-1 py-0.5 text-right tabular-nums whitespace-nowrap">
                          {r.ltp ? r.ltp.toFixed(dec) : '—'}
                        </td>
                        <td className="px-1 py-0.5 text-right tabular-nums whitespace-nowrap">
                          {r.sl != null ? r.sl.toFixed(dec) : '-'}
                        </td>
                        <td className="px-1 py-0.5 text-right tabular-nums whitespace-nowrap">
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

        {/* Main Workspace: Portrait stacks Chart <-> Option Chain -> 3-Button Thumb Dock; Landscape places Chain <-> Chart | Action Column */}
        {isPortraitLayout ? (
          <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden">
            {graphPanel}
            {panelResizer}
            {optionChainPanel}
            <div className="pt-0.5">{actionDock}</div>
          </div>
        ) : (
          <div className="flex min-h-0 w-full min-w-0 flex-1 items-stretch gap-0.5 overflow-hidden">
            {panelFocus !== 'chart' && (
              <>
                <div
                  ref={landscapeChainWrapRef}
                  style={
                    panelFocus === 'balanced' && landscapeChainWidth != null
                      ? { width: landscapeChainWidth }
                      : undefined
                  }
                  className={
                    panelFocus === 'chain'
                      ? 'flex min-h-0 min-w-[160px] flex-1 flex-col'
                      : landscapeChainWidth != null
                        ? 'flex min-h-0 shrink-0 flex-col'
                        : 'flex min-h-0 w-[136px] shrink-0 flex-col sm:w-[152px]'
                  }
                >
                  {optionChainPanel}
                </div>
                {panelResizer}
              </>
            )}
            {graphPanel}
            <div className="flex min-h-0 shrink-0 pl-1">{actionDock}</div>
          </div>
        )}
      </div>
    </div>
  )
}
