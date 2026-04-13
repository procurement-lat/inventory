import { google } from 'googleapis'
import { InventoryItem } from '@/types/inventory'
import { AuditEntry } from '@/types/audit'
import { PurchaseRequest, PurchaseRequestItem, LinkType } from '@/types/orders'

function getAuth() {
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n')
  return new google.auth.GoogleAuth({
    credentials: {
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      private_key: privateKey,
    },
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  })
}

async function getSheetsClient() {
  const auth = getAuth()
  return google.sheets({ version: 'v4', auth })
}

// Two separate spreadsheets
const ORDERS_SPREADSHEET_ID = process.env.ORDERS_SPREADSHEET_ID!
const INVENTORY_SPREADSHEET_ID = process.env.INVENTORY_SPREADSHEET_ID!

// ─── Inventory Sheet ──────────────────────────────────────────────────────────
// Row 1: headers (A=Item Id (SKU), B=Category, C=Item Name, D=Description,
//                 E=Link, F=Stock New, G=Stock Used, H=Stock Total,
//                 I=Unit, J=Location, K=Min Threshold, L=Last Updated, M=Updated By)

function rowToInventoryItem(row: string[], rowIndex: number): InventoryItem {
  return {
    rowIndex,
    itemId: row[0] ?? '',
    category: row[1] ?? '',
    itemName: row[2] ?? '',
    description: row[3] ?? '',
    link: row[4] ?? '',
    stockNew: Number(row[5]) || 0,
    stockUsed: Number(row[6]) || 0,
    stockTotal: Number(row[7]) || 0,
    unit: row[8] ?? '',
    location: row[9] ?? '',
    minThreshold: Number(row[10]) || 0,
    lastUpdated: row[11] ?? '',
    updatedBy: row[12] ?? '',
  }
}

export async function getInventoryItems(): Promise<InventoryItem[]> {
  const sheets = await getSheetsClient()
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: INVENTORY_SPREADSHEET_ID,
    range: 'Inventory!A2:M', // skip header row
  })
  const rows = response.data.values ?? []
  return rows
    .map((row, index) => rowToInventoryItem(row as string[], index + 2))
    .filter((item) => item.itemId !== '')
}

export async function getInventoryItem(itemId: string): Promise<InventoryItem | null> {
  const items = await getInventoryItems()
  return items.find((i) => i.itemId === itemId) ?? null
}

export async function updateInventoryStock(
  rowIndex: number,
  stockNew: number,
  stockUsed: number,
  updatedBy: string
): Promise<void> {
  const sheets = await getSheetsClient()
  const now = new Date().toISOString()
  const total = stockNew + stockUsed

  // Update columns F (Stock New), G (Stock Used), H (Stock Total), L (Last Updated), M (Updated By)
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: INVENTORY_SPREADSHEET_ID,
    requestBody: {
      valueInputOption: 'USER_ENTERED',
      data: [
        { range: `Inventory!F${rowIndex}:H${rowIndex}`, values: [[stockNew, stockUsed, total]] },
        { range: `Inventory!L${rowIndex}:M${rowIndex}`, values: [[now, updatedBy]] },
      ],
    },
  })
}

export async function addInventoryItem(
  item: Omit<InventoryItem, 'rowIndex' | 'stockTotal' | 'lastUpdated' | 'updatedBy'>,
  createdBy: string
): Promise<void> {
  const sheets = await getSheetsClient()
  const now = new Date().toISOString()
  const total = item.stockNew + item.stockUsed

  await sheets.spreadsheets.values.append({
    spreadsheetId: INVENTORY_SPREADSHEET_ID,
    range: 'Inventory!A:M',
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values: [[
        item.itemId, item.category, item.itemName, item.description,
        item.link, item.stockNew, item.stockUsed, total,
        item.unit, item.location, item.minThreshold,
        now, createdBy,
      ]],
    },
  })
}

