'use client'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SessionsList } from '@/components/sessions-list'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/lib/auth-context'
import { useTranslations } from 'next-intl'

export default function AccountPage() {
  const { user } = useAuth()
  const t = useTranslations()

  return (
    <div className="container max-w-4xl py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{t('account.title')}</h1>
        <p className="text-muted-foreground">{t('account.description')}</p>
      </div>

      <Tabs defaultValue="profile" className="space-y-4">
        <TabsList>
          <TabsTrigger value="profile">{t('account.tabs.profile')}</TabsTrigger>
          <TabsTrigger value="sessions">{t('account.tabs.sessions')}</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t('account.profile.title')}</CardTitle>
              <CardDescription>{t('account.profile.description')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-muted-foreground text-sm font-medium">
                  {t('account.profile.email')}
                </label>
                <p className="mt-1">{user?.email}</p>
              </div>
              <div>
                <label className="text-muted-foreground text-sm font-medium">
                  {t('account.profile.name')}
                </label>
                <p className="mt-1">
                  {user?.firstName && user?.lastName
                    ? `${user.firstName} ${user.lastName}`
                    : t('common.notSet')}
                </p>
              </div>
              <div>
                <label className="text-muted-foreground text-sm font-medium">
                  {t('account.profile.role')}
                </label>
                <p className="mt-1 capitalize">{user?.role.toLowerCase().replace('_', ' ')}</p>
              </div>
              <div>
                <label className="text-muted-foreground text-sm font-medium">
                  {t('account.profile.tenant')}
                </label>
                <p className="mt-1">{user?.tenant.name}</p>
              </div>
              <div>
                <label className="text-muted-foreground text-sm font-medium">
                  {t('account.profile.timezone')}
                </label>
                <p className="mt-1">{user?.timezone}</p>
              </div>
              <div>
                <label className="text-muted-foreground text-sm font-medium">
                  {t('account.profile.phone')}
                </label>
                <p className="mt-1">
                  {user?.phoneNumber ? (
                    <span className="flex items-center gap-2">
                      {user.phoneNumber}
                      {user.phoneVerified && (
                        <span className="text-xs text-green-600">
                          ({t('account.phone.verified')})
                        </span>
                      )}
                    </span>
                  ) : (
                    t('common.notSet')
                  )}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sessions">
          <SessionsList />
        </TabsContent>
      </Tabs>
    </div>
  )
}
