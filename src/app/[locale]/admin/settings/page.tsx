'use client'

import { useAuth } from '@/lib/auth-context'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import Link from 'next/link'
import {
  Shield,
  Key,
  Building2,
  Users,
  Settings2,
  ChevronRight,
  Lock,
  Bell,
  Mail,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

export default function SettingsPage() {
  const { user } = useAuth()
  const t = useTranslations()

  if (!user) return null

  const settingsSections = [
    {
      title: t('admin.settings.sections.authSecurity.title'),
      description: t('admin.settings.sections.authSecurity.description'),
      icon: Shield,
      items: [
        {
          name: t('admin.settings.sections.authSecurity.items.samlSSO.name'),
          description: t('admin.settings.sections.authSecurity.items.samlSSO.description'),
          href:
            user.role === 'SYSTEM_ADMIN'
              ? `/admin/tenants/${user.tenantId}/saml`
              : '/admin/settings/saml',
          icon: Lock,
          badge: 'SSO' as string | undefined,
          roles: ['SYSTEM_ADMIN', 'ADMIN'],
          disabled: false,
        },
        {
          name: t('admin.settings.sections.authSecurity.items.passwordPolicy.name'),
          description: t('admin.settings.sections.authSecurity.items.passwordPolicy.description'),
          href: '/admin/settings/password-policy',
          icon: Key,
          roles: ['SYSTEM_ADMIN', 'ADMIN'],
          disabled: true,
          badge: undefined,
        },
      ],
    },
    {
      title: t('admin.settings.sections.organization.title'),
      description: t('admin.settings.sections.organization.description'),
      icon: Building2,
      items: [
        {
          name: t('admin.settings.sections.organization.items.tenantInfo.name'),
          description: t('admin.settings.sections.organization.items.tenantInfo.description'),
          href: '/admin/settings/tenant',
          icon: Building2,
          roles: ['ADMIN'],
          disabled: true,
          badge: undefined,
        },
        {
          name: t('admin.settings.sections.organization.items.userManagement.name'),
          description: t('admin.settings.sections.organization.items.userManagement.description'),
          href: '/admin/users',
          icon: Users,
          roles: ['SYSTEM_ADMIN', 'ADMIN'],
          disabled: false,
          badge: undefined,
        },
      ],
    },
    {
      title: t('admin.settings.sections.integrations.title'),
      description: t('admin.settings.sections.integrations.description'),
      icon: Settings2,
      items: [
        {
          name: t('admin.settings.sections.integrations.items.emailConfig.name'),
          description: t('admin.settings.sections.integrations.items.emailConfig.description'),
          href: '/admin/settings/email',
          icon: Mail,
          roles: ['SYSTEM_ADMIN', 'ADMIN'],
          disabled: false,
          badge: undefined,
        },
        {
          name: t('admin.settings.sections.integrations.items.webhookNotifications.name'),
          description: t(
            'admin.settings.sections.integrations.items.webhookNotifications.description'
          ),
          href: '/admin/settings/webhooks',
          icon: Bell,
          roles: ['SYSTEM_ADMIN', 'ADMIN'],
          disabled: true,
          badge: undefined,
        },
      ],
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">{t('admin.settings.title')}</h2>
        <p className="text-gray-600">
          {t('admin.settings.description', {
            scope:
              user.role === 'SYSTEM_ADMIN'
                ? t('admin.settings.system')
                : t('admin.settings.tenant'),
          })}
        </p>
      </div>

      <div className="grid gap-6">
        {settingsSections.map((section) => {
          const availableItems = section.items.filter((item) => item.roles.includes(user.role))
          if (availableItems.length === 0) return null

          return (
            <Card key={section.title}>
              <CardHeader>
                <div className="flex items-center space-x-2">
                  <section.icon className="h-5 w-5 text-gray-600" />
                  <CardTitle className="text-lg">{section.title}</CardTitle>
                </div>
                <CardDescription>{section.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {availableItems.map((item) => {
                  const ItemIcon = item.icon
                  return (
                    <div
                      key={item.name}
                      className={`flex items-center justify-between rounded-lg border p-4 ${
                        item.disabled
                          ? 'cursor-not-allowed opacity-50'
                          : 'transition-colors hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-start space-x-3">
                        <ItemIcon className="mt-0.5 h-5 w-5 text-gray-600" />
                        <div>
                          <div className="flex items-center space-x-2">
                            <h3 className="text-sm font-medium text-gray-900">{item.name}</h3>
                            {item.badge && (
                              <Badge variant="secondary" className="text-xs">
                                {item.badge}
                              </Badge>
                            )}
                            {item.disabled && (
                              <Badge variant="outline" className="text-xs">
                                {t('common.comingSoon')}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-gray-500">{item.description}</p>
                        </div>
                      </div>
                      {!item.disabled && (
                        <Link href={item.href}>
                          <Button variant="ghost" size="sm">
                            {t('common.configure')}
                            <ChevronRight className="ml-2 h-4 w-4" />
                          </Button>
                        </Link>
                      )}
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
