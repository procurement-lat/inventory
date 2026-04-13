import { getCachedInventory } from '@/lib/sheets-cache'
import { InventoryTable } from '@/components/inventory/inventory-table'

export const revalidate = 0

export default async function InventoryPage() {
  const items = await getCachedInventory()

  const categories = Array.from(new Set(items.map((i) => i.category).filter(Boolean))).sort()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Inventory</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Browse storeroom items, check availability and rack location
        </p>
      </div>
      <InventoryTable items={items} categories={categories} />
    </div>
  )
}
