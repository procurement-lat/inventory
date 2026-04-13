export interface InventoryItem {
  rowIndex: number // 1-based row index in sheet (for updates)
  itemId: string // SKU e.g. CAM_RUNCAM_6ND
  category: string
  itemName: string
  description: string
  link: string
  stockNew: number
  stockUsed: number
  stockTotal: number
  unit: string
  location: string
  minThreshold: number
  lastUpdated: string
  updatedBy: string
}

export interface AdjustQuantityPayload {
  itemId: string
  type: 'new' | 'used'
  delta: number // negative = taking out, positive = adding
  reason: string
}

export type StockCondition = 'new' | 'used'
