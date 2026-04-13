import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getCachedInventory, invalidateInventoryCache } from '@/lib/sheets-cache'
import { updateInventoryStock, updateInventoryItem, appendAuditLog } from '@/lib/google-sheets'
import { z } from 'zod'

export async function GET(
  _request: Request,
  { params }: { params: { itemId: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const items = await getCachedInventory()
  const item = items.find((i) => i.itemId === params.itemId)
  if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json(item)
}

// Adjust stock quantity (engineer or admin)
const adjustSchema = z.object({
  type: z.enum(['new', 'used']),
  delta: z.number().int(), // negative = take out, positive = add
  reason: z.string().min(1, 'Reason is required'),
})

export async function PATCH(
  request: Request,
  { params }: { params: { itemId: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()

  // Admin full edit vs engineer quantity adjust
  if (body.action === 'adjust') {
    const parsed = adjustSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

    const { type, delta, reason } = parsed.data
    const items = await getCachedInventory()
    const item = items.find((i) => i.itemId === params.itemId)
    if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const newStockNew = type === 'new' ? item.stockNew + delta : item.stockNew
    const newStockUsed = type === 'used' ? item.stockUsed + delta : item.stockUsed

    if (newStockNew < 0 || newStockUsed < 0) {
      return NextResponse.json({ error: 'Insufficient stock' }, { status: 400 })
    }

    await updateInventoryStock(item.rowIndex, newStockNew, newStockUsed, session.user.email!)
    await appendAuditLog({
      userEmail: session.user.email!,
      action: delta < 0 ? 'STOCK_TAKEN' : 'STOCK_ADDED',
      targetId: params.itemId,
      fieldChanged: `stock_${type}`,
      oldValue: String(type === 'new' ? item.stockNew : item.stockUsed),
      newValue: String(type === 'new' ? newStockNew : newStockUsed),
      notes: reason,
    })
    invalidateInventoryCache()
    return NextResponse.json({ success: true })
  }

  // Admin-only: edit item details
  if (session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const items = await getCachedInventory()
  const item = items.find((i) => i.itemId === params.itemId)
  if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  await updateInventoryItem(item.rowIndex, body, session.user.email!)
  invalidateInventoryCache()
  return NextResponse.json({ success: true })
}
