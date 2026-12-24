/** "4,50", "4.50" or "1.234,50" to cents. Null when empty, undefined when it is not a price. */
export function parsePrice(input: string): number | null | undefined {
  const s = input.replace(/[\s€]/g, '')
  if (!s) return null
  const decimal = /^(\d{1,3}(?:[.,]?\d{3})*|\d+)(?:[.,](\d{1,2}))?$/.exec(s)
  if (!decimal) return undefined
  return Number(decimal[1].replace(/[.,]/g, '')) * 100 + Number((decimal[2] ?? '').padEnd(2, '0'))
}

export const formatPrice = (cents: number | null, separator = ',') =>
  cents === null ? '' : `${Math.floor(cents / 100)}${separator}${String(cents % 100).padStart(2, '0')}`

/** Whole number from 0. Null when empty, undefined when it is not one. */
export function parseCount(input: string): number | null | undefined {
  const s = input.trim()
  if (!s) return null
  return /^\d{1,9}$/.test(s) ? Number(s) : undefined
}

/** 0 to 100 with one or two decimals. */
export function parsePercent(input: string): number | null | undefined {
  const s = input.trim().replace(',', '.')
  if (!s) return null
  return /^\d{1,3}(\.\d{1,2})?$/.test(s) && Number(s) <= 100 ? Number(s) : undefined
}

/** Centimetres typed with one decimal, kept as millimetres. */
export function parseCm(input: string): number | null | undefined {
  const s = input.trim().replace(',', '.')
  if (!s) return null
  return /^\d{1,5}(\.\d)?$/.test(s) ? Math.round(Number(s) * 10) : undefined
}
export const formatCm = (mm: number | null, separator = ',') => (mm === null ? '' : String(mm / 10).replace('.', separator))
