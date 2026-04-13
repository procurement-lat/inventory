'use client'

import { PurchaseRequest } from '@/types/orders'
import {
  ExternalLink, FileSpreadsheet, ShoppingCart,
  Truck, Mail, Globe, CheckCircle2, Clock, IndianRupee,
} from 'lucide-react'

function formatDateTime(ts: string) {
  if (!ts) return '—'
  const d = new Date(ts)
  if (isNaN(d.getTime())) return ts
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    + ' · '
    + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
}

function statusBadge(status: string) {
  const s = status?.toLowerCase()
  if (s?.includes('deliver')) return 'bg-green-100 text-green-700'
  if (s?.includes('cancel'))  return 'bg-red-100 text-red-700'
  if (s?.includes('paid'))    return 'bg-blue-100 text-blue-700'
  return 'bg-emerald-100 text-emerald-700'
}

function statusLabel(status: string) {
  const s = status?.toLowerCase()
  if (s?.includes('deliver')) return 'Delivered'
  if (s?.includes('cancel'))  return 'Cancelled'
  if (s?.includes('paid'))    return 'Paid'
  return 'Approved'
}

function stripeColor(status: string) {
  const s = status?.toLowerCase()
  if (s?.includes('deliver')) return 'bg-green-500'
  if (s?.includes('cancel'))  return 'bg-red-400'
  if (s?.includes('paid'))    return 'bg-blue-500'
  return 'bg-emerald-500'
}

