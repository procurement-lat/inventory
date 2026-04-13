export type LinkType = 'product' | 'cart' | 'sheet' | 'none'

export type PRStatus =
  | 'Approved'
  | 'Auto-Approved'
  | 'Delivered'
  | 'Cancelled'
  | 'Pending'
  | string

export interface PurchaseRequestItem {
  itemName: string
  quantity: string
  vendorName: string
  productLink: string   // "Product link(s) / Cart Link" field
  quotationLink: string // "Quotation / Cart (Excel)" upload
  reason: string
  notes: string
  linkType: LinkType
}

export interface VendorPayment {
  vendor: string
  amount: string
  utr?: string
}

export interface PurchaseRequest {
  prId: string           // base PR ID (suffixes stripped)
  email: string
  submittedAt: string
  discussedWith: string
  pod: string
  status: PRStatus
  approvedBy: string
  approvalDate: string
  items: PurchaseRequestItem[]
  // Aggregated vendor payments (one per _0, _1, _2 sub-row)
  vendorPayments?: VendorPayment[]
  // Enriched from Approved PR sheet
  pic?: string
  paymentStatus?: string
  trackingNumber?: string
  mailThread?: string
  amount?: string
  utr1?: string
  amount1?: string
  utr2?: string
  amount2?: string
  customDuty?: string
  boe?: string
  isImport?: boolean
}
