import { InventoryItem } from '@/types/inventory'
import { PurchaseRequest } from '@/types/orders'
import { getInventoryItems, getUserRole, getPurchaseRequests } from './google-sheets'

interface CacheEntry<T> {
  data: T
  expiresAt: number
  promise?: Promise<T>
}

const cache = new Map<string, CacheEntry<unknown>>()

const TTL = {
  inventory: 60_000,   // 60 seconds
  userRole: 300_000,   // 5 minutes
  orders: 120_000,     // 2 minutes
}

async function cachedFetch<T>(key: string, ttl: number, fetcher: () => Promise<T>): Promise<T> {
  const now = Date.now()
  const entry = cache.get(key) as CacheEntry<T> | undefined

  // Return cached data if still fresh
  if (entry && entry.expiresAt > now) {
    return entry.data
  }

  // If a fetch is already in-flight, wait for it (stampede prevention)
  if (entry?.promise) {
    return entry.promise
  }

  const promise = fetcher()
  cache.set(key, { data: (entry?.data ?? null) as T, expiresAt: 0, promise })

  try {
    const data = await promise
    cache.set(key, { data, expiresAt: now + ttl })
    return data
  } catch (err) {
    cache.delete(key)
    throw err
  }
}

export function invalidateCache(key: string) {
  cache.delete(key)
}

export function invalidateInventoryCache() {
  invalidateCache('inventory')
}

// ─── Public cached accessors ──────────────────────────────────────────────────

export async function getCachedInventory(): Promise<InventoryItem[]> {
  return cachedFetch('inventory', TTL.inventory, getInventoryItems)
}

export async function getCachedUserRole(email: string): Promise<'admin' | 'engineer'> {
  return cachedFetch(`role:${email}`, TTL.userRole, () => getUserRole(email))
}

export async function getCachedPurchaseRequests(): Promise<PurchaseRequest[]> {
  return cachedFetch('orders', TTL.orders, getPurchaseRequests)
}

export function invalidateOrdersCache() {
  invalidateCache('orders')
}
