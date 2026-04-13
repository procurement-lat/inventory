'use client'

import { useState, useMemo, useRef, useEffect } from 'react'
import Fuse from 'fuse.js'
import { InventoryItem } from '@/types/inventory'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  MapPin, Search, ExternalLink, X, Package,
  Tag, Hash, FileText, ChevronLeft,
} from 'lucide-react'
import { AdjustQuantityDialog } from './adjust-quantity-dialog'
import { cn } from '@/lib/utils'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function stockStatus(item: InventoryItem) {
  if (item.stockTotal === 0) return 'out'
  if (item.minThreshold > 0 && item.stockTotal <= item.minThreshold) return 'low'
  return 'ok'
}

function displayName(item: InventoryItem) {
  return item.itemName?.trim() || item.category || item.itemId
}

function StockPill({ item }: { item: InventoryItem }) {
  const status = stockStatus(item)
  if (status === 'out') return <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-100 text-red-600">Out of stock</span>
  if (status === 'low') return <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">Low stock</span>
  return <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-700">{item.stockTotal} {item.unit}</span>
}

// ─── Search box ───────────────────────────────────────────────────────────────

function SearchBox({ items, onSelect, onSearch, value, onChange }: {
  items: InventoryItem[]
  onSelect: (item: InventoryItem) => void
  onSearch: (q: string) => void
  value: string
  onChange: (v: string) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const fuse = useMemo(() => new Fuse(items, {
    keys: [
      { name: 'itemName',    weight: 3 },
      { name: 'itemId',      weight: 2 },
      { name: 'description', weight: 2 },
      { name: 'category',    weight: 1 },
      { name: 'location',    weight: 1 },
    ],
    threshold: 0.35,       // 0=exact, 1=match anything — 0.35 is fuzzy but relevant
    includeScore: true,
    ignoreLocation: true,  // match anywhere in the string, not just start
    minMatchCharLength: 2,
  }), [items])

  const suggestions = useMemo(() => {
    if (!value.trim()) return []
    return fuse.search(value).slice(0, 8).map(r => r.item)
  }, [fuse, value])

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  function highlight(text: string, q: string) {
    if (!q || !text) return <>{text}</>
    const idx = text.toLowerCase().indexOf(q.toLowerCase())
    if (idx === -1) return <>{text}</>
    return <>{text.slice(0, idx)}<mark className="bg-yellow-100 text-yellow-800 rounded-sm px-0.5">{text.slice(idx, idx + q.length)}</mark>{text.slice(idx + q.length)}</>
  }

  return (
    <div ref={ref} className="relative w-full max-w-xl">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
      <input
        type="text"
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true) }}
        onFocus={() => value && setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { setOpen(false); onSearch(value) }
          if (e.key === 'Escape') setOpen(false)
        }}
        placeholder="Search name, SKU, category… press Enter to filter"
        className="w-full pl-9 pr-8 h-10 rounded-lg border border-input bg-white text-sm outline-none focus:ring-1 focus:ring-ring"
      />
      {value && (
        <button onClick={() => { onChange(''); onSearch(''); setOpen(false) }} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      )}

      {open && suggestions.length > 0 && (
        <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-white border rounded-lg shadow-lg overflow-hidden">
          {suggestions.map((item) => {
            const status = stockStatus(item)
            const name = displayName(item)
            return (
              <button
                key={item.itemId}
                onMouseDown={() => { onSelect(item); setOpen(false); onChange('') }}
                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 text-left border-b last:border-0"
              >
                <div className={cn('h-8 w-8 rounded-md flex items-center justify-center shrink-0 text-white text-xs font-bold',
                  status === 'out' ? 'bg-red-400' : status === 'low' ? 'bg-orange-400' : 'bg-primary'
                )}>
                  {name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{highlight(name, value)}</p>
                  <p className="text-xs text-muted-foreground font-mono">{highlight(item.itemId, value)} · {highlight(item.category, value)}</p>
                </div>
                <StockPill item={item} />
              </button>
            )
          })}
          <div className="px-4 py-2 text-xs text-muted-foreground bg-gray-50 border-t">
            Press <kbd className="bg-gray-100 border rounded px-1">Enter</kbd> to show all results
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Category cards ───────────────────────────────────────────────────────────

function CategoryGrid({ items, onSelect }: {
  items: InventoryItem[]
  onSelect: (category: string) => void
}) {
  const categories = useMemo(() => {
    const map = new Map<string, { total: number; available: number; low: number; out: number }>()
    for (const item of items) {
      const cat = item.category || 'Uncategorised'
      const existing = map.get(cat) ?? { total: 0, available: 0, low: 0, out: 0 }
      const status = stockStatus(item)
      map.set(cat, {
        total: existing.total + 1,
        available: existing.available + (status === 'ok' ? 1 : 0),
        low: existing.low + (status === 'low' ? 1 : 0),
        out: existing.out + (status === 'out' ? 1 : 0),
      })
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  }, [items])

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {categories.map(([cat, stats]) => (
        <button
          key={cat}
          onClick={() => onSelect(cat)}
          className="text-left rounded-xl border bg-white p-4 hover:shadow-md hover:border-primary/40 transition-all group"
        >
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-white transition-colors">
              <Package className="h-5 w-5 text-primary group-hover:text-white transition-colors" />
            </div>
            <span className="text-2xl font-bold text-muted-foreground/40">{stats.total}</span>
          </div>
          <p className="font-semibold text-sm leading-tight">{cat}</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {stats.available > 0 && (
              <span className="text-xs text-green-600">{stats.available} available</span>
            )}
            {stats.low > 0 && (
              <span className="text-xs text-orange-500">{stats.low} low</span>
            )}
            {stats.out > 0 && (
              <span className="text-xs text-red-500">{stats.out} out</span>
            )}
          </div>
        </button>
      ))}
    </div>
  )
}

// ─── Item card ────────────────────────────────────────────────────────────────

function ItemCard({ item, selected, onClick }: {
  item: InventoryItem
  selected: boolean
  onClick: () => void
}) {
  const status = stockStatus(item)
  const name = displayName(item)

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left rounded-xl border bg-white p-4 transition-all hover:shadow-md hover:border-primary/40',
        selected && 'border-primary ring-1 ring-primary shadow-md',
        status === 'out' && !selected && 'border-red-200 bg-red-50/40',
        status === 'low' && !selected && 'border-orange-200 bg-orange-50/40',
      )}
    >
      <div className="flex items-start gap-3">
        <div className={cn(
          'h-9 w-9 rounded-lg flex items-center justify-center shrink-0 text-white font-bold text-sm',
          status === 'out' ? 'bg-red-400' : status === 'low' ? 'bg-orange-400' : 'bg-primary'
        )}>
          {name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm leading-tight line-clamp-2">{name}</p>
          <p className="text-xs text-muted-foreground font-mono mt-0.5 truncate">{item.itemId}</p>
        </div>
      </div>
      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-dashed">
        <StockPill item={item} />
        {item.location && (
          <span className="flex items-center gap-1 text-xs font-mono text-muted-foreground">
            <MapPin className="h-3 w-3" />{item.location}
          </span>
        )}
      </div>
    </button>
  )
}

// ─── Detail sidebar ───────────────────────────────────────────────────────────

function DetailSidebar({ item, onClose }: { item: InventoryItem; onClose: () => void }) {
  const status = stockStatus(item)
  const name = displayName(item)

  return (
    <div className="w-72 shrink-0 border-l bg-white flex flex-col overflow-hidden">
      <div className={cn('p-4 border-b', status === 'out' && 'bg-red-50', status === 'low' && 'bg-orange-50', status === 'ok' && 'bg-gray-50')}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Badge variant="outline" className="text-xs">{item.category}</Badge>
              <StockPill item={item} />
            </div>
            <h3 className="font-semibold text-sm leading-tight">{name}</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground shrink-0">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Stock */}
      <div className="grid grid-cols-3 divide-x border-b">
        {[{ label: 'New', value: item.stockNew }, { label: 'Used', value: item.stockUsed }, { label: 'Total', value: item.stockTotal }].map(({ label, value }) => (
          <div key={label} className="p-3 text-center">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className={cn('text-xl font-bold mt-0.5',
              label === 'Total' && status === 'out' && 'text-red-500',
              label === 'Total' && status === 'low' && 'text-orange-500',
            )}>{value}</p>
            <p className="text-xs text-muted-foreground">{item.unit}</p>
          </div>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* Location */}
        <div className="rounded-lg bg-gray-50 border p-3 flex items-center gap-3">
          <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
            <MapPin className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Rack Location</p>
            <p className="font-bold text-lg leading-none mt-0.5">{item.location || '—'}</p>
          </div>
        </div>

        <Separator />

        <div className="space-y-3">
          <div className="flex items-start gap-2.5">
            <Hash className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">SKU</p>
              <p className="text-xs font-mono font-medium break-all">{item.itemId}</p>
            </div>
          </div>

          {item.itemName?.trim() && (
            <div className="flex items-start gap-2.5">
              <Package className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Item Name</p>
                <p className="text-sm font-medium">{item.itemName}</p>
              </div>
            </div>
          )}

          {item.description?.trim() && (
            <div className="flex items-start gap-2.5">
              <FileText className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Description</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.description}</p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2.5">
            <Tag className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Category</p>
              <p className="text-sm">{item.category || '—'}</p>
            </div>
          </div>

          {item.minThreshold > 0 && (
            <div className="flex items-center justify-between text-sm pt-1 border-t">
              <span className="text-xs text-muted-foreground">Min threshold</span>
              <span className="text-xs font-medium">{item.minThreshold} {item.unit}</span>
            </div>
          )}

          {item.lastUpdated && (
            <div className="flex items-center justify-between border-t pt-1">
              <span className="text-xs text-muted-foreground">Last updated</span>
              <span className="text-xs">{new Date(item.lastUpdated).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            </div>
          )}
        </div>

        {item.link?.trim() && (
          <>
            <Separator />
            <a href={item.link} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-primary hover:underline">
              <ExternalLink className="h-4 w-4 shrink-0" /> View product page
            </a>
          </>
        )}
      </div>

      <div className="p-4 border-t bg-gray-50">
        <AdjustQuantityDialog item={item} />
      </div>
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

interface Props {
  items: InventoryItem[]
  categories: string[]
}

export function InventoryTable({ items, categories }: Props) {
  const [searchInput, setSearchInput] = useState('')
  const [searchApplied, setSearchApplied] = useState('')
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [locationFilter, setLocationFilter] = useState('all')
  const [stockFilter, setStockFilter] = useState('all')
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null)

  const isSearchMode = searchApplied.trim() !== ''

  const locations = useMemo(() =>
    Array.from(new Set(items.map((i) => i.location).filter(Boolean))).sort(), [items])

  // Fuse instance for grid search
  const gridFuse = useMemo(() => new Fuse(items, {
    keys: [
      { name: 'itemName',    weight: 3 },
      { name: 'itemId',      weight: 2 },
      { name: 'description', weight: 2 },
      { name: 'category',    weight: 1 },
      { name: 'location',    weight: 1 },
    ],
    threshold: 0.35,
    includeScore: true,
    ignoreLocation: true,
    minMatchCharLength: 2,
  }), [items])

  // Items shown in grid (only when in category view or search mode)
  const filteredItems = useMemo(() => {
    if (!isSearchMode && !activeCategory) return []

    // Get search-matched items (fuzzy), or all items if no query
    const searchMatched = searchApplied.trim()
      ? gridFuse.search(searchApplied).map(r => r.item)
      : items

    return searchMatched.filter((item) => {
      const matchesCategory = !activeCategory || activeCategory === '__filtered__' || item.category === activeCategory
      const matchesLocation = locationFilter === 'all' || item.location === locationFilter
      const matchesStock =
        stockFilter === 'all' ||
        (stockFilter === 'available' && item.stockTotal > 0) ||
        (stockFilter === 'low' && item.minThreshold > 0 && item.stockTotal <= item.minThreshold && item.stockTotal > 0) ||
        (stockFilter === 'out' && item.stockTotal === 0)

      return matchesCategory && matchesLocation && matchesStock
    })
  }, [items, searchApplied, activeCategory, locationFilter, stockFilter, isSearchMode])

  function handleSearch(q: string) {
    setSearchApplied(q)
    if (q) setActiveCategory(null) // search overrides category view
  }

  function handleCategorySelect(cat: string) {
    setActiveCategory(cat)
    setSearchApplied('')
    setSearchInput('')
    setSelectedItem(null)
  }

  function goBack() {
    setActiveCategory(null)
    setSearchApplied('')
    setSearchInput('')
    setSelectedItem(null)
  }

  const showGrid = isSearchMode || activeCategory !== null

  return (
    <div className="flex gap-0 min-h-0">
      <div className={cn('flex-1 flex flex-col gap-4 min-w-0', selectedItem && 'pr-4')}>

        {/* Search bar — always visible */}
        <div className="flex flex-wrap gap-2 items-center">
          <SearchBox
            items={items}
            value={searchInput}
            onChange={setSearchInput}
            onSearch={handleSearch}
            onSelect={(item) => { setSelectedItem(item); setSearchInput(''); setSearchApplied(''); setActiveCategory(null) }}
          />

          <Select value={locationFilter} onValueChange={(v) => {
            setLocationFilter(v)
            if (!showGrid && v !== 'all') setActiveCategory('__filtered__')
            if (v === 'all' && activeCategory === '__filtered__' && stockFilter === 'all') setActiveCategory(null)
          }}>
            <SelectTrigger className="w-36 bg-white">
              <MapPin className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
              <SelectValue placeholder="Rack" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All racks</SelectItem>
              {locations.map((l) => <SelectItem key={l} value={l}>Rack {l}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={stockFilter} onValueChange={(v) => {
            setStockFilter(v)
            if (!showGrid && v !== 'all') setActiveCategory('__filtered__')
            if (v === 'all' && activeCategory === '__filtered__' && locationFilter === 'all') setActiveCategory(null)
          }}>
            <SelectTrigger className="w-36 bg-white">
              <SelectValue placeholder="Stock" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stock</SelectItem>
              <SelectItem value="available">Available</SelectItem>
              <SelectItem value="low">Low stock</SelectItem>
              <SelectItem value="out">Out of stock</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Category view */}
        {!showGrid && (
          <>
            <p className="text-xs text-muted-foreground">
              {categories.length} categories · {items.length} total items
            </p>
            <CategoryGrid items={items} onSelect={handleCategorySelect} />
          </>
        )}

        {/* Item grid (after category click or search) */}
        {showGrid && (
          <>
            <div className="flex items-center gap-3">
              <button onClick={goBack} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
                <ChevronLeft className="h-4 w-4" />
                {activeCategory ? 'All categories' : 'Back'}
              </button>
              {activeCategory && activeCategory !== '__filtered__' && (
                <>
                  <span className="text-muted-foreground">/</span>
                  <span className="text-sm font-medium">{activeCategory}</span>
                </>
              )}
              {isSearchMode && (
                <>
                  <span className="text-muted-foreground">/</span>
                  <span className="text-sm font-medium">Search: &ldquo;{searchApplied}&rdquo;</span>
                </>
              )}
              <span className="text-xs text-muted-foreground ml-auto">{filteredItems.length} items</span>
            </div>

            {filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-3">
                <Package className="h-10 w-10 opacity-30" />
                <p className="text-sm">No items found</p>
                <Button variant="ghost" size="sm" onClick={goBack}>Go back</Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 overflow-y-auto pb-4">
                {filteredItems.map((item) => (
                  <ItemCard
                    key={item.itemId}
                    item={item}
                    selected={selectedItem?.itemId === item.itemId}
                    onClick={() => setSelectedItem(selectedItem?.itemId === item.itemId ? null : item)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Detail sidebar */}
      {selectedItem && (
        <DetailSidebar item={selectedItem} onClose={() => setSelectedItem(null)} />
      )}
    </div>
  )
}
