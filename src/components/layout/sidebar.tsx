'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  ClipboardList,
  Settings,
  Boxes,
  FileText,
} from 'lucide-react'

const publicLinks = [
  { href: '/inventory', label: 'Inventory', icon: Package },
]

const adminLinks = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/orders', label: 'Purchase Requests', icon: ShoppingCart },
  { href: '/admin/orders', label: 'Manage Orders', icon: Settings },
  { href: '/admin/inventory', label: 'Manage Inventory', icon: Boxes },
  { href: '/admin/invoice', label: 'Process Invoice', icon: FileText },
  { href: '/audit-log', label: 'Audit Log', icon: ClipboardList },
]

export function Sidebar() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const isAdmin = session?.user?.role === 'admin'

  return (
    <aside className="w-60 shrink-0 border-r bg-white flex flex-col h-full">
      <div className="flex items-center gap-2 h-14 px-5 border-b">
        <Package className="h-5 w-5 text-primary" />
        <span className="font-semibold text-base">Inventory</span>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {/* Inventory — visible to everyone */}
        {publicLinks.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              pathname === href || pathname.startsWith(href + '/')
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        ))}

        {/* Everything else — admin only */}
        {isAdmin && (
          <>
            <div className="pt-3 pb-1 px-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Admin
              </p>
            </div>
            {adminLinks.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  pathname === href || pathname.startsWith(href + '/')
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </>
        )}
      </nav>
    </aside>
  )
}
