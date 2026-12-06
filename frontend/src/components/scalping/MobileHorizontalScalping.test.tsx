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
          setCeStrike={vi.fn()}
          peStrike="25000"
          setPeStrike={vi.fn()}
          chain={[
            {
              strike: 25000,
              ce: { symbol: CE_LEG.symbol, label: 'ATM', lotsize: 65 },
              pe: { symbol: PE_LEG.symbol, label: 'ATM', lotsize: 65 },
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

  return { onSubmitOrder, onCloseAll, onExit, onToggleAppMode, setChartTf }
}

describe('MobileHorizontalScalping', () => {
  it('embeds CE/PE strike and LTP directly inside single Buy/Sell buttons and places Close All Positions above Buy Put', () => {
    renderHorizontal()

    expect(screen.getByTestId('mobile-horizontal-scalping')).toBeInTheDocument()
    expect(screen.getByText(/1 × 65 = 65 qty/)).toBeInTheDocument()
    expect(screen.getByText(/CE ₹14.49K/)).toBeInTheDocument()
    expect(screen.getByText(/PE ₹11.36K/)).toBeInTheDocument()
    expect(screen.getByText('-17673.50')).toBeInTheDocument()

    // Single Buy Call / Sell Call buttons with embedded strike & price
    const buyCallBtns = screen.getAllByRole('button', { name: /Buy Call/i })
    expect(buyCallBtns).toHaveLength(1)
    expect(buyCallBtns[0]).toHaveTextContent('(CE 25000 @ 222.92)')

    const sellCallBtns = screen.getAllByRole('button', { name: /Sell Call/i })
    expect(sellCallBtns).toHaveLength(1)
    expect(sellCallBtns[0]).toHaveTextContent('Sell Call (CE 25000)')

    // Single Buy Put / Sell Put buttons with embedded strike & price
    const buyPutBtns = screen.getAllByRole('button', { name: /Buy Put/i })
    expect(buyPutBtns).toHaveLength(1)
    expect(buyPutBtns[0]).toHaveTextContent('(PE 25000 @ 174.77)')

    const sellPutBtns = screen.getAllByRole('button', { name: /Sell Put/i })
    expect(sellPutBtns).toHaveLength(1)
    expect(sellPutBtns[0]).toHaveTextContent('Sell Put (PE 25000)')

    // Close All Positions appears once, in the same right column directly above Buy Put
    const closeAllBtns = screen.getAllByRole('button', { name: /Close All Positions/i })
    expect(closeAllBtns).toHaveLength(1)
    expect(closeAllBtns[0].parentElement).toBe(buyPutBtns[0].parentElement)
    expect(
        closeAllBtns[0].compareDocumentPosition(buyPutBtns[0]) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()

    // Live/Analyze toggle sits in the left column directly above Buy Call
    const modeToggle = screen.getByTestId('live-analyze-toggle')
    expect(modeToggle.parentElement?.parentElement).toBe(buyCallBtns[0].parentElement)
    expect(
        modeToggle.compareDocumentPosition(buyCallBtns[0]) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()

    // Buy and Sell buttons share equal sizing classes in landscape
    for (const btn of [buyCallBtns[0], sellCallBtns[0], buyPutBtns[0], sellPutBtns[0]]) {
      expect(btn.className).toContain('flex-1')
    }

    // Lots, ProductType, OrderType, SL, Target live inside the upper collapsible section alongside strikes
    const upperSection = screen.getByText('Call Strike').closest('div.rounded-xl')
    expect(upperSection).not.toBeNull()
    expect(upperSection).toHaveTextContent('Put Strike')
    expect(upperSection).toHaveTextContent('Lots')
    expect(upperSection).toHaveTextContent('ProductType')
    expect(upperSection).toHaveTextContent('OrderType')
    expect(upperSection).toHaveTextContent('SL')
    expect(upperSection).toHaveTextContent('Target')

    // Collapsing the upper section collapses both strikes and order parameters together
    fireEvent.click(screen.getByRole('button', { name: 'Collapse selectors' }))
    expect(screen.queryByText('Call Strike')).not.toBeInTheDocument()
    expect(screen.queryByText('ProductType')).not.toBeInTheDocument()

    // Full 18-column positions strip renders directly below the summary strip and above the graph
    const posStrip = screen.getByTestId('mobile-horizontal-positions')
    const graphPanel = screen.getByTestId('mobile-horizontal-graph-panel')
    expect(
        posStrip.compareDocumentPosition(graphPanel) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    for (const col of [
      'Symbol',
      'Product',
      'Side',
      'Net Qty',
      'LTP',
      'SL',
      'TP',
      'TSL',
      'Risk',
      'R. P&L',
      'UR. P&L',
      'P&L',
      'Action',
      'Avg Price',
      'Buy Qty',
      'Buy Price',
      'Sell Price',
      'Sell Qty',
    ]) {
      expect(posStrip).toHaveTextContent(col)
    }

    // Side button columns stay narrow horizontally and cockpit avoids landscape scrollbars
    expect(screen.getByTestId('mobile-horizontal-scalping').className).toContain('overflow-hidden')
    expect(screen.getByTestId('mobile-horizontal-scalping').className).toContain('h-dvh')
    expect(buyCallBtns[0].parentElement?.className).toContain('w-[104px]')
    expect(buyPutBtns[0].parentElement?.className).toContain('w-[104px]')
    expect(graphPanel.className).toContain('min-h-0')
  })

  it('renders open position row fields and wires Risk Set + Action Close buttons', () => {
    const onOpenRowSL = vi.fn()
    const onCloseRow = vi.fn()
    const row = {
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

    renderHorizontal({
      positionRows: [row],
      onOpenRowSL,
      onCloseRow,
    })

    const posStrip = screen.getByTestId('mobile-horizontal-positions')
    expect(posStrip).toHaveTextContent(CE_LEG.symbol)
    expect(posStrip).toHaveTextContent('170.25')
    expect(posStrip).toHaveTextContent('150.00')
    expect(posStrip).toHaveTextContent('200.00')
    expect(posStrip).toHaveTextContent('±5')
    expect(posStrip).toHaveTextContent('120.50')
    expect(posStrip).toHaveTextContent('650.00')
    expect(posStrip).toHaveTextContent('770.50')

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(onOpenRowSL).toHaveBeenCalledWith(row)

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onCloseRow).toHaveBeenCalledWith(row)
  })

  it('triggers Buy/Sell Call & Put, Close All Positions, Live/Analyze toggle, and switches graph leg', () => {
    const { onSubmitOrder, onCloseAll, onExit, onToggleAppMode } = renderHorizontal({
      appMode: 'analyzer',
    })

    const modeToggle = screen.getByTestId('live-analyze-toggle')
    expect(modeToggle).toHaveAttribute('data-state', 'checked')
    fireEvent.click(modeToggle)
    expect(onToggleAppMode).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /Buy Call/i }))
    expect(onSubmitOrder).toHaveBeenCalledWith(CE_LEG, 'BUY')

    fireEvent.click(screen.getByRole('button', { name: /Sell Call/i }))
    expect(onSubmitOrder).toHaveBeenCalledWith(CE_LEG, 'SELL')

    fireEvent.click(screen.getByRole('button', { name: /Buy Put/i }))
    expect(onSubmitOrder).toHaveBeenCalledWith(PE_LEG, 'BUY')

    fireEvent.click(screen.getByRole('button', { name: /Sell Put/i }))
    expect(onSubmitOrder).toHaveBeenCalledWith(PE_LEG, 'SELL')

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

    act(() => {
      portrait = false
      window.dispatchEvent(new Event('orientationchange'))
      for (const cb of listeners) cb()
    })

    expect(screen.getByTestId('mobile-horizontal-scalping')).toHaveAttribute(
        'data-orientation',
        'landscape'
    )
  })
})
