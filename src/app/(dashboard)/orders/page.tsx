import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { getCachedPurchaseRequests } from '@/lib/sheets-cache'
import { OrdersClient } from '@/components/orders/orders-client'

export default async function OrdersPage() {
  const session = await getServerSession(authOptions)
  if (session?.user?.role !== 'admin') redirect('/inventory')
  const email = session?.user?.email ?? ''
  const isAdmin = true

  const prs = await getCachedPurchaseRequests()

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Purchase Requests</h1>
      <OrdersClient initialData={prs} userEmail={email} isAdmin={isAdmin} />
    </div>
  )
}
