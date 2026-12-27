import { act, fireEvent, screen } from '@testing-library/react'
import type React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render as renderWithProviders } from '@/test/test-utils'
import type { SelectedLeg } from '@/types/scalping'
import { MobileHorizontalScalping } from './MobileHorizontalScalping'

vi.mock('@/components/scalping/ScalpChart', () => ({
  ScalpChart: ({
    symbol,
    interval,
    title,
  }: {
    symbol: string
    interval: string
    title?: string
  }) => (
    <div data-testid="mock-scalp-chart" data-symbol={symbol} data-interval={interval}>
      {title}: {symbol}
    </div>
  ),
}))

const CE_LEG: SelectedLeg = {
  symbol: 'NIFTY26DEC2425000CE',
  exchange: 'NFO',
  optionType: 'CE',
  strike: 25000,
  lotsize: 65,
  tickSize: 0.05,
}

const PE_LEG: SelectedLeg = {
  symbol: 'NIFTY26DEC2425000PE',
  exchange: 'NFO',
  optionType: 'PE',
  strike: 25000,
  lotsize: 65,
  tickSize: 0.05,
}

const originalMatchMedia = window.matchMedia

afterEach(() => {
  window.matchMedia = originalMatchMedia
})

function renderHorizontal(
  overrides: Partial<React.ComponentProps<typeof MobileHorizontalScalping>> = {}
) {
  const onSubmitOrder = vi.fn()
  const onCloseAll = vi.fn()
  const onExit = vi.fn()
  const onToggleAppMode = vi.fn()
  const setChartTf = vi.fn()
  const setCeStrike = vi.fn()
  const setPeStrike = vi.fn()

  renderWithProviders(
    <MobileHorizontalScalping
      armed={true}
      setArmed={vi.fn()}
      onExit={onExit}
      wsBadge={{ label: 'Live', variant: 'default' }}
      isAuthenticated={true}
      isFallbackMode={false}
      lastLatencyMs={18}
      appMode="live"
      isTogglingMode={false}
      onToggleAppMode={onToggleAppMode}
      exchanges={['NSE', 'BSE', 'NFO', 'BFO', 'MCX', 'CDS']}
      exchange="NFO"
      setExchange={vi.fn()}
      segment="OPTIONS"
      setSegment={vi.fn()}
      isEquityExch={false}
      optionsMode={true}
      isSingle={false}
      underlying="NIFTY"
      allUnderlyings={['NIFTY', 'BANKNIFTY']}
      onSelectUnderlying={vi.fn()}
      expiry="17NOV26"
      setExpiry={vi.fn()}
      expiries={['17NOV26', '24NOV26']}
      ceStrike="25000"
      setCeStrike={setCeStrike}
      peStrike="25000"
      setPeStrike={setPeStrike}
      chain={[
        {
          strike: 25000,
          ce: { symbol: CE_LEG.symbol, label: 'ATM', lotsize: 65, ltp: 222.92 },
          pe: { symbol: PE_LEG.symbol, label: 'ATM', lotsize: 65, ltp: 174.77 },
        },
        {
          strike: 25100,
          ce: { symbol: 'NIFTY26DEC2425100CE', label: 'OTM1', lotsize: 65, ltp: 165.5 },
          pe: { symbol: 'NIFTY26DEC2425100PE', label: 'ITM1', lotsize: 65, ltp: 230.25 },
        },
      ]}
      foExchange="NFO"
      instrument={null}
      setInstrument={vi.fn()}
      searchQuery=""
      setSearchQuery={vi.fn()}
      equityResults={[]}
      futContracts={[]}
      lots={1}
      setLots={vi.fn()}
      setLotsDirect={vi.fn()}
      maxLots={1538}
      equityShares={1}
      setEquityShares={vi.fn()}
      setEquitySharesDirect={vi.fn()}
      product="NRML"
      setProduct={vi.fn()}
      orderType="MARKET"
      setOrderType={vi.fn()}
      limitPrice=""
      setLimitPrice={vi.fn()}
      predefSlOn={false}
      setPredefSlOn={vi.fn()}
      predefSlValue=""
      setPredefSlValue={vi.fn()}
      predefSlUnit="PTS"
      setPredefSlUnit={vi.fn()}
      predefTgtOn={false}
      setPredefTgtOn={vi.fn()}
      predefTgtValue=""
      setPredefTgtValue={vi.fn()}
      predefTgtUnit="PTS"
      setPredefTgtUnit={vi.fn()}
      activeLotsize={65}
      perOrderLots={27}
      ceOrderValue={14490}
      peOrderValue={11360}
      orderValue={null}
      formatOrderValue={(n) => `₹${(n / 1000).toFixed(2)}K`}
      netQty={0}
      mtm={-17673.5}
      ceLeg={CE_LEG}
      peLeg={PE_LEG}
      singleLeg={null}
      ceTick={{ ltp: 222.92 }}
      peTick={{ ltp: 174.77 }}
      underlyingTick={{ ltp: 25012.3 }}
      underlyingSym="NIFTY"
      underlyingExch="NSE_INDEX"
      chartTf="1m"
      setChartTf={setChartTf}
      chartTimeframes={['1m', '5m', '15m']}
      onSubmitOrder={onSubmitOrder}
      onCloseAll={onCloseAll}
      onCancelAll={vi.fn()}
      onCloseRow={vi.fn()}
      onOpenRowSL={vi.fn()}
      positionRows={[]}
      pendingLimits={[]}
      onCancelLimit={vi.fn()}
      {...overrides}
    />
  )

  return {
    onSubmitOrder,
    onCloseAll,
    onExit,
    onToggleAppMode,
    setChartTf,
    setCeStrike,
    setPeStrike,
  }
}

