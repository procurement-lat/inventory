import { InventoryItem } from '@/types/inventory'
import { InvoiceLearningEntry } from './google-sheets'
import { ExtractedItem } from './invoice-extract'

export type MatchConfidence = 'exact' | 'high' | 'medium' | 'low' | 'none'

export interface MatchResult {
  extractedItem: ExtractedItem
  matchedItem: InventoryItem | null
  confidence: MatchConfidence
  confidenceScore: number   // 0-100
  matchSource: 'learning' | 'fuzzy' | 'none'
  isNewItem: boolean
}

// Simple string similarity (Dice coefficient)
function similarity(a: string, b: string): number {
  if (!a || !b) return 0
  a = a.toLowerCase().trim()
  b = b.toLowerCase().trim()
  if (a === b) return 1

  const bigrams = (str: string): string[] => {
    const result: string[] = []
    for (let i = 0; i < str.length - 1; i++) result.push(str.slice(i, i + 2))
    return result
  }

  const aGrams = bigrams(a)
  const bGrams = bigrams(b)
  const bSet = new Set(bGrams)
  let intersection = 0
  for (const g of aGrams) if (bSet.has(g)) intersection++
  return (2 * intersection) / (aGrams.length + bGrams.length)
}

function confidenceFromScore(score: number): MatchConfidence {
  if (score >= 95) return 'exact'
  if (score >= 75) return 'high'
  if (score >= 50) return 'medium'
  if (score >= 30) return 'low'
  return 'none'
}

// Check Invoice Learning for previous matches
function checkLearning(
  item: ExtractedItem,
  vendor: string,
  learning: InvoiceLearningEntry[],
  inventory: InventoryItem[]
): { entry: InvoiceLearningEntry; item: InventoryItem } | null {
  const vendorLower = vendor.toLowerCase()

  for (const entry of learning) {
    if (entry.vendor.toLowerCase() !== vendorLower) continue

    // Exact code match
    if (item.code && entry.invoiceCode &&
        item.code.toLowerCase() === entry.invoiceCode.toLowerCase()) {
      const inventoryItem = inventory.find((i) => i.itemId === entry.matchedSku)
      if (inventoryItem) return { entry, item: inventoryItem }
    }

    // High name similarity
    const nameSim = similarity(item.name, entry.invoiceName)
    if (nameSim > 0.85) {
      const inventoryItem = inventory.find((i) => i.itemId === entry.matchedSku)
      if (inventoryItem) return { entry, item: inventoryItem }
    }
  }
  return null
}

// Fuzzy match against inventory
function fuzzyMatch(
  item: ExtractedItem,
  inventory: InventoryItem[]
): { inventoryItem: InventoryItem; score: number } | null {
  let bestScore = 0
  let bestItem: InventoryItem | null = null

  for (const inv of inventory) {
    let score = 0

    // Check code against SKU and description
    if (item.code) {
      const codeLower = item.code.toLowerCase()
      if (inv.itemId.toLowerCase().includes(codeLower) ||
          inv.description.toLowerCase().includes(codeLower) ||
          inv.itemName.toLowerCase().includes(codeLower)) {
        score = Math.max(score, 80)
      }
    }

    // Name similarity against itemName and category
    const nameSim = Math.max(
      similarity(item.name, inv.itemName),
      similarity(item.name, `${inv.category} ${inv.itemName}`),
      similarity(item.name, inv.description)
    )
    score = Math.max(score, nameSim * 100)

    if (score > bestScore) {
      bestScore = score
      bestItem = inv
    }
  }

  if (bestItem && bestScore >= 30) return { inventoryItem: bestItem, score: bestScore }
  return null
}

export function matchInvoiceItems(
  extractedItems: ExtractedItem[],
  vendor: string,
  inventory: InventoryItem[],
  learning: InvoiceLearningEntry[]
): MatchResult[] {
  return extractedItems.map((item) => {
    // 1. Check learning first
    const learningMatch = checkLearning(item, vendor, learning, inventory)
    if (learningMatch) {
      const score = learningMatch.entry.confidence === 'exact' ? 100
        : learningMatch.entry.confidence === 'high' ? 90
        : learningMatch.entry.confidence === 'manual' ? 95
        : 75
      return {
        extractedItem: item,
        matchedItem: learningMatch.item,
        confidence: confidenceFromScore(score),
        confidenceScore: score,
        matchSource: 'learning',
        isNewItem: false,
      }
    }

    // 2. Fuzzy match
    const fuzzy = fuzzyMatch(item, inventory)
    if (fuzzy && fuzzy.score >= 50) {
      return {
        extractedItem: item,
        matchedItem: fuzzy.inventoryItem,
        confidence: confidenceFromScore(fuzzy.score),
        confidenceScore: fuzzy.score,
        matchSource: 'fuzzy',
        isNewItem: false,
      }
    }

    // 3. No match — new item
    return {
      extractedItem: item,
      matchedItem: null,
      confidence: 'none',
      confidenceScore: fuzzy?.score ?? 0,
      matchSource: 'none',
      isNewItem: true,
    }
  })
}
