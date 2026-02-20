'use client'

import { useAuth } from '@/lib/auth-context'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { useState } from 'react'
import {
  Building2,
  Users,
  BarChart3,
  Settings,
  Database,
  Shield,
  Activity,
  FileText,
  Mail,
  Bell,
  UserCheck,
  MonitorSmartphone,
  Bug,
  ChevronDown,
  ChevronRight,
  Briefcase,
  FileCheck,
  Lock,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

interface NavigationGroup {
  titleKey: string
  icon: React.ComponentType<{ className?: string }>
  items: NavigationItem[]
}

interface NavigationItem {
  nameKey: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  roles: string[]
}

const navigationGroups: NavigationGroup[] = [
  {
    titleKey: 'admin.navigation.groups.overview',
    icon: BarChart3,
    items: [
      {
        nameKey: 'admin.navigation.dashboard',
        href: '/admin',
        icon: BarChart3,
        roles: ['SYSTEM_ADMIN', 'ADMIN'],
      },
    ],
  },
  {
    titleKey: 'admin.navigation.groups.organization',
    icon: Briefcase,
    items: [
      {
        nameKey: 'admin.navigation.tenants',
        href: '/admin/tenants',
        icon: Building2,
        roles: ['SYSTEM_ADMIN'],
      },
      {
        nameKey: 'admin.navigation.users',
        href: '/admin/users',
        icon: Users,
        roles: ['SYSTEM_ADMIN', 'ADMIN'],
      },
      {
        nameKey: 'admin.navigation.permissions',
        href: '/admin/permissions',
        icon: UserCheck,
        roles: ['SYSTEM_ADMIN', 'ADMIN'],
      },
    ],
  },
  {
    titleKey: 'admin.navigation.groups.reports',
    icon: FileCheck,
    items: [
      {
        nameKey: 'admin.navigation.scheduledReports',
        href: '/admin/reports',
        icon: FileText,
        roles: ['SYSTEM_ADMIN', 'ADMIN'],
      },
      {
        nameKey: 'admin.navigation.activityLog',
        href: '/admin/activity',
        icon: Activity,
        roles: ['SYSTEM_ADMIN', 'ADMIN'],
      },
    ],
  },
  {
    titleKey: 'admin.navigation.groups.configuration',
    icon: Settings,
    items: [
      {
        nameKey: 'admin.navigation.settings',
        href: '/admin/settings',
        icon: Settings,
        roles: ['SYSTEM_ADMIN', 'ADMIN'],
      },
    ],
  },
  {
    titleKey: 'admin.navigation.groups.security',
    icon: Lock,
    items: [
      {
        nameKey: 'admin.navigation.sessions',
        href: '/admin/sessions',
        icon: MonitorSmartphone,
        roles: ['SYSTEM_ADMIN', 'ADMIN'],
      },
    ],
  },
]

const systemItems = [
  {
    nameKey: 'admin.navigation.system.email',
    href: '/admin/system/email',
    icon: Mail,
    roles: ['SYSTEM_ADMIN'],
  },
  {
    nameKey: 'admin.navigation.system.notifications',
    href: '/admin/system/notifications',
    icon: Bell,
    roles: ['SYSTEM_ADMIN'],
  },
  {
    nameKey: 'admin.navigation.system.security',
    href: '/admin/system/security',
    icon: Shield,
    roles: ['SYSTEM_ADMIN'],
  },
  {
    nameKey: 'admin.navigation.system.debug',
    href: '/admin/system/debug',
    icon: Bug,
    roles: ['SYSTEM_ADMIN'],
  },
]

export function AdminSidebar() {
  const t = useTranslations()
  const { user } = useAuth()
  const pathname = usePathname()
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())

  if (!user) return null

  const toggleGroup = (groupTitle: string) => {
    setExpandedGroups((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(groupTitle)) {
        newSet.delete(groupTitle)
      } else {
        newSet.add(groupTitle)
      }
      return newSet
    })
  }

  const availableGroups = navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.roles.includes(user.role)),
    }))
    .filter((group) => group.items.length > 0)

  const availableSystemItems = systemItems.filter((item) => item.roles.includes(user.role))

  const activeGroupTitles = availableGroups
    .filter((group) => group.items.some((item) => pathname === item.href))
    .map((group) => group.titleKey)

  return (
    <div className="flex h-full w-64 flex-shrink-0 flex-col bg-white shadow-sm">
      <div className="flex-shrink-0 p-6">
        <div className="flex items-center space-x-2">
          <Shield className="h-8 w-8 text-blue-600" />
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{t('admin.console')}</h2>
            <p className="text-sm text-gray-500">
              {user.role === 'SYSTEM_ADMIN' ? t('admin.systemAdmin') : t('admin.tenantAdmin')}
            </p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto">
        <div className="px-3 pb-4">
          <div className="space-y-4">
            {availableGroups.map((group) => {
              const GroupIcon = group.icon
              const isExpanded =
                expandedGroups.has(group.titleKey) || activeGroupTitles.includes(group.titleKey)

              return (
                <div key={group.titleKey}>
                  <button
                    onClick={() => toggleGroup(group.titleKey)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900"
                  >
                    <div className="flex items-center">
                      <GroupIcon className="mr-3 h-5 w-5" />
                      {t(group.titleKey as Parameters<typeof t>[0])}
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>
                  {isExpanded && (
                    <div className="mt-1 ml-6 space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon
                        const isActive = pathname === item.href

                        return (
                          <Link
                            key={item.nameKey}
                            href={item.href}
                            className={cn(
                              'flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                              isActive
                                ? 'bg-blue-50 text-blue-700'
                                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            )}
                          >
                            <Icon className="mr-3 h-4 w-4" />
                            {t(item.nameKey as Parameters<typeof t>[0])}
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {availableSystemItems.length > 0 && (
            <>
              <div className="my-4 border-t border-gray-200" />
              <h3 className="mb-2 px-3 text-xs font-semibold tracking-wider text-gray-500 uppercase">
                {t('admin.navigation.system.title')}
              </h3>
              <div className="space-y-1">
                {availableSystemItems.map((item) => {
                  const Icon = item.icon
                  const isActive = pathname === item.href

                  return (
                    <Link
                      key={item.nameKey}
                      href={item.href}
                      className={cn(
                        'flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                      )}
                    >
                      <Icon className="mr-3 h-5 w-5" />
                      {t(item.nameKey as Parameters<typeof t>[0])}
                    </Link>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </nav>

      <div className="flex-shrink-0 border-t border-gray-200 p-6">
        <div className="rounded-lg bg-blue-50 p-4">
          <div className="flex items-center">
            <Database className="h-5 w-5 text-blue-600" />
            <div className="ml-3">
              <p className="text-sm font-medium text-blue-900">{t('admin.currentTenant')}</p>
              <p className="text-sm text-blue-700">{user.tenant.name}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
