'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { InventoryItem } from '@/types/inventory'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Minus, Plus, SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'

interface Props {
  item: InventoryItem
}

export function AdjustQuantityDialog({ item }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [type, setType] = useState<'new' | 'used'>('new')
  const [action, setAction] = useState<'take' | 'add'>('take')
  const [quantity, setQuantity] = useState(1)
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)

  const currentStock = type === 'new' ? item.stockNew : item.stockUsed
  const delta = action === 'take' ? -quantity : quantity
  const newStock = currentStock + delta

  async function handleSubmit() {
    if (!reason.trim()) {
      toast.error('Please enter a reason')
      return
    }
    if (newStock < 0) {
      toast.error(`Only ${currentStock} ${item.unit} available`)
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`/api/inventory/${item.itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'adjust', type, delta, reason }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error ?? 'Failed')
      }
      toast.success('Stock updated successfully')
      setOpen(false)
      setReason('')
      setQuantity(1)
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <SlidersHorizontal className="h-4 w-4" />
          Adjust Stock
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Adjust Stock</DialogTitle>
          <DialogDescription>
            {item.itemName} — currently {item.stockNew} new, {item.stockUsed} used
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Action: take or add */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={action === 'take' ? 'default' : 'outline'}
              onClick={() => setAction('take')}
              className="gap-2"
            >
              <Minus className="h-4 w-4" /> Take from storeroom
            </Button>
            <Button
              variant={action === 'add' ? 'default' : 'outline'}
              onClick={() => setAction('add')}
              className="gap-2"
            >
              <Plus className="h-4 w-4" /> Add to storeroom
            </Button>
          </div>

          {/* Condition */}
          <div className="space-y-1.5">
            <Label>Condition</Label>
            <Select value={type} onValueChange={(v) => setType(v as 'new' | 'used')}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="new">New ({item.stockNew} {item.unit} available)</SelectItem>
                <SelectItem value="used">Used ({item.stockUsed} {item.unit} available)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Quantity */}
          <div className="space-y-1.5">
            <Label>Quantity</Label>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <Input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-20 text-center"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={() => setQuantity(quantity + 1)}
              >
                <Plus className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">{item.unit}</span>
            </div>
            {action === 'take' && (
              <p className={`text-xs ${newStock < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                After: {Math.max(0, newStock)} {item.unit} remaining
                {newStock < 0 && ' — insufficient stock'}
              </p>
            )}
          </div>

          {/* Reason */}
          <div className="space-y-1.5">
            <Label>Reason <span className="text-destructive">*</span></Label>
            <Input
              placeholder="e.g. Taking for project XYZ"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? 'Saving...' : 'Confirm'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
