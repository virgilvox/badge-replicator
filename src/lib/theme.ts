/** Read a design token so canvas drawing matches the stylesheet. */
const cache = new Map<string, string>()

export function token(name: string, fallback: string): string {
  const cached = cache.get(name)
  if (cached) return cached
  if (typeof window === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const resolved = value || fallback
  cache.set(name, resolved)
  return resolved
}

export function clearTokenCache(): void {
  cache.clear()
}
