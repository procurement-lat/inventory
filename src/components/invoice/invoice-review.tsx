'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ProcessedInvoice, ProcessedInvoiceItem } from '@/app/api/invoice/process/route'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { CheckCircle, XCircle, AlertTriangle, ChevronDown, ChevronUp, Loader2, ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'

interface Props {
  invoice: ProcessedInvoice
  onDone: () => void
  onBack: () => void
}

function ConfidenceBadge({ confidence }: { confidence: string }) {
  if (confidence === 'exact' || confidence === 'high') {
    return <Badge className="bg-green-100 text-green-700 border-green-300">✅ {confidence} match</Badge>
  }
  if (confidence === 'medium') {
    return <Badge className="bg-yellow-100 text-yellow-700 border-yellow-300">⚠️ medium match</Badge>
  }
  if (confidence === 'low') {
    return <Badge className="bg-orange-100 text-orange-700 border-orange-300">⚠️ low match</Badge>
  }
  return <Badge variant="outline">🆕 new item</Badge>
}

function ItemCard({
  item,
  index,
  onChange,
}: {
  item: ProcessedInvoiceItem
  index: number
  onChange: (index: number, updated: Partial<ProcessedInvoiceItem>) => void
}) {
  const [expanded, setExpanded] = useState(item.isNewItem)
  const [newItemData, setNewItemData] = useState({
    itemId: item.productDetails?.suggestedSku ?? '',
    category: item.productDetails?.category ?? '',
    itemName: item.productDetails?.name ?? item.extractedItem.name,
    description: item.productDetails?.description ?? '',
    link: item.productDetails?.link ?? '',
    unit: item.extractedItem.unit || 'Nos',
    minThreshold: 0,
  })

  const isMatched = !item.isNewItem && item.matchedItem

  return (
    <div className={`rounded-lg border bg-white overflow-hidden ${item.skipped ? 'opacity-50' : ''}`}>
      {/* Header */}
      <div className="p-4 flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-medium text-sm">{item.extractedItem.name}</p>
            <ConfidenceBadge confidence={item.isNewItem ? 'none' : item.confidence} />
            {item.matchSource === 'learning' && (
              <Badge variant="outline" className="text-xs text-purple-600 border-purple-300">
                📚 from learning
              </Badge>
            )}
          </div>
          {item.extractedItem.code && (
            <p className="text-xs text-muted-foreground font-mono mt-0.5">
              Code: {item.extractedItem.code}
            </p>
          )}
          {isMatched && item.matchedItem && (
            <p className="text-xs text-muted-foreground mt-1">
              → Matched to: <span className="font-mono font-medium">{item.matchedItem.itemId}</span>
              {' '}{item.matchedItem.itemName} (Rack {item.matchedItem.location})
            </p>
          )}
          {item.isNewItem && item.productDetails && (
            <p className="text-xs text-muted-foreground mt-1">
              → Auto-filled from web: <span className="font-medium">{item.productDetails.name}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button onClick={() => setExpanded(!expanded)} className="text-muted-foreground hover:text-foreground">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <Button
            size="sm"
            variant={item.approved ? 'default' : 'outline'}
            onClick={() => onChange(index, { approved: !item.approved, skipped: false })}
            className="gap-1"
          >
            <CheckCircle className="h-3.5 w-3.5" />
            {item.approved ? 'Approved' : 'Approve'}
          </Button>
          <Button
            size="sm"
            variant={item.skipped ? 'destructive' : 'outline'}
            onClick={() => onChange(index, { skipped: !item.skipped, approved: false })}
            className="gap-1"
          >
            <XCircle className="h-3.5 w-3.5" />
            Skip
          </Button>
        </div>
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="border-t px-4 pb-4 pt-3 space-y-3 bg-gray-50">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Quantity</Label>
              <Input
                type="number"
                min={0}
                value={item.adminQty}
                onChange={(e) => onChange(index, { adminQty: parseInt(e.target.value) || 0 })}
                className="h-8 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Condition</Label>
              <Select
                value={item.adminCondition}
                onValueChange={(v) => onChange(index, { adminCondition: v as 'new' | 'used' })}
              >
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="used">Used</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {item.isNewItem && (
              <div className="space-y-1">
                <Label className="text-xs">Location <span className="text-destructive">*</span></Label>
                <Input
                  placeholder="e.g. 1A"
                  value={item.adminLocation}
                  onChange={(e) => onChange(index, { adminLocation: e.target.value })}
                  className="h-8 text-sm"
                />
              </div>
            )}
          </div>

          {/* Stock preview for matched items */}
          {isMatched && item.matchedItem && (
            <div className="text-xs text-muted-foreground bg-white rounded p-2 border">
              Current: {item.matchedItem.stockNew} new, {item.matchedItem.stockUsed} used
              {' → '}
              After: {item.adminCondition === 'new'
                ? item.matchedItem.stockNew + item.adminQty
                : item.matchedItem.stockNew} new,{' '}
              {item.adminCondition === 'used'
                ? item.matchedItem.stockUsed + item.adminQty
                : item.matchedItem.stockUsed} used
            </div>
          )}

          {/* New item fields */}
          {item.isNewItem && (
            <div className="space-y-3">
              <Separator />
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">New Item Details</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">SKU <span className="text-destructive">*</span></Label>
                  <Input
                    value={newItemData.itemId}
                    onChange={(e) => setNewItemData((p) => ({ ...p, itemId: e.target.value.toUpperCase() }))}
                    placeholder="e.g. MCU_ARDUINO_NANV3"
                    className="h-8 text-sm font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Category</Label>
                  <Input
                    value={newItemData.category}
                    onChange={(e) => setNewItemData((p) => ({ ...p, category: e.target.value }))}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">Item Name</Label>
                  <Input
                    value={newItemData.itemName}
                    onChange={(e) => setNewItemData((p) => ({ ...p, itemName: e.target.value }))}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">Description</Label>
                  <Input
                    value={newItemData.description}
                    onChange={(e) => setNewItemData((p) => ({ ...p, description: e.target.value }))}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">Product Link</Label>
                  <Input
                    value={newItemData.link}
                    onChange={(e) => setNewItemData((p) => ({ ...p, link: e.target.value }))}
                    placeholder="https://..."
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Unit</Label>
                  <Select
                    value={newItemData.unit}
                    onValueChange={(v) => setNewItemData((p) => ({ ...p, unit: v }))}
                  >
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['Nos', 'box', 'set', 'pair', 'roll', 'kg', 'meter'].map((u) => (
                        <SelectItem key={u} value={u}>{u}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Min Threshold</Label>
                  <Input
                    type="number"
                    min={0}
                    value={newItemData.minThreshold}
                    onChange={(e) => setNewItemData((p) => ({ ...p, minThreshold: parseInt(e.target.value) || 0 }))}
                    className="h-8 text-sm"
                  />
                </div>
              </div>
              {/* Store new item data in item for submission */}
              <input type="hidden" onChange={() => onChange(index, { productDetails: { ...item.productDetails, ...newItemData, specs: '' } as never })} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function InvoiceReview({ invoice, onDone, onBack }: Props) {
  const router = useRouter()
  const [items, setItems] = useState<ProcessedInvoiceItem[]>(invoice.items)
  const [loading, setLoading] = useState(false)

  function updateItem(index: number, updated: Partial<ProcessedInvoiceItem>) {
    setItems((prev) => prev.map((item, i) => i === index ? { ...item, ...updated } : item))
  }

  const approvedCount = items.filter((i) => i.approved && !i.skipped).length
  const skippedCount = items.filter((i) => i.skipped).length
  const pendingCount = items.filter((i) => !i.approved && !i.skipped).length
  const newItemsCount = items.filter((i) => i.isNewItem && !i.skipped).length

  // Validate new items have required fields before submit
  function validateNewItems(): string | null {
    for (const item of items) {
      if (item.isNewItem && item.approved && !item.skipped) {
        if (!item.adminLocation) return `Please fill location for: ${item.extractedItem.name}`
        if (!item.productDetails?.suggestedSku && !item.productDetails) {
          return `Please fill SKU for: ${item.extractedItem.name}`
        }
      }
    }
    return null
  }

  async function handleApprove() {
    const validationError = validateNewItems()
    if (validationError) {
      toast.error(validationError)
      return
    }

    if (approvedCount === 0) {
      toast.error('Please approve at least one item')
      return
    }

    setLoading(true)
    try {
      const payload = {
        invoiceNumber: invoice.invoiceNumber,
        vendor: invoice.vendor,
        items: items.map((item) => ({
          matchedItemId: item.matchedItem?.itemId,
          isNewItem: item.isNewItem,
          skipped: item.skipped || (!item.approved),
          extractedName: item.extractedItem.name,
          extractedCode: item.extractedItem.code,
          vendor: invoice.vendor,
          matchSource: item.matchSource,
          confidenceScore: item.confidenceScore,
          adminQty: item.adminQty,
          adminCondition: item.adminCondition,
          adminLocation: item.adminLocation,
          productLink: item.productDetails?.link ?? item.matchedItem?.link,
          newItem: item.isNewItem && item.productDetails ? {
            itemId: item.productDetails.suggestedSku || item.extractedItem.code,
            category: item.productDetails.category,
            itemName: item.productDetails.name,
            description: item.productDetails.description,
            link: item.productDetails.link,
            unit: item.extractedItem.unit || 'Nos',
            minThreshold: 0,
          } : undefined,
        })),
      }

      const res = await fetch('/api/invoice/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error ?? 'Failed to approve')
      }

      const result = await res.json()
      toast.success(`Done! ${result.updated} items updated, ${result.added} new items added`)
      router.refresh()
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Invoice header */}
      <div className="rounded-lg border bg-white p-4 flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-semibold">{invoice.vendor}</h2>
            {invoice.invoiceNumber && (
              <Badge variant="outline">{invoice.invoiceNumber}</Badge>
            )}
            {invoice.date && (
              <span className="text-sm text-muted-foreground">{invoice.date}</span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {invoice.items.length} items extracted from invoice
          </p>
        </div>
        <div className="flex gap-3 text-sm">
          <span className="text-green-600 font-medium">{approvedCount} approved</span>
          {pendingCount > 0 && <span className="text-orange-500">{pendingCount} pending</span>}
          {skippedCount > 0 && <span className="text-muted-foreground">{skippedCount} skipped</span>}
        </div>
      </div>

      {/* Warning for new items needing location */}
      {newItemsCount > 0 && (
        <div className="flex items-center gap-2 text-sm text-orange-600 bg-orange-50 rounded-lg px-4 py-3">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {newItemsCount} new item{newItemsCount > 1 ? 's' : ''} — please fill in the rack location before approving
        </div>
      )}

      {/* Items */}
      <div className="space-y-3">
        {/* Matched items */}
        {items.some((i) => !i.isNewItem) && (
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-1">
            Matched to existing inventory
          </p>
        )}
        {items
          .map((item, index) => ({ item, index }))
          .filter(({ item }) => !item.isNewItem)
          .map(({ item, index }) => (
            <ItemCard key={index} item={item} index={index} onChange={updateItem} />
          ))}

        {/* New items */}
        {items.some((i) => i.isNewItem) && (
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-1 pt-2">
            New items (not in inventory)
          </p>
        )}
        {items
          .map((item, index) => ({ item, index }))
          .filter(({ item }) => item.isNewItem)
          .map(({ item, index }) => (
            <ItemCard key={index} item={item} index={index} onChange={updateItem} />
          ))}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between pt-2">
        <Button variant="outline" onClick={onBack} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <Button onClick={handleApprove} disabled={loading || approvedCount === 0} className="gap-2">
          {loading ? (
            <><Loader2 className="h-4 w-4 animate-spin" /> Updating sheet...</>
          ) : (
            `Approve & Update Inventory (${approvedCount} items)`
          )}
        </Button>
      </div>
    </div>
  )
}
