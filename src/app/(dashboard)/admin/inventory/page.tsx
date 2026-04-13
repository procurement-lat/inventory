import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { getCachedInventory } from '@/lib/sheets-cache'
import { AdminInventoryTable } from '@/components/inventory/admin-inventory-table'

export const revalidate = 0

export default async function AdminInventoryPage() {
  const session = await getServerSession(authOptions)
  if (session?.user?.role !== 'admin') redirect('/inventory')

  const items = await getCachedInventory()
  const categories = Array.from(new Set(items.map((i) => i.category).filter(Boolean))).sort()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Manage Inventory</h1>
        <p className="text-muted-foreground text-sm mt-1">Add, edit, and manage storeroom items</p>
      </div>
      <AdminInventoryTable items={items} categories={categories} />
    </div>
  )
}
