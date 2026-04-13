import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { getCachedPurchaseRequests, getCachedInventory } from '@/lib/sheets-cache'
import { PurchaseRequest } from '@/types/orders'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ShoppingCart, CheckCircle, Package, AlertTriangle, Clock, XCircle } from 'lucide-react'
import Link from 'next/link'

function formatDate(ts: string) {
  if (!ts) return '—'
  const d = new Date(ts)
  return isNaN(d.getTime()) ? ts : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function statusColor(status: string): string {
  const s = status?.toLowerCase()
  if (s?.includes('deliver')) return 'bg-green-100 text-green-800'
  if (s?.includes('cancel')) return 'bg-red-100 text-red-800'
  if (s?.includes('paid')) return 'bg-blue-100 text-blue-800'
  return 'bg-yellow-100 text-yellow-800' // approved / auto-approved / default
}

function normalizeStatus(status: string) {
  const s = status?.toLowerCase()
  if (s?.includes('deliver')) return 'Delivered'
  if (s?.includes('cancel')) return 'Cancelled'
  if (s?.includes('paid')) return 'Paid'
  if (s?.includes('auto')) return 'Auto-Approved'
  return 'Approved'
}

// ─── Engineer Dashboard ───────────────────────────────────────────────────────

function EngineerDashboard({ prs, name }: { prs: PurchaseRequest[]; name: string }) {
  const total = prs.length
  const delivered = prs.filter((p) => p.status?.toLowerCase().includes('deliver')).length
  const cancelled = prs.filter((p) => p.status?.toLowerCase().includes('cancel')).length
  const active = total - delivered - cancelled
  const recent = prs.slice(0, 5)

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Welcome back, {name}</h1>

      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">My Requests</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{total}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active</CardTitle>
            <Clock className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{active}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Delivered</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{delivered}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex items-center justify-between flex-row">
          <CardTitle className="text-base">Recent Requests</CardTitle>
          <Link href="/orders" className="text-sm text-primary hover:underline">
            View all →
          </Link>
        </CardHeader>
        <CardContent className="space-y-3">
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">No purchase requests yet.</p>
          ) : (
            recent.map((pr) => (
              <div key={pr.prId} className="flex items-center justify-between py-2 border-b last:border-0">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{pr.prId}</p>
                  <p className="text-xs text-muted-foreground">
                    {pr.items.length} item{pr.items.length !== 1 ? 's' : ''} · {pr.pod} · {formatDate(pr.submittedAt)}
                  </p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor(pr.status)}`}>
                  {normalizeStatus(pr.status)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Admin Dashboard ──────────────────────────────────────────────────────────

function AdminDashboard({
  allPrs,
  name,
  lowStockCount,
}: {
  allPrs: PurchaseRequest[]
  name: string
  lowStockCount: number
}) {
  const total = allPrs.length
  const delivered = allPrs.filter((p) => p.status?.toLowerCase().includes('deliver')).length
  const cancelled = allPrs.filter((p) => p.status?.toLowerCase().includes('cancel')).length
  const active = total - delivered - cancelled
  const recent = allPrs.slice(0, 8)

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Welcome back, {name}</h1>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total PRs</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{total}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active</CardTitle>
            <Clock className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{active}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Delivered</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{delivered}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Low Stock</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{lowStockCount}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader className="flex items-center justify-between flex-row">
            <CardTitle className="text-base">Recent Purchase Requests</CardTitle>
            <Link href="/orders" className="text-sm text-primary hover:underline">
              View all →
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {recent.length === 0 ? (
              <p className="text-sm text-muted-foreground">No purchase requests.</p>
            ) : (
              recent.map((pr) => (
                <div key={pr.prId} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">{pr.prId}</p>
                    <p className="text-xs text-muted-foreground">
                      {pr.email.split('@')[0]} · {pr.items.length} item{pr.items.length !== 1 ? 's' : ''} · {formatDate(pr.submittedAt)}
                    </p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor(pr.status)}`}>
                    {normalizeStatus(pr.status)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">PRs by POD</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(() => {
              const podMap = new Map<string, number>()
              for (const pr of allPrs) {
                const pod = pr.pod || 'Unknown'
                podMap.set(pod, (podMap.get(pod) ?? 0) + 1)
              }
              return Array.from(podMap.entries())
                .sort((a, b) => b[1] - a[1])
                .map(([pod, count]) => (
                  <div key={pod} className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">{pod}</span>
                    <Badge variant="secondary">{count}</Badge>
                  </div>
                ))
            })()}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  if (session?.user?.role !== 'admin') redirect('/inventory')
  const email = session?.user?.email ?? ''
  const name = session?.user?.name?.split(' ')[0] ?? 'there'
  const isAdmin = session?.user?.role === 'admin'

  const [allPrs, inventory] = await Promise.all([
    getCachedPurchaseRequests(),
    getCachedInventory(),
  ])

  const myPrs = allPrs.filter((pr) => pr.email === email.toLowerCase())
  const lowStockCount = inventory.filter((i) => i.stockTotal <= i.minThreshold).length

  if (isAdmin) {
    return <AdminDashboard allPrs={allPrs} name={name} lowStockCount={lowStockCount} />
  }

  return <EngineerDashboard prs={myPrs} name={name} />
}