export function PRCard({ pr, showEmail = false }: { pr: PurchaseRequest; showEmail?: boolean }) {

  // Collect unique product/cart links across items
  const productLinksMap = new Map(
    pr.items
      .filter(i => i.productLink?.trim() && i.linkType !== 'sheet')
      .map(i => [i.productLink, i] as [string, typeof i])
  )
  const productLinks = Array.from(productLinksMap.values())

  const sheetLinksRaw = [
    ...pr.items.filter(i => i.quotationLink?.trim()).map(i => ({ href: i.quotationLink })),
    ...pr.items.filter(i => i.productLink?.trim() && i.linkType === 'sheet').map(i => ({ href: i.productLink })),
  ]
  const sheetLinksMap = new Map(sheetLinksRaw.map(l => [l.href, l] as [string, typeof l]))
  const sheetLinks = Array.from(sheetLinksMap.values())

  // Customs
  const hasCustoms = pr.isImport
  const customsCleared = pr.boe && pr.boe !== 'N/A'
  const customsDuty = pr.customDuty && pr.customDuty !== 'N/A' ? pr.customDuty : null

  return (
    <div className="rounded-xl border bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      <div className={`h-1 ${stripeColor(pr.status)}`} />

      <div className="divide-y">

        {/* ── ROW 1: PR ID | Date+Time | Approved by — POD ── */}
        <div className="grid grid-cols-3 divide-x text-sm">

          {/* PR ID + status */}
          <div className="px-4 py-3 flex items-center gap-2">
            <span className="font-mono font-bold text-gray-900">{pr.prId}</span>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadge(pr.status)}`}>
              {statusLabel(pr.status)}
            </span>
            {pr.paymentStatus && pr.paymentStatus !== 'N/A' && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                {pr.paymentStatus}
              </span>
            )}
          </div>

          {/* Date + Time */}
          <div className="px-4 py-3 flex items-center">
            <span className="text-xs text-muted-foreground">{formatDateTime(pr.submittedAt)}</span>
          </div>

          {/* Approved by — POD */}
          <div className="px-4 py-3 flex items-center gap-1.5 flex-wrap">
            {pr.discussedWith && (
              <span className="text-xs font-medium text-gray-900">
                Approved by: <span className="font-semibold">{pr.discussedWith}</span>
              </span>
            )}
            {pr.discussedWith && pr.pod && (
              <span className="text-xs text-muted-foreground">—</span>
            )}
            {pr.pod && (
              <span className="text-xs font-medium text-gray-700">{pr.pod}</span>
            )}
            {showEmail && pr.email && (
              <span className="text-xs text-muted-foreground ml-auto">
                {pr.email.split('@')[0].split('.').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
              </span>
            )}
          </div>
        </div>

        {/* ── ROW 2: What | Why | Link+Qty | Import+Customs | Tracking ── */}
        <div className="grid grid-cols-5 divide-x text-sm">

          {/* What — item names */}
          <div className="px-4 py-3 space-y-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">What</p>
            {pr.items.map((item, i) => (
              <p key={i} className="text-xs text-gray-900 leading-snug">
                {item.itemName}
              </p>
            ))}
          </div>

          {/* Why / Short description + vendor payments */}
          <div className="px-4 py-3 space-y-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Why</p>
            {Array.from(new Set(pr.items.map(i => i.reason).filter(Boolean))).map((r, i) => (
              <p key={i} className="text-xs text-gray-600 leading-snug">{r}</p>
            ))}

            {/* Multi-vendor payments (from _1, _2 sub-rows) */}
            {pr.vendorPayments && pr.vendorPayments.length > 0 && (
              <div className="mt-2 pt-2 border-t space-y-1">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Payment</p>
                {pr.vendorPayments.map((vp, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-xs">
                    <IndianRupee className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span className="font-medium text-gray-800">{vp.vendor}</span>
                    {vp.amount && <span className="text-muted-foreground">— {vp.amount}</span>}
                  </div>
                ))}
                {pr.amount && pr.amount !== 'N/A' && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-900 pt-1 border-t">
                    <IndianRupee className="h-3 w-3 shrink-0" />
                    Total: {pr.amount}
                  </div>
                )}
              </div>
            )}

            {/* Single amount (no sub-rows) */}
            {(!pr.vendorPayments || pr.vendorPayments.length === 0) && pr.amount && pr.amount !== 'N/A' && (
              <div className="flex items-center gap-1.5 text-xs mt-2 pt-2 border-t">
                <IndianRupee className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="font-medium text-gray-900">{pr.amount}</span>
              </div>
            )}
          </div>

          {/* Link + Qty */}
          <div className="px-4 py-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Link + Qty</p>
            <div className="space-y-2">
              {pr.items.map((item, i) => (
                <div key={i} className="flex items-center gap-2">
                  {item.quantity && (
                    <span className="text-xs font-bold text-gray-700 bg-gray-100 px-1.5 py-0.5 rounded shrink-0">
                      ×{item.quantity}
                    </span>
                  )}
                  {item.productLink ? (
                    <a href={item.productLink} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline truncate">
                      {item.linkType === 'cart'
                        ? <><ShoppingCart className="h-3 w-3 shrink-0" /> Cart</>
                        : item.linkType === 'sheet'
                        ? <><FileSpreadsheet className="h-3 w-3 shrink-0" /> Sheet</>
                        : <><ExternalLink className="h-3 w-3 shrink-0" /> Product</>}
                    </a>
                  ) : item.quotationLink ? (
                    <a href={item.quotationLink} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                      <FileSpreadsheet className="h-3 w-3 shrink-0" /> Quotation
                    </a>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                  {item.quotationLink && item.productLink && (
                    <a href={item.quotationLink} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                      <FileSpreadsheet className="h-3 w-3 shrink-0" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Import + Customs */}
          <div className="px-4 py-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Import</p>
            {hasCustoms ? (
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-purple-700 bg-purple-50 px-2 py-1 rounded-lg">
                  <Globe className="h-3 w-3" /> Import
                </span>
                {customsCleared ? (
                  <div className="flex items-center gap-1 text-xs text-green-700">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Customs cleared</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-xs text-amber-700">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>Customs pending</span>
                  </div>
                )}
                {customsDuty && (
                  <p className="text-xs text-gray-600">Duty: {customsDuty}</p>
                )}
                {pr.boe && pr.boe !== 'N/A' && (
                  <p className="text-xs text-gray-500">BOE: {pr.boe}</p>
                )}
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">—</span>
            )}
          </div>

          {/* Tracking + action icons */}
          <div className="px-4 py-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Tracking</p>
            <div className="space-y-2">
              {pr.trackingNumber && pr.trackingNumber !== 'N/A' ? (
                <div className="flex items-center gap-1.5 text-xs font-mono text-green-700 bg-green-50 border border-green-200 px-2 py-1 rounded-lg">
                  <Truck className="h-3.5 w-3.5 shrink-0" />
                  {pr.trackingNumber}
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              )}

              {/* Icon buttons */}
              <div className="flex items-center gap-1.5 pt-1">
                {pr.mailThread && (
                  <a href={pr.mailThread} target="_blank" rel="noopener noreferrer"
                    title="Open Email Thread"
                    className="h-7 w-7 flex items-center justify-center rounded-lg border text-muted-foreground hover:text-blue-600 hover:border-blue-400 transition-colors">
                    <Mail className="h-3.5 w-3.5" />
                  </a>
                )}
                {productLinks.slice(0, 2).map((item, i) => (
                  <a key={i} href={item.productLink} target="_blank" rel="noopener noreferrer"
                    title="View Product"
                    className="h-7 w-7 flex items-center justify-center rounded-lg border text-muted-foreground hover:text-primary hover:border-primary transition-colors">
                    {item.linkType === 'cart'
                      ? <ShoppingCart className="h-3.5 w-3.5" />
                      : <ExternalLink className="h-3.5 w-3.5" />}
                  </a>
                ))}
                {sheetLinks.slice(0, 1).map((l, i) => (
                  <a key={i} href={l.href} target="_blank" rel="noopener noreferrer"
                    title="View Quotation Sheet"
                    className="h-7 w-7 flex items-center justify-center rounded-lg border text-muted-foreground hover:text-primary hover:border-primary transition-colors">
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                  </a>
                ))}
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
