'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { InventoryItem } from '@/types/inventory'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Plus, Search, Pencil, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'

type ItemFormData = {
  itemId: string
  category: string
  itemName: string
  description: string
  link: string
  stockNew: number
  stockUsed: number
  unit: string
  location: string
  minThreshold: number
}

const EMPTY_FORM: ItemFormData = {
  itemId: '', category: '', itemName: '', description: '',
  link: '', stockNew: 0, stockUsed: 0, unit: 'Nos', location: '', minThreshold: 0,
}

function ItemFormDialog({
  open,
  onClose,
  initial,
  mode,
}: {
  open: boolean
  onClose: () => void
  initial: ItemFormData
  mode: 'create' | 'edit'
}) {
  const router = useRouter()
  const [form, setForm] = useState<ItemFormData>(initial)
  const [loading, setLoading] = useState(false)

  function set(field: keyof ItemFormData, value: string | number) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit() {
    if (!form.itemId || !form.category || !form.itemName || !form.location) {
      toast.error('SKU, category, name, and location are required')
      return
    }
    setLoading(true)
    try {
      const url = mode === 'create' ? '/api/inventory' : `/api/inventory/${initial.itemId}`
      const method = mode === 'create' ? 'POST' : 'PATCH'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error ?? 'Failed')
      }
      toast.success(mode === 'create' ? 'Item added' : 'Item updated')
      onClose()
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? 'Add New Item' : 'Edit Item'}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>SKU / Item ID <span className="text-destructive">*</span></Label>
            <Input
              value={form.itemId}
              onChange={(e) => set('itemId', e.target.value)}
              placeholder="e.g. CAM_RUNCAM_6ND"
              disabled={mode === 'edit'}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Category <span className="text-destructive">*</span></Label>
            <Input value={form.category} onChange={(e) => set('category', e.target.value)} placeholder="e.g. Servo Motor" />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label>Item Name <span className="text-destructive">*</span></Label>
            <Input value={form.itemName} onChange={(e) => set('itemName', e.target.value)} placeholder="e.g. Hitech DB961WP, 55kgf-cm" />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label>Description</Label>
            <Input value={form.description} onChange={(e) => set('description', e.target.value)} />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label>Product Link</Label>
            <Input value={form.link} onChange={(e) => set('link', e.target.value)} placeholder="https://..." />
          </div>
          <div className="space-y-1.5">
            <Label>Stock (New)</Label>
            <Input type="number" min={0} value={form.stockNew} onChange={(e) => set('stockNew', parseInt(e.target.value) || 0)} />
          </div>
          <div className="space-y-1.5">
            <Label>Stock (Used)</Label>
            <Input type="number" min={0} value={form.stockUsed} onChange={(e) => set('stockUsed', parseInt(e.target.value) || 0)} />
          </div>
          <div className="space-y-1.5">
            <Label>Unit</Label>
            <Select value={form.unit} onValueChange={(v) => set('unit', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {['Nos', 'box', 'set', 'pair', 'roll', 'kg', 'meter'].map((u) => (
                  <SelectItem key={u} value={u}>{u}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Location <span className="text-destructive">*</span></Label>
            <Input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="e.g. 1A" />
          </div>
          <div className="space-y-1.5">
            <Label>Min Threshold (low stock alert)</Label>
            <Input type="number" min={0} value={form.minThreshold} onChange={(e) => set('minThreshold', parseInt(e.target.value) || 0)} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? 'Saving...' : mode === 'create' ? 'Add Item' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  items: InventoryItem[]
  categories: string[]
}

export function AdminInventoryTable({ items, categories }: Props) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [createOpen, setCreateOpen] = useState(false)
  const [editItem, setEditItem] = useState<InventoryItem | null>(null)

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const q = search.toLowerCase()
      const matchesSearch = !q ||
        item.itemId.toLowerCase().includes(q) ||
        item.itemName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      const matchesCategory = category === 'all' || item.category === category
      return matchesSearch && matchesCategory
    })
  }, [items, search, category])

  const lowCount = items.filter((i) => i.minThreshold > 0 && i.stockTotal <= i.minThreshold).length

  return (
    <div className="space-y-4">
      {lowCount > 0 && (
        <div className="flex items-center gap-2 text-sm text-orange-600 bg-orange-50 rounded-md px-3 py-2">
          <AlertTriangle className="h-4 w-4" />
          {lowCount} item{lowCount > 1 ? 's' : ''} at or below threshold
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-3 flex-1">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Add Item
        </Button>
      </div>

      <div className="rounded-md border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-center">New</TableHead>
              <TableHead className="text-center">Used</TableHead>
              <TableHead className="text-center">Total</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Threshold</TableHead>
              <TableHead className="w-16"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                  No items found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((item) => {
                const isLow = item.minThreshold > 0 && item.stockTotal <= item.minThreshold
                return (
                  <TableRow key={item.itemId}>
                    <TableCell>
                      <p className="font-medium text-sm">{item.itemName}</p>
                      <p className="text-xs text-muted-foreground font-mono">{item.itemId}</p>
                    </TableCell>
                    <TableCell><Badge variant="outline" className="text-xs">{item.category}</Badge></TableCell>
                    <TableCell className="text-center">{item.stockNew}</TableCell>
                    <TableCell className="text-center">{item.stockUsed}</TableCell>
                    <TableCell className="text-center">
                      <span className={isLow ? 'text-orange-500 font-semibold' : ''}>
                        {item.stockTotal}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{item.location}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {item.minThreshold > 0 ? item.minThreshold : '—'}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setEditItem(item)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">{filtered.length} of {items.length} items</p>

      <ItemFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        initial={EMPTY_FORM}
        mode="create"
      />

      {editItem && (
        <ItemFormDialog
          open={!!editItem}
          onClose={() => setEditItem(null)}
          initial={{
            itemId: editItem.itemId,
            category: editItem.category,
            itemName: editItem.itemName,
            description: editItem.description,
            link: editItem.link,
            stockNew: editItem.stockNew,
            stockUsed: editItem.stockUsed,
            unit: editItem.unit,
            location: editItem.location,
            minThreshold: editItem.minThreshold,
          }}
          mode="edit"
        />
      )}
    </div>
  )
}
