export function formatCoins(n: number): string {
  return Math.round(n).toLocaleString('en-US')
}

export function formatPnL(n: number): string {
  const rounded = Math.round(n)
  const sign = rounded >= 0 ? '+' : ''
  return `${sign}${rounded.toLocaleString('en-US')}`
}

export function formatPercent(n: number): string {
  return `${Math.round(n * 100)}%`
}

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}
