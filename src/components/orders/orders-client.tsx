'use client'

import { useState, useMemo } from 'react'
import useSWR from 'swr'
import { PurchaseRequest } from '@/types/orders'
import { PRCard } from './pr-card'
import { Input } from '@/components/ui/input'
import { Search, ShoppingCart, CheckCircle2, Clock, XCircle } from 'lucide-react'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

const POD_OPTIONS = ['All', 'Hybrid Powertrain', 'USTOL', 'GTE', 'Structures / Composites', 'PNA / Defence', 'Other']
const STATUS_OPTIONS = ['All', 'Approved', 'Delivered', 'Cancelled', 'Paid']

interface Props {
  initialData: PurchaseRequest[]
  userEmail: string
  isAdmin: boolean
}

function StatCard({ label, value, icon, color }: {
  label: string; value: number; icon: React.ReactNode; color: string
}) {
  return (
    <div className={`flex items-center gap-3 rounded-xl border px-4 py-3 bg-white`}>
      <div className={`h-9 w-9 rounded-lg flex items-center justify-center ${color}`}>
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold leading-none">{value}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
      </div>
    </div>
  )
}

export function OrdersClient({ initialData, userEmail, isAdmin }: Props) {
  const [tab, setTab] = useState<'mine' | 'all'>('mine')
  const [search, setSearch] = useState('')
  const [podFilter, setPodFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')

  const { data: allPrs } = useSWR<PurchaseRequest[]>('/api/orders', fetcher, {
    fallbackData: initialData,
    refreshInterval: 120_000,
  })

  const prs = allPrs ?? initialData

  const myPrs = useMemo(
    () => prs.filter((pr) => pr.email === userEmail.toLowerCase()),
    [prs, userEmail]
  )

  const source = tab === 'mine' ? myPrs : prs

  // Stats for current tab source
  const stats = useMemo(() => {
    const total = source.length
    const delivered = source.filter(p => p.status?.toLowerCase().includes('deliver')).length
    const cancelled = source.filter(p => p.status?.toLowerCase().includes('cancel')).length
    const active = total - delivered - cancelled
    return { total, active, delivered, cancelled }
  }, [source])

  const filtered = useMemo(() => {
    return source
    .slice()
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    .filter((pr) => {
      if (podFilter !== 'All' && !pr.pod?.toLowerCase().includes(podFilter.toLowerCase())) return false
      if (statusFilter !== 'All') {
        const s = pr.status?.toLowerCase()
        if (statusFilter === 'Approved' && !s?.includes('approv')) return false
        if (statusFilter === 'Delivered' && !s?.includes('deliver')) return false
        if (statusFilter === 'Cancelled' && !s?.includes('cancel')) return false
        if (statusFilter === 'Paid' && !s?.includes('paid')) return false
      }
      if (search.trim()) {
        const q = search.toLowerCase()
        return (
          pr.prId?.toLowerCase().includes(q) ||
          pr.email?.toLowerCase().includes(q) ||
          pr.pod?.toLowerCase().includes(q) ||
          pr.items.some(i => i.itemName?.toLowerCase().includes(q) || i.vendorName?.toLowerCase().includes(q))
        )
      }
      return true
    })
  }, [source, search, podFilter, statusFilter])

  return (
    <div className="space-y-5">

      {/* Tabs */}
      <div className="flex border-b">
        {(['mine', 'all'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === t
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {t === 'mine' ? 'My PRs' : 'All PRs'}
            <span className="ml-2 text-xs bg-muted px-1.5 py-0.5 rounded-full">
              {t === 'mine' ? myPrs.length : prs.length}
            </span>
          </button>
        ))}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          label="Total"
          value={stats.total}
          icon={<ShoppingCart className="h-4 w-4 text-gray-600" />}
          color="bg-gray-100"
        />
        <StatCard
          label="Active"
          value={stats.active}
          icon={<Clock className="h-4 w-4 text-amber-600" />}
          color="bg-amber-50"
        />
        <StatCard
          label="Delivered"
          value={stats.delivered}
          icon={<CheckCircle2 className="h-4 w-4 text-green-600" />}
          color="bg-green-50"
        />
        <StatCard
          label="Cancelled"
          value={stats.cancelled}
          icon={<XCircle className="h-4 w-4 text-red-500" />}
          color="bg-red-50"
        />
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search PR ID, item, vendor…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-white"
          />
        </div>
        <select
          value={podFilter}
          onChange={(e) => setPodFilter(e.target.value)}
          className="text-sm border rounded-lg px-3 py-2 bg-white text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {POD_OPTIONS.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-sm border rounded-lg px-3 py-2 bg-white text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {/* PR list */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
            <ShoppingCart className="h-10 w-10 opacity-20" />
            <p className="text-sm">No purchase requests found</p>
          </div>
        ) : (
          filtered.map((pr) => (
            <PRCard key={pr.prId} pr={pr} showEmail={tab === 'all'} />
          ))
        )}
      </div>

      <p className="text-xs text-muted-foreground text-right">
        Showing {filtered.length} of {source.length} requests
      </p>
    </div>
  )
}
