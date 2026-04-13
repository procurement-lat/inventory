import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import {
  updateInventoryStock,
  addInventoryItem,
  appendAuditLog,
  appendInvoiceLearning,
  InvoiceLearningEntry,
} from '@/lib/google-sheets'
import { getCachedInventory, invalidateInventoryCache } from '@/lib/sheets-cache'
import { z } from 'zod'

const approvedItemSchema = z.object({
  // Matched item fields
  matchedItemId: z.string().optional(),   // existing inventory SKU
  isNewItem: z.boolean(),
  skipped: z.boolean(),

  // From invoice
  extractedName: z.string(),
  extractedCode: z.string(),
  vendor: z.string(),
  matchSource: z.string(),
  confidenceScore: z.number(),

  // Admin decisions
  adminQty: z.number().int().min(0),
  adminCondition: z.enum(['new', 'used']),
  adminLocation: z.string(),

  // For new items
  newItem: z.object({
    itemId: z.string(),
    category: z.string(),
    itemName: z.string(),
    description: z.string(),
    link: z.string(),
    unit: z.string(),
    minThreshold: z.number(),
  }).optional(),

  // Product link (for learning)
  productLink: z.string().optional(),
})

const approveSchema = z.object({
  invoiceNumber: z.string(),
  vendor: z.string(),
  items: z.array(approvedItemSchema),
})

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await request.json()
  const parsed = approveSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { invoiceNumber, vendor, items } = parsed.data
  const userEmail = session.user.email!
  const now = new Date().toISOString()
  const learningEntries: InvoiceLearningEntry[] = []
  let updatedCount = 0
  let addedCount = 0

  const inventory = await getCachedInventory()

  for (const item of items) {
    if (item.skipped) continue

    if (!item.isNewItem && item.matchedItemId) {
      // Update existing item stock
      const inv = inventory.find((i) => i.itemId === item.matchedItemId)
      if (!inv) continue

      const newStockNew = item.adminCondition === 'new'
        ? inv.stockNew + item.adminQty
        : inv.stockNew
      const newStockUsed = item.adminCondition === 'used'
        ? inv.stockUsed + item.adminQty
        : inv.stockUsed

      await updateInventoryStock(inv.rowIndex, newStockNew, newStockUsed, userEmail)
      await appendAuditLog({
        userEmail,
        action: 'STOCK_UPDATED_VIA_INVOICE',
        targetId: item.matchedItemId,
        fieldChanged: `stock_${item.adminCondition}`,
        oldValue: String(item.adminCondition === 'new' ? inv.stockNew : inv.stockUsed),
        newValue: String(item.adminCondition === 'new' ? newStockNew : newStockUsed),
        notes: `Invoice ${invoiceNumber}, Vendor: ${vendor}, Item: ${item.extractedName}`,
      })

      // Save to learning
      learningEntries.push({
        vendor,
        invoiceCode: item.extractedCode,
        invoiceName: item.extractedName,
        matchedSku: item.matchedItemId,
        productLink: item.productLink ?? inv.link,
        confidence: item.confidenceScore >= 95 ? 'exact'
          : item.confidenceScore >= 75 ? 'high'
          : item.matchSource === 'learning' ? 'manual'
          : 'medium',
        approvedBy: userEmail,
        date: now,
        notes: `Invoice: ${invoiceNumber}`,
      })

      updatedCount++
    } else if (item.isNewItem && item.newItem) {
      // Add new inventory item
      const { newItem } = item
      await addInventoryItem(
        {
          itemId: newItem.itemId,
          category: newItem.category,
          itemName: newItem.itemName,
          description: newItem.description,
          link: newItem.link,
          stockNew: item.adminCondition === 'new' ? item.adminQty : 0,
          stockUsed: item.adminCondition === 'used' ? item.adminQty : 0,
          unit: newItem.unit,
          location: item.adminLocation,
          minThreshold: newItem.minThreshold,
        },
        userEmail
      )
      await appendAuditLog({
        userEmail,
        action: 'ITEM_ADDED_VIA_INVOICE',
        targetId: newItem.itemId,
        fieldChanged: 'new_item',
        oldValue: '',
        newValue: newItem.itemName,
        notes: `Invoice ${invoiceNumber}, Vendor: ${vendor}`,
      })

      // Save to learning
      learningEntries.push({
        vendor,
        invoiceCode: item.extractedCode,
        invoiceName: item.extractedName,
        matchedSku: newItem.itemId,
        productLink: item.productLink ?? newItem.link,
        confidence: 'manual',
        approvedBy: userEmail,
        date: now,
        notes: `New item added via Invoice: ${invoiceNumber}`,
      })

      addedCount++
    }
  }

  // Save all learning entries at once
  if (learningEntries.length > 0) {
    await appendInvoiceLearning(learningEntries)
  }

  invalidateInventoryCache()

  return NextResponse.json({
    success: true,
    updated: updatedCount,
    added: addedCount,
  })
}
