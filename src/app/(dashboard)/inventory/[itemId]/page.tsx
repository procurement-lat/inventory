import { notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getCachedInventory } from '@/lib/sheets-cache'
import { getAuditLog } from '@/lib/google-sheets'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AdjustQuantityDialog } from '@/components/inventory/adjust-quantity-dialog'
import { MapPin, ExternalLink, Package } from 'lucide-react'
import Link from 'next/link'

export const revalidate = 0

export default async function InventoryItemPage({
  params,
}: {
  params: { itemId: string }
}) {
  const [items, session] = await Promise.all([
    getCachedInventory(),
    getServerSession(authOptions),
  ])

  const item = items.find((i) => i.itemId === params.itemId)
  if (!item) notFound()

  const auditEntries = await getAuditLog(params.itemId)
  const isAdmin = session?.user?.role === 'admin'

  const isLow = item.minThreshold > 0 && item.stockTotal <= item.minThreshold
  const isEmpty = item.stockTotal === 0

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/inventory" className="hover:underline">Inventory</Link>
        <span>/</span>
        <span className="text-foreground font-medium">{item.itemName}</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold">{item.itemName}</h1>
            <Badge variant="outline">{item.category}</Badge>
          </div>
          <p className="text-sm font-mono text-muted-foreground mt-1">{item.itemId}</p>
          {item.description && (
            <p className="text-sm text-muted-foreground mt-2">{item.description}</p>
          )}
        </div>
        <AdjustQuantityDialog item={item} />
      </div>

      {/* Stock + Location cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">New</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-2xl font-bold">{item.stockNew}</p>
            <p className="text-xs text-muted-foreground">{item.unit}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Used</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-2xl font-bold">{item.stockUsed}</p>
            <p className="text-xs text-muted-foreground">{item.unit}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className={`text-2xl font-bold ${isEmpty ? 'text-destructive' : isLow ? 'text-orange-500' : ''}`}>
              {item.stockTotal}
            </p>
            {isLow && !isEmpty && <p className="text-xs text-orange-500">Low stock</p>}
            {isEmpty && <p className="text-xs text-destructive">Out of stock</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Location</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-2xl font-bold flex items-center gap-1">
              <MapPin className="h-5 w-5 text-muted-foreground" />
              {item.location || '—'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Details */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          {item.link && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Product link</span>
              <a
                href={item.link}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-sm text-primary hover:underline"
              >
                Open <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
          {item.minThreshold > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Low stock threshold</span>
              <span className="text-sm font-medium">{item.minThreshold} {item.unit}</span>
            </div>
          )}
          {item.lastUpdated && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Last updated</span>
              <span className="text-sm">
                {new Date(item.lastUpdated).toLocaleString()} by {item.updatedBy}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Audit log (admin only) */}
      {isAdmin && auditEntries.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-muted-foreground" />
            <h2 className="font-semibold">Change History</h2>
          </div>
          <div className="rounded-md border bg-white divide-y">
            {auditEntries.slice(0, 20).map((entry, i) => (
              <div key={i} className="px-4 py-3 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm">
                    <span className="font-medium">{entry.userEmail}</span>
                    {' — '}
                    <span className="text-muted-foreground">{entry.action.replace(/_/g, ' ').toLowerCase()}</span>
                    {entry.fieldChanged && (
                      <span className="text-muted-foreground">
                        {' '}({entry.fieldChanged}: {entry.oldValue} → {entry.newValue})
                      </span>
                    )}
                  </p>
                  {entry.notes && <p className="text-xs text-muted-foreground mt-0.5">&ldquo;{entry.notes}&rdquo;</p>}
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {new Date(entry.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
