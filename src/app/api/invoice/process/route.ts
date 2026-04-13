import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { extractInvoiceFromImage } from '@/lib/invoice-extract'
import { matchInvoiceItems, MatchResult } from '@/lib/invoice-match'
import { searchProductDetails, ProductDetails } from '@/lib/invoice-search'
import { getCachedInventory } from '@/lib/sheets-cache'
import { getInvoiceLearning } from '@/lib/google-sheets'

export interface ProcessedInvoiceItem extends MatchResult {
  productDetails: ProductDetails | null  // filled for new items
  adminQty: number                        // editable by admin
  adminCondition: 'new' | 'used'
  adminLocation: string
  approved: boolean
  skipped: boolean
}

export interface ProcessedInvoice {
  vendor: string
  invoiceNumber: string
  date: string
  items: ProcessedInvoiceItem[]
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    if (!file) return NextResponse.json({ error: 'No file uploaded' }, { status: 400 })

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const base64 = buffer.toString('base64')
    const mimeType = file.type as 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf'

    // Extract invoice data — send everything directly to Claude (supports PDF natively)
    const extracted = await extractInvoiceFromImage(base64, mimeType)

    // Get inventory + learning data
    const [inventory, learning] = await Promise.all([
      getCachedInventory(),
      getInvoiceLearning(),
    ])

    // Match items
    const matchResults = matchInvoiceItems(extracted.items, extracted.vendor, inventory, learning)

    // For unmatched items, search for product details
    const enrichedItems: ProcessedInvoiceItem[] = await Promise.all(
      matchResults.map(async (result) => {
        let productDetails: ProductDetails | null = null

        if (result.isNewItem) {
          try {
            productDetails = await searchProductDetails(
              extracted.vendor,
              result.extractedItem.name,
              result.extractedItem.code,
              inventory.map((i) => i.itemId)
            )
          } catch {
            // Search failed — admin will fill manually
          }
        }

        return {
          ...result,
          productDetails,
          adminQty: result.extractedItem.qty,
          adminCondition: 'new' as const,
          adminLocation: result.matchedItem?.location ?? '',
          approved: result.confidence === 'exact' || result.confidence === 'high',
          skipped: false,
        }
      })
    )

    const response: ProcessedInvoice = {
      vendor: extracted.vendor,
      invoiceNumber: extracted.invoiceNumber,
      date: extracted.date,
      items: enrichedItems,
    }

    return NextResponse.json(response)
  } catch (err) {
    console.error('Invoice processing error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to process invoice' },
      { status: 500 }
    )
  }
}