export async function updateInventoryItem(
  rowIndex: number,
  item: Partial<Omit<InventoryItem, 'rowIndex' | 'stockTotal' | 'lastUpdated' | 'updatedBy'>>,
  updatedBy: string
): Promise<void> {
  const sheets = await getSheetsClient()
  const existing = await getInventoryItems()
  const current = existing.find((i) => i.rowIndex === rowIndex)
  if (!current) throw new Error('Item not found')

  const now = new Date().toISOString()
  const stockNew = item.stockNew ?? current.stockNew
  const stockUsed = item.stockUsed ?? current.stockUsed
  const total = stockNew + stockUsed

  await sheets.spreadsheets.values.update({
    spreadsheetId: INVENTORY_SPREADSHEET_ID,
    range: `Inventory!A${rowIndex}:M${rowIndex}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values: [[
        item.itemId ?? current.itemId,
        item.category ?? current.category,
        item.itemName ?? current.itemName,
        item.description ?? current.description,
        item.link ?? current.link,
        stockNew, stockUsed, total,
        item.unit ?? current.unit,
        item.location ?? current.location,
        item.minThreshold ?? current.minThreshold,
        now, updatedBy,
      ]],
    },
  })
}

// ─── Audit Log Sheet ──────────────────────────────────────────────────────────
// Columns: A=Timestamp, B=User Email, C=Action, D=Target ID,
//          E=Field Changed, F=Old Value, G=New Value, H=Notes

export async function appendAuditLog(entry: Omit<AuditEntry, 'timestamp'>): Promise<void> {
  const sheets = await getSheetsClient()
  const now = new Date().toISOString()

  await sheets.spreadsheets.values.append({
    spreadsheetId: ORDERS_SPREADSHEET_ID,
    range: 'Audit Log!A:H',
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values: [[
        now, entry.userEmail, entry.action, entry.targetId,
        entry.fieldChanged, entry.oldValue, entry.newValue, entry.notes,
      ]],
    },
  })
}

export async function getAuditLog(targetId?: string): Promise<AuditEntry[]> {
  const sheets = await getSheetsClient()
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: ORDERS_SPREADSHEET_ID,
    range: 'Audit Log!A2:H',
  })
  const rows = (response.data.values ?? []) as string[][]
  const entries: AuditEntry[] = rows.map((row) => ({
    timestamp: row[0] ?? '',
    userEmail: row[1] ?? '',
    action: row[2] ?? '',
    targetId: row[3] ?? '',
    fieldChanged: row[4] ?? '',
    oldValue: row[5] ?? '',
    newValue: row[6] ?? '',
    notes: row[7] ?? '',
  }))
  if (targetId) return entries.filter((e) => e.targetId === targetId)
  return entries.reverse() // most recent first
}

// ─── Users Sheet ──────────────────────────────────────────────────────────────
// Columns: A=Email, B=Name, C=Role (admin/engineer)

export async function getUserRole(email: string): Promise<'admin' | 'engineer'> {
  const sheets = await getSheetsClient()
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: ORDERS_SPREADSHEET_ID,
    range: 'Users!A2:C',
  })
  const rows = (response.data.values ?? []) as string[][]
  const user = rows.find((row) => row[0]?.toLowerCase() === email.toLowerCase())
  if (user && user[2]?.toLowerCase() === 'admin') return 'admin'
  return 'engineer'
}

// ─── Invoice Learning Sheet ───────────────────────────────────────────────────
// Columns: A=Vendor, B=Invoice Code, C=Invoice Name, D=Matched SKU,
//          E=Product Link, F=Confidence, G=Approved By, H=Date, I=Notes

export interface InvoiceLearningEntry {
  vendor: string
  invoiceCode: string
  invoiceName: string
  matchedSku: string
  productLink: string
  confidence: 'exact' | 'high' | 'medium' | 'manual'
  approvedBy: string
  date: string
  notes: string
}

export async function getInvoiceLearning(): Promise<InvoiceLearningEntry[]> {
  const sheets = await getSheetsClient()
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: INVENTORY_SPREADSHEET_ID,
    range: 'Invoice Learning!A2:I',
  })
  const rows = (response.data.values ?? []) as string[][]
  return rows.map((row) => ({
    vendor: row[0] ?? '',
    invoiceCode: row[1] ?? '',
    invoiceName: row[2] ?? '',
    matchedSku: row[3] ?? '',
    productLink: row[4] ?? '',
    confidence: (row[5] as InvoiceLearningEntry['confidence']) ?? 'medium',
    approvedBy: row[6] ?? '',
    date: row[7] ?? '',
    notes: row[8] ?? '',
  }))
}

// ─── Purchase Requests Sheet ──────────────────────────────────────────────────
// Columns: A=Timestamp, B=Email, C=Item(s), D=Reason/Short Description,
//          E=Quantity, F=Vendor Name, G=Product link(s)/Cart Link,
//          H=Quotation/Cart(Excel), I=Discussed With, J=POD,
//          K=Additional Notes, L=PR ID, M=Status, N=Approved By, O=Approval Date

function detectLinkType(link: string): LinkType {
  if (!link?.trim()) return 'none'
  const l = link.toLowerCase()
  if (l.includes('docs.google.com/spreadsheets') || l.endsWith('.xlsx') || l.endsWith('.xls')) return 'sheet'
  if (l.includes('/cart') || l.includes('cart/') || l.includes('checkout')) return 'cart'
  return 'product'
}

// Strip _1, _2 suffixes → base PR ID
function basePrId(prId: string): string {
  return prId.replace(/_\d+$/, '')
}

// Is this a sub-row (e.g. PR-123_1)?
function isSubRow(prId: string): boolean {
  return /_\d+$/.test(prId)
}

export async function getPurchaseRequests(): Promise<PurchaseRequest[]> {
  const sheets = await getSheetsClient()

  const [prResponse, approvedDetails] = await Promise.all([
    sheets.spreadsheets.values.get({
      spreadsheetId: ORDERS_SPREADSHEET_ID,
      range: 'Purchase Requests!A2:O',
    }),
    getApprovedPRDetails(),
  ])

  const rows = (prResponse.data.values ?? []) as string[][]
  const prMap = new Map<string, PurchaseRequest>()

  for (const row of rows) {
    const rawId = row[11]?.trim() ?? ''
    if (!rawId) continue

    const base = basePrId(rawId)
    const sub  = isSubRow(rawId)

    const productLink    = row[6] ?? ''
    const quotationLink  = row[7] ?? ''
    const vendorName     = row[5] ?? ''
    const amount         = row[4] ?? '' // for sub-rows, quantity col often holds amount

    // ── Create base PR entry on first encounter ──
    if (!prMap.has(base)) {
      const approved = approvedDetails.get(base)
        ?? approvedDetails.get(rawId) // fallback: some sheets use raw id

      prMap.set(base, {
        prId: base,
        email: (row[1] ?? '').toLowerCase(),
        submittedAt: row[0] ?? '',
        discussedWith: row[8] ?? '',
        pod: row[9] ?? '',
        status: row[12]?.trim() || 'Approved',
        approvedBy: row[13] ?? '',
        approvalDate: row[14] ?? '',
        items: [],
        vendorPayments: [],
        ...(approved && {
          pic: approved.pic,
          isImport: approved.isImport,
          paymentStatus: approved.paymentStatus,
          customDuty: approved.customDuty,
          boe: approved.boe,
          trackingNumber: approved.trackingNumber,
          mailThread: approved.mailThread,
          amount: approved.amount,
          utr1: approved.utr1,
          amount1: approved.amount1,
          utr2: approved.utr2,
          amount2: approved.amount2,
        }),
      })
    }

    const pr = prMap.get(base)!

    if (sub) {
      // Sub-rows (_1, _2): represent a separate vendor payment for the same PR.
      // Don't add duplicate items — just record the vendor + amount.
      if (vendorName || amount) {
        pr.vendorPayments = pr.vendorPayments ?? []
        // Avoid duplicates
        const alreadyHas = pr.vendorPayments.some(
          p => p.vendor === vendorName && p.amount === amount
        )
        if (!alreadyHas) {
          pr.vendorPayments.push({ vendor: vendorName, amount })
        }
      }

      // Also pick up status/approved details from sub-row sheets if richer
      const approvedSub = approvedDetails.get(rawId)
      if (approvedSub) {
        if (!pr.trackingNumber && approvedSub.trackingNumber) pr.trackingNumber = approvedSub.trackingNumber
        if (!pr.mailThread    && approvedSub.mailThread)     pr.mailThread     = approvedSub.mailThread
        if (!pr.boe           && approvedSub.boe)            pr.boe            = approvedSub.boe
      }
    } else {
      // Base row: add items normally
      pr.items.push({
        itemName: row[2] ?? '',
        quantity: row[4] ?? '',
        vendorName,
        productLink,
        quotationLink,
        reason: row[3] ?? '',
        notes: row[10] ?? '',
        linkType: detectLinkType(productLink || quotationLink),
      })

      // Add base vendor as first vendorPayment entry if amount present
      if (vendorName && pr.vendorPayments?.length === 0) {
        // will be populated from Approved PR sheet via amount field
      }
    }
  }

  // Most recent first
  return Array.from(prMap.values()).reverse()
}

// ─── Approved PR Sheet ────────────────────────────────────────────────────────
// Columns (0-indexed after reading A2:V):
// 0=Timestamp, 1=PR ID, 2=Email, 3=Item(s), 4=Reason, 5=Quantity,
// 6=Vendor Name, 7=Product Link, 8=Quotation Link, 9=POD,
// 10=PIC, 11=Import, 12=Payment Status, 13=Custom Duty, 14=BOE,
// 15=Tracking Number, 16=Mail Thread, 17=Amount (ACTUAL TO BE PAID),
// 18=UTR 1, 19=Amount 1, 20=UTR 2, 21=Amount 2

export interface ApprovedPRDetails {
  pic: string
  isImport: boolean
  paymentStatus: string
  customDuty: string
  boe: string
  trackingNumber: string
  mailThread: string   // full Gmail thread URL e.g. https://mail.google.com/mail/u/0/#all/<threadId>
  amount: string
  utr1: string
  amount1: string
  utr2: string
  amount2: string
}

export async function getApprovedPRDetails(): Promise<Map<string, ApprovedPRDetails>> {
  const sheets = await getSheetsClient()
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: ORDERS_SPREADSHEET_ID,
    range: 'Approved PR!A2:V',
  })
  const rows = (response.data.values ?? []) as string[][]
  const map = new Map<string, ApprovedPRDetails>()

  for (const row of rows) {
    const prId = row[1]?.trim()
    if (!prId || map.has(prId)) continue

    map.set(prId, {
      pic: row[10] ?? '',
      isImport: row[11]?.toLowerCase() === 'yes',
      paymentStatus: row[12] ?? '',
      customDuty: row[13] ?? '',
      boe: row[14] ?? '',
      trackingNumber: row[15] ?? '',
      mailThread: row[16] ?? '',
      amount: row[17] ?? '',
      utr1: row[18] ?? '',
      amount1: row[19] ?? '',
      utr2: row[20] ?? '',
      amount2: row[21] ?? '',
    })
  }

  return map
}

export async function appendInvoiceLearning(entries: InvoiceLearningEntry[]): Promise<void> {
  if (entries.length === 0) return
  const sheets = await getSheetsClient()
  await sheets.spreadsheets.values.append({
    spreadsheetId: INVENTORY_SPREADSHEET_ID,
    range: 'Invoice Learning!A:I',
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values: entries.map((e) => [
        e.vendor, e.invoiceCode, e.invoiceName, e.matchedSku,
        e.productLink, e.confidence, e.approvedBy, e.date, e.notes,
      ]),
    },
  })
}