describe('MobileHorizontalScalping', () => {
  it('keeps the top bar and KPI strip ultra-compact, gives option chain full column height, and aligns equal-sized action buttons', () => {
    const setLots = vi.fn()
    renderHorizontal({ setLots })

    expect(screen.getByTestId('mobile-horizontal-scalping')).toBeInTheDocument()
    expect(screen.getByText(/65 \(1×65\)/)).toBeInTheDocument()
    expect(screen.getByText(/CE ₹14.49K/)).toBeInTheDocument()
    expect(screen.getByText(/PE ₹11.36K/)).toBeInTheDocument()
    expect(screen.getByText(/MTM -17673\.50/)).toBeInTheDocument()

    // Quick lot stepper works right from the collapsed top bar
    const topbar = screen.getByTestId('mobile-horizontal-topbar')
    expect(topbar).toHaveTextContent('1L')
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }))
    expect(setLots).toHaveBeenCalledTimes(1)

    // Buy Call (top) and Buy Put (bottom) sit on the right below Close All Positions; Sell buttons are removed
    const buyCallBtns = screen.getAllByRole('button', { name: /Buy Call/i })
    expect(buyCallBtns).toHaveLength(1)
    expect(buyCallBtns[0]).toHaveTextContent('CE 25000')
    expect(buyCallBtns[0]).toHaveTextContent('@ 222.92')

    const buyPutBtns = screen.getAllByRole('button', { name: /Buy Put/i })
    expect(buyPutBtns).toHaveLength(1)
    expect(buyPutBtns[0]).toHaveTextContent('PE 25000')
    expect(buyPutBtns[0]).toHaveTextContent('@ 174.77')

    expect(screen.queryByRole('button', { name: /Sell Call/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sell Put/i })).not.toBeInTheDocument()

    const closeAllBtns = screen.getAllByRole('button', { name: /Close All Positions/i })
    expect(closeAllBtns).toHaveLength(1)
    expect(closeAllBtns[0].parentElement).toBe(buyCallBtns[0].parentElement)
    expect(buyCallBtns[0].parentElement).toBe(buyPutBtns[0].parentElement)
    expect(
      closeAllBtns[0].compareDocumentPosition(buyCallBtns[0]) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(
      buyCallBtns[0].compareDocumentPosition(buyPutBtns[0]) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()

    // Live/Analyze toggle moved into the top bar so Option Chain keeps full column height
    const modeToggle = screen.getByTestId('live-analyze-toggle')
    const optionChain = screen.getByTestId('mobile-horizontal-option-chain')
    expect(topbar).toContainElement(modeToggle)
    expect(optionChain).not.toContainElement(modeToggle)
    expect(optionChain).toHaveTextContent('25000')
    expect(optionChain).toHaveTextContent('25100')

    // Close All Positions, Buy Call, and Buy Put buttons share equal sizing classes
    for (const btn of [closeAllBtns[0], buyCallBtns[0], buyPutBtns[0]]) {
      expect(btn.className).toContain('flex-1')
      expect(btn.className).toContain('w-full')
    }

    // Horizontal mode shows inline CE/PE strike dropdowns and SL/Target controls without clipping
    const inlineCe = screen.getByTestId('mobile-inline-ce-strike')
    const inlinePe = screen.getByTestId('mobile-inline-pe-strike')
    const inlineSl = screen.getByTestId('mobile-inline-sl')
    const inlineTgt = screen.getByTestId('mobile-inline-target')
    expect(topbar).toContainElement(inlineCe)
    expect(topbar).toContainElement(inlinePe)
    expect(topbar).toContainElement(inlineSl)
    expect(topbar).toContainElement(inlineTgt)
    expect(topbar.firstElementChild?.firstElementChild?.className).not.toContain('overflow-x-auto')
    expect(inlineCe).toHaveTextContent('CE 25000')
    expect(inlinePe).toHaveTextContent('PE 25000')
    expect(inlineCe.className).toContain('w-fit')
    expect(inlinePe.className).toContain('w-fit')
    expect(
      modeToggle.compareDocumentPosition(inlineCe) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(
      inlineCe.compareDocumentPosition(inlinePe) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(
      inlinePe.compareDocumentPosition(inlineSl) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(
      inlineSl.compareDocumentPosition(inlineTgt) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()

    // Upper selector drawer starts collapsed by default to maximize vertical space for the chart
    expect(screen.queryByText('Call Strike')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Expand selectors' }))

    // Lots, ProductType, OrderType, SL, Target live inside the expandable top drawer
    expect(topbar).toHaveTextContent('Call Strike')
    expect(topbar).toHaveTextContent('Put Strike')
    expect(topbar).toHaveTextContent('Lots')
    expect(topbar).toHaveTextContent('ProductType')
    expect(topbar).toHaveTextContent('OrderType')
    expect(topbar).toHaveTextContent('SL')
    expect(topbar).toHaveTextContent('Target')

    // Collapsing the upper section hides both strikes and order parameters together
    fireEvent.click(screen.getByRole('button', { name: 'Collapse selectors' }))
    expect(screen.queryByText('Call Strike')).not.toBeInTheDocument()
    expect(screen.queryByText('ProductType')).not.toBeInTheDocument()

    // With no running positions, the positions strip stays hidden so charts retain maximum vertical space
    expect(screen.queryByTestId('mobile-horizontal-positions')).not.toBeInTheDocument()
    const graphPanel = screen.getByTestId('mobile-horizontal-graph-panel')

    // Chart timeframe dropdown stays in the top bar; landscape allows clean flex-wrap so CE/PE/SL/TP never clip
    const summaryStrip = screen.getByTestId('mobile-horizontal-summary')
    const tfSelect = screen.getByTestId('mobile-chart-timeframe-select')
    expect(topbar).toContainElement(tfSelect)
    expect(topbar.firstElementChild?.className).toContain('flex-wrap')
    expect(graphPanel).not.toContainElement(tfSelect)
    expect(summaryStrip.className).toContain('flex-nowrap')
    expect(tfSelect.className).toContain('w-fit')
    expect(tfSelect).toHaveTextContent('1m')
    expect(topbar).not.toHaveTextContent('REST')

    // Compact side columns maximize chart area with zero outer scrollbars
    expect(screen.getByTestId('mobile-horizontal-scalping').className).toContain('overflow-hidden')
    expect(screen.getByTestId('mobile-horizontal-scalping').className).toContain('h-dvh')
    expect(optionChain.parentElement?.className).toContain('w-[136px]')
    expect(closeAllBtns[0].parentElement?.className).toContain('w-[104px]')
    expect(buyPutBtns[0].parentElement?.className).toContain('w-[104px]')
    expect(graphPanel.className).toContain('min-h-0')
  })

  it('shows only running positions (netQty !== 0) with the 7 columns above the graph', () => {
    const runningRow = {
      symbol: CE_LEG.symbol,
      exchange: 'NFO',
      product: 'NRML' as const,
      side: 'BUY' as const,
      netQty: 65,
      ltp: 170.25,
      sl: 150.0,
      target: 200.0,
      trailingStep: 5,
      realizedPnl: 120.5,
      unrealizedPnl: 650.0,
      totalPnl: 770.5,
      avgPrice: 160.25,
      buyQty: 65,
      buyAvg: 160.25,
      sellQty: 0,
      sellAvg: 0,
    }
    const closedRow = {
      ...runningRow,
      symbol: PE_LEG.symbol,
      netQty: 0,
      ltp: 112.0,
      sl: null,
      target: null,
    }

    renderHorizontal({
      positionRows: [runningRow, closedRow],
    })

    const posStrip = screen.getByTestId('mobile-horizontal-positions')
    const graphPanel = screen.getByTestId('mobile-horizontal-graph-panel')
    expect(
      posStrip.compareDocumentPosition(graphPanel) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    for (const col of ['Symbol', 'Product', 'Side', 'Net Qty', 'LTP', 'SL', 'TP']) {
      expect(posStrip).toHaveTextContent(col)
    }
    for (const hiddenCol of ['TSL', 'R. P&L', 'UR. P&L', 'Avg Price', 'Buy Qty', 'Sell Qty']) {
      expect(posStrip).not.toHaveTextContent(hiddenCol)
    }
    expect(posStrip).toHaveTextContent(CE_LEG.symbol)
    expect(posStrip).not.toHaveTextContent(PE_LEG.symbol)
    expect(posStrip).toHaveTextContent('NRML')
    expect(posStrip).toHaveTextContent('BUY')
    expect(posStrip).toHaveTextContent('65')
    expect(posStrip).toHaveTextContent('170.25')
    expect(posStrip).toHaveTextContent('150.00')
    expect(posStrip).toHaveTextContent('200.00')
    expect(posStrip).not.toHaveTextContent('±5')
    expect(posStrip).not.toHaveTextContent('770.50')
  })

  it('displays live strike LTPs from getStrikeLtp for all option chain rows', () => {
    renderHorizontal({
      chain: [
        {
          strike: 25000,
          ce: { symbol: CE_LEG.symbol, label: 'ATM', lotsize: 65 },
          pe: { symbol: PE_LEG.symbol, label: 'ATM', lotsize: 65 },
        },
        {
          strike: 25100,
          ce: { symbol: 'NIFTY26DEC2425100CE', label: 'OTM1', lotsize: 65 },
          pe: { symbol: 'NIFTY26DEC2425100PE', label: 'ITM1', lotsize: 65 },
        },
      ],
      getStrikeLtp: (sym) => {
        if (sym === 'NIFTY26DEC2425100CE') return 165.5
        if (sym === 'NIFTY26DEC2425100PE') return 230.25
        return undefined
      },
    })

    const optionChain = screen.getByTestId('mobile-horizontal-option-chain')
    expect(optionChain).toHaveTextContent('222.92')
    expect(optionChain).toHaveTextContent('174.77')
    expect(optionChain).toHaveTextContent('165.50')
    expect(optionChain).toHaveTextContent('230.25')
  })

  it('triggers Buy Call & Put, Close All Positions, option chain strike selection, Live/Analyze toggle, and switches graph leg', () => {
    const { onSubmitOrder, onCloseAll, onExit, onToggleAppMode, setCeStrike, setPeStrike } =
      renderHorizontal({
        appMode: 'analyzer',
      })

    const modeToggle = screen.getByTestId('live-analyze-toggle')
    expect(modeToggle).toHaveAttribute('data-state', 'checked')
    fireEvent.click(modeToggle)
    expect(onToggleAppMode).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByTitle('Select CE 25100'))
    expect(setCeStrike).toHaveBeenCalledWith('25100')

    fireEvent.click(screen.getByTitle('Select PE 25100'))
    expect(setPeStrike).toHaveBeenCalledWith('25100')

    fireEvent.click(screen.getByRole('button', { name: /Buy Call/i }))
    expect(onSubmitOrder).toHaveBeenCalledWith(CE_LEG, 'BUY')

    fireEvent.click(screen.getByRole('button', { name: /Buy Put/i }))
    expect(onSubmitOrder).toHaveBeenCalledWith(PE_LEG, 'BUY')

    fireEvent.click(screen.getByRole('button', { name: /Close All Positions/i }))
    expect(onCloseAll).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'CE 25000' }))
    expect(screen.getByTestId('mock-scalp-chart')).toHaveAttribute(
      'data-symbol',
      'NIFTY26DEC2425000CE'
    )

    fireEvent.click(screen.getByRole('button', { name: 'PE 25000' }))
    expect(screen.getByTestId('mock-scalp-chart')).toHaveAttribute(
      'data-symbol',
      'NIFTY26DEC2425000PE'
    )

    fireEvent.click(screen.getByRole('button', { name: 'Exit Mobile Horizontal View' }))
    expect(onExit).toHaveBeenCalledTimes(1)
  })

  it('adapts orientation layout dynamically between portrait and landscape mobile viewports', () => {
    let portrait = true
    const listeners = new Set<() => void>()

    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('orientation: portrait')
        ? portrait
        : query.includes('max-width: 960px') && !query.includes('max-height: 540px')
          ? true
          : !portrait,
      media: query,
      onchange: null,
      addEventListener: (_: string, cb: () => void) => listeners.add(cb),
      removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    renderHorizontal()
    expect(screen.getByTestId('mobile-horizontal-scalping')).toHaveAttribute(
      'data-orientation',
      'portrait'
    )
    expect(screen.queryByTestId('mobile-inline-ce-strike')).not.toBeInTheDocument()
    expect(screen.queryByTestId('mobile-inline-sl')).not.toBeInTheDocument()
    // Portrait places actions in a 3-column horizontal bottom dock and allows minimizing/showing the option chain
    expect(screen.getByTestId('mobile-action-dock').className).toContain('grid-cols-3')
    fireEvent.click(screen.getByRole('button', { name: 'Minimize option chain' }))
    expect(screen.getByTestId('mobile-horizontal-option-chain')).not.toHaveTextContent('25000')
    fireEvent.click(screen.getByRole('button', { name: 'Show option chain' }))
    expect(screen.getByTestId('mobile-horizontal-option-chain')).toHaveTextContent('25000')

    act(() => {
      portrait = false
      window.dispatchEvent(new Event('orientationchange'))
      for (const cb of listeners) cb()
    })

    expect(screen.getByTestId('mobile-horizontal-scalping')).toHaveAttribute(
      'data-orientation',
      'landscape'
    )
    expect(screen.getByTestId('mobile-inline-ce-strike')).toBeInTheDocument()
    expect(screen.getByTestId('mobile-inline-pe-strike')).toBeInTheDocument()
    expect(screen.getByTestId('mobile-inline-sl')).toBeInTheDocument()
    expect(screen.getByTestId('mobile-inline-target')).toBeInTheDocument()
    expect(screen.getByTestId('mobile-action-dock').className).toContain('flex-col')
  })

  it('supports expanding and dragging to resize chart and option chain in landscape and portrait', () => {
    renderHorizontal()

    // Expand chart hides option chain column cleanly and restores on second click
    fireEvent.click(screen.getByTestId('expand-chart-btn'))
    expect(screen.queryByTestId('mobile-horizontal-option-chain')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Restore chart size' }))
    expect(screen.getByTestId('mobile-horizontal-option-chain')).toBeInTheDocument()

    // Expand option chain widens its column and restores cleanly
    fireEvent.click(screen.getByTestId('expand-option-chain-btn'))
    expect(screen.getByTestId('mobile-horizontal-option-chain').parentElement?.className).toContain(
      'flex-1'
    )
    fireEvent.click(screen.getByRole('button', { name: 'Restore option chain size' }))

    // Pointer drag on landscape resizer updates width dynamically
    const resizer = screen.getByTestId('mobile-panel-resizer')
    fireEvent.pointerDown(resizer, { clientX: 140, clientY: 200 })
    fireEvent.pointerMove(window, { clientX: 200, clientY: 200 })
    fireEvent.pointerUp(window)
    expect(screen.getByTestId('mobile-horizontal-option-chain').parentElement).toHaveStyle({
      width: '200px',
    })

    // Double-click resets custom width back to responsive default
    fireEvent.doubleClick(resizer)
    expect(screen.getByTestId('mobile-horizontal-option-chain').parentElement?.className).toContain(
      'w-[136px]'
    )
  })

  it('shows available capital and estimated brokerage fee in the summary strip', () => {
    renderHorizontal({
      availableCapital: 1000000,
      usedMargin: 25000,
      sessionFee: 48.25,
      sessionBrokerage: 40,
      sessionStatutory: 8.25,
      sessionOrderCount: 2,
      nextOrderFee: 24.5,
      formatOrderValue: (n) => `₹${(n / 100000).toFixed(2)}L`,
      formatFeeValue: (n) => `₹${n.toFixed(2)}`,
    })

    const summary = screen.getByTestId('mobile-horizontal-summary')
    const pePriceEl = screen.getByText(/PE ₹0\.11L/)
    const netEl = screen.getByTestId('mobile-horizontal-net')
    const capitalEl = screen.getByTestId('mobile-horizontal-capital')
    const feeEl = screen.getByTestId('mobile-horizontal-fee')
    expect(summary).toContainElement(capitalEl)
    expect(summary).toContainElement(feeEl)
    expect(capitalEl).toHaveTextContent('Cap ₹10.00L')
    expect(feeEl).toHaveTextContent('Fee ₹48.25')
    expect(feeEl).not.toHaveTextContent('/ord')
    // Net, Cap, Fee follow to the right of PE price in reading order
    expect(pePriceEl.compareDocumentPosition(netEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(netEl.compareDocumentPosition(capitalEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(capitalEl.compareDocumentPosition(feeEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows per-order estimated fee hint when today session fee is zero', () => {
    renderHorizontal({
      availableCapital: 500000,
      sessionFee: 0,
      nextOrderFee: 24.35,
      formatOrderValue: (n) => `₹${(n / 100000).toFixed(2)}L`,
      formatFeeValue: (n) => `₹${n.toFixed(2)}`,
    })

    const feeEl = screen.getByTestId('mobile-horizontal-fee')
    expect(feeEl).toHaveTextContent('Fee ₹0.00')
    expect(feeEl).toHaveTextContent('(~₹24.35/ord)')
  })
})
