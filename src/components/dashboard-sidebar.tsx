'use client'

import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '@/lib/auth-context'
import { useTranslations } from 'next-intl'
import { Link, usePathname } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import { BarChart3, Settings, Building2, User, ChevronDown, ChevronRight } from 'lucide-react'

interface NavigationItem {
  name: string
  href?: string
  icon: React.ComponentType<{ className?: string }>
  requiresRole?: string[]
  children?: NavigationItem[]
}

type TranslationFunction = (key: string, ...args: unknown[]) => string

const getNavigationItems = (tNav: TranslationFunction): NavigationItem[] => [
  {
    name: tNav('dashboard'),
    href: '/',
    icon: BarChart3,
  },
]

export function DashboardSidebar() {
  const tNav = useTranslations('navigation')
  const tCommon = useTranslations('common')
  const tDashboard = useTranslations('dashboard')
  const tAccount = useTranslations('account')
  const { user } = useAuth()
  const pathname = usePathname()
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set())

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SYSTEM_ADMIN'
  const navigationItems = useMemo(() => getNavigationItems(tNav as TranslationFunction), [tNav])

  // Auto-expand parent menu when a child route is active
  useEffect(() => {
    const itemsToExpand = new Set<string>()
    navigationItems.forEach((item) => {
      if (item.children) {
        item.children.forEach((child) => {
          // Check if child has sub-children
          if (child.children) {
            const hasActiveSubchild = child.children.some(
              (subchild) => subchild.href && pathname.startsWith(subchild.href)
            )
            if (hasActiveSubchild) {
              itemsToExpand.add(item.name)
              itemsToExpand.add(`${item.name}-${child.name}`)
            }
          } else if (child.href && pathname.startsWith(child.href)) {
            itemsToExpand.add(item.name)
          }
        })
      }
    })

    // Only update state if there are items to expand
    if (itemsToExpand.size > 0) {
      setExpandedItems((prev) => {
        const newSet = new Set(prev)
        itemsToExpand.forEach((item) => newSet.add(item))
        return newSet
      })
    }
  }, [pathname, navigationItems])

  if (!user) return null

  const availableItems = navigationItems
    .filter((item) => {
      if (item.requiresRole) {
        return item.requiresRole.includes(user.role)
      }
      return true
    })
    .map((item) => {
      return item
    })

  return (
    <div className="flex h-full w-64 flex-shrink-0 flex-col border-r border-gray-200 bg-white">
      <div className="flex-shrink-0 p-6">
        <div className="flex items-center space-x-2">
          <Building2 className="h-8 w-8 text-blue-600" />
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{tNav('appName')}</h2>
            <p className="text-sm text-gray-500">{user.tenant?.name || tCommon('loading')}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-x-hidden overflow-y-auto px-3 pb-4">
        <div className="space-y-1">
          {availableItems.map((item) => {
            const Icon = item.icon
            const isExpanded = expandedItems.has(item.name)
            const hasActiveChild = item.children?.some((child) => {
              if (child.href && pathname.startsWith(child.href)) {
                return true
              }
              if (child.children) {
                return child.children.some(
                  (subchild) => subchild.href && pathname.startsWith(subchild.href)
                )
              }
              return false
            })
            const isActive = item.href
              ? item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href)
              : hasActiveChild

            if (item.children) {
              return (
                <div key={item.name}>
                  <button
                    onClick={() => {
                      const newExpanded = new Set(expandedItems)
                      if (isExpanded) {
                        newExpanded.delete(item.name)
                      } else {
                        newExpanded.add(item.name)
                      }
                      setExpandedItems(newExpanded)
                    }}
                    className={cn(
                      'flex w-full items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                    )}
                  >
                    <Icon className="mr-3 h-5 w-5" />
                    <span className="flex-1 text-left">{item.name}</span>
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>
                  {isExpanded && (
                    <div className="mt-1 ml-6 space-y-1">
                      {item.children.map((child) => {
                        const ChildIcon = child.icon
                        const childIsExpanded = expandedItems.has(`${item.name}-${child.name}`)
                        const childHasActiveChild = child.children?.some(
                          (subchild) => subchild.href && pathname.startsWith(subchild.href)
                        )
                        const childIsActive = child.href
                          ? pathname.startsWith(child.href)
                          : childHasActiveChild

                        // If child has children, render as expandable
                        if (child.children) {
                          return (
                            <div key={child.name}>
                              <button
                                onClick={() => {
                                  const key = `${item.name}-${child.name}`
                                  const newExpanded = new Set(expandedItems)
                                  if (childIsExpanded) {
                                    newExpanded.delete(key)
                                  } else {
                                    newExpanded.add(key)
                                  }
                                  setExpandedItems(newExpanded)
                                }}
                                className={cn(
                                  'flex w-full items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                                  childIsActive
                                    ? 'bg-blue-50 text-blue-700'
                                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                )}
                              >
                                <ChildIcon className="mr-3 h-4 w-4" />
                                <span className="flex-1 text-left">{child.name}</span>
                                {childIsExpanded ? (
                                  <ChevronDown className="h-4 w-4" />
                                ) : (
                                  <ChevronRight className="h-4 w-4" />
                                )}
                              </button>
                              {childIsExpanded && (
                                <div className="mt-1 ml-6 space-y-1">
                                  {child.children.map((subchild) => {
                                    const SubchildIcon = subchild.icon
                                    const subchildIsActive =
                                      subchild.href && pathname.startsWith(subchild.href)
                                    return (
                                      <Link
                                        key={subchild.name}
                                        href={subchild.href!}
                                        className={cn(
                                          'flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                                          subchildIsActive
                                            ? 'bg-blue-50 text-blue-700'
                                            : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
                                        )}
                                      >
                                        <SubchildIcon className="mr-3 h-4 w-4" />
                                        {subchild.name}
                                      </Link>
                                    )
                                  })}
                                </div>
                              )}
                            </div>
                          )
                        }

                        // Regular child without sub-children
                        return (
                          <Link
                            key={child.name}
                            href={child.href!}
                            className={cn(
                              'flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                              childIsActive
                                ? 'bg-blue-50 text-blue-700'
                                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            )}
                          >
                            <ChildIcon className="mr-3 h-4 w-4" />
                            {child.name}
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            }

            return (
              <Link
                key={item.name}
                href={item.href!}
                className={cn(
                  'flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                )}
              >
                <Icon className="mr-3 h-5 w-5" />
                {item.name}
              </Link>
            )
          })}
        </div>

        {isAdmin && (
          <>
            <div className="my-4 border-t border-gray-200" />
            <Link
              href="/admin"
              className={cn(
                'flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                pathname.startsWith('/admin')
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
              )}
            >
              <Settings className="mr-3 h-5 w-5" />
              {tNav('adminConsole')}
            </Link>
          </>
        )}
      </nav>

      <div className="flex-shrink-0 border-t border-gray-200 p-3">
        <Link
          href="/account"
          className={cn(
            'flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            pathname === '/account'
              ? 'bg-blue-50 text-blue-700'
              : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
          )}
        >
          <User className="mr-3 h-5 w-5" />
          {tAccount('title')}
        </Link>
      </div>

      <div className="flex-shrink-0 border-t border-gray-200 p-6">
        <div className="rounded-lg bg-gray-50 p-4">
          <p className="mb-1 text-xs font-medium tracking-wider text-gray-500 uppercase">
            {tDashboard('sidebar.loggedInAs')}
          </p>
          <p className="text-sm font-medium text-gray-900">{user.email}</p>
          <p className="mt-1 text-xs text-gray-500">
            {tDashboard('sidebar.role')}: {user.role.replace('_', ' ')}
          </p>
          {user.permissions && user.permissions.length > 0 && (
            <p className="mt-1 text-xs text-gray-500">
              {tDashboard('sidebar.permissions')}: {user.permissions.length}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
