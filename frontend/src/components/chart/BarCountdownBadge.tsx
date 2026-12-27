import { Clock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatBarCountdown, formatIntervalLabel } from '@/lib/chart/barTimer'
import { cn } from '@/lib/utils'

interface BarCountdownBadgeProps {
  interval: string
  className?: string
  showInterval?: boolean
}

/** Live 1-second candle close countdown timer overlay for chart canvases. */
export function BarCountdownBadge({
  interval,
  className,
  showInterval = false,
}: BarCountdownBadgeProps) {
  const [countdown, setCountdown] = useState(() => formatBarCountdown(interval))

  useEffect(() => {
    setCountdown(formatBarCountdown(interval))
    const timer = window.setInterval(() => {
      setCountdown(formatBarCountdown(interval))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [interval])

  return (
    <div
      data-testid="chart-bar-timer"
      title={`Time remaining until current ${formatIntervalLabel(interval)} candle closes`}
      className={cn(
        'pointer-events-none inline-flex items-center gap-1 rounded border border-border/60 bg-background/85 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-foreground shadow-xs backdrop-blur-xs',
        className
      )}
    >
      <Clock className="h-2.5 w-2.5 text-muted-foreground" />
      {showInterval && (
        <span className="text-muted-foreground">{formatIntervalLabel(interval)}</span>
      )}
      <span>{countdown}</span>
    </div>
  )
}
