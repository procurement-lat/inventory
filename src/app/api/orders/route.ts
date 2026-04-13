import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getCachedPurchaseRequests } from '@/lib/sheets-cache'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const prs = await getCachedPurchaseRequests()
  return NextResponse.json(prs)
}
