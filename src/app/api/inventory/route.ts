import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getCachedInventory, invalidateInventoryCache } from '@/lib/sheets-cache'
import { addInventoryItem } from '@/lib/google-sheets'
import { z } from 'zod'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const items = await getCachedInventory()
  return NextResponse.json(items)
}

const createSchema = z.object({
  itemId: z.string().min(1),
  category: z.string().min(1),
  itemName: z.string().min(1),
  description: z.string().default(''),
  link: z.string().default(''),
  stockNew: z.number().int().min(0).default(0),
  stockUsed: z.number().int().min(0).default(0),
  unit: z.string().default('Nos'),
  location: z.string().min(1),
  minThreshold: z.number().int().min(0).default(0),
})

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await request.json()
  const parsed = createSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  await addInventoryItem(parsed.data, session.user.email!)
  invalidateInventoryCache()

  return NextResponse.json({ success: true }, { status: 201 })
}
