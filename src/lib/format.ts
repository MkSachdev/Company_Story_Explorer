const numberFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

function number(value: number): string {
  return numberFormatter.format(value)
}

function rupees(value: number, formatted: string): string {
  return value < 0 ? `-₹${formatted.replace(/^-/, '')}` : `₹${formatted}`
}

export type InrDisplay = 'auto' | 'lakh' | 'crore' | 'rupee'

export function formatInr(value: number, display: InrDisplay = 'auto'): string {
  const absolute = Math.abs(value)
  if (display === 'lakh' || (display === 'auto' && absolute >= 100_000 && absolute < 10_000_000)) {
    return rupees(value, `${number(value / 100_000)} lakh`)
  }
  if (display === 'crore' || (display === 'auto' && absolute >= 10_000_000)) {
    return rupees(value, `${number(value / 10_000_000)} crore`)
  }
  return rupees(value, number(value))
}

export function formatMargin(profitInr: number, revenueInr: number): string {
  if (revenueInr === 0) return '—'
  return `${((profitInr / revenueInr) * 100).toFixed(1)}%`
}

export function formatPercentChange(current: number, previous: number): string {
  if (previous === 0) return '—'
  const change = ((current - previous) / Math.abs(previous)) * 100
  return `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return `${day} ${months[month - 1]} ${year}`
}
