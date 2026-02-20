'use client'

import { useAuth } from '@/lib/auth-context'
import { useAdminStats, useRecentActivities } from '@/hooks/use-admin'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Building2, Users, Activity, FileText, Shield, AlertCircle } from 'lucide-react'
import { formatInUserTimezone } from '@/lib/timezone'
import { Badge } from '@/components/ui/badge'
import { useTranslations } from 'next-intl'
import Link from 'next/link'

export default function AdminDashboard() {
  const t = useTranslations()
  const { user } = useAuth()
  const { data: stats, isLoading } = useAdminStats()
  const { data: recentActivities } = useRecentActivities()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">{t('common.loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{t('admin.title')}</h1>
        <p className="text-gray-600">
          {t('admin.welcome')}, {user?.firstName || user?.email}.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {user?.role === 'SYSTEM_ADMIN' && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {t('admin.metrics.totalTenants')}
              </CardTitle>
              <Building2 className="text-muted-foreground h-4 w-4" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.tenants || 0}</div>
              <p className="text-muted-foreground text-xs">{t('admin.activeOrganizations')}</p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('admin.metrics.totalUsers')}</CardTitle>
            <Users className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.users || 0}</div>
            <p className="text-muted-foreground text-xs">
              {user?.role === 'SYSTEM_ADMIN'
                ? t('admin.acrossAllTenants')
                : t('admin.inYourTenant')}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('admin.metrics.activeSessions')}
            </CardTitle>
            <Activity className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.activeSessions || 0}</div>
            <p className="text-muted-foreground text-xs">{t('admin.currentlyLoggedIn')}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('admin.metrics.reports')}</CardTitle>
            <FileText className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.reports || 0}</div>
            <p className="text-muted-foreground text-xs">
              {t('admin.navigation.scheduledReports')}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Shield className="h-5 w-5" />
              <span>{t('admin.quickActions')}</span>
            </CardTitle>
            <CardDescription>{t('admin.commonTasks')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {user?.role === 'SYSTEM_ADMIN' && (
              <Link
                href="/admin/tenants"
                className="block rounded-lg border border-gray-200 p-3 transition-colors hover:bg-gray-50"
              >
                <div className="flex items-center space-x-3">
                  <Building2 className="h-5 w-5 text-blue-600" />
                  <div>
                    <p className="font-medium">{t('admin.manageTenants')}</p>
                    <p className="text-sm text-gray-600">{t('admin.manageTenantsDescription')}</p>
                  </div>
                </div>
              </Link>
            )}
            <Link
              href="/admin/users"
              className="block rounded-lg border border-gray-200 p-3 transition-colors hover:bg-gray-50"
            >
              <div className="flex items-center space-x-3">
                <Users className="h-5 w-5 text-green-600" />
                <div>
                  <p className="font-medium">{t('admin.manageUsers')}</p>
                  <p className="text-sm text-gray-600">
                    {user?.role === 'SYSTEM_ADMIN'
                      ? t('admin.manageAllUsers')
                      : t('admin.manageTenantUsers')}
                  </p>
                </div>
              </div>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.recentActivity')}</CardTitle>
            <CardDescription>{t('admin.latestSystemEvents')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentActivities && recentActivities.length > 0 ? (
                recentActivities.map((activity) => (
                  <div key={activity.id} className="flex items-start space-x-3">
                    <div className={`mt-1 h-2 w-2 rounded-full ${'bg-green-500'}`} />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center space-x-2">
                        <p className="text-sm font-medium">
                          {activity.user?.email ||
                            (activity.user?.firstName && activity.user?.lastName
                              ? `${activity.user.firstName} ${activity.user.lastName}`
                              : 'System')}
                        </p>
                        <Badge variant="secondary" className="text-xs">
                          {activity.action}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {activity.resource}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600">
                        {activity.description || t('admin.noDescription')}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatInUserTimezone(
                          activity.createdAt,
                          user?.timezone || 'Asia/Seoul',
                          'MMM d, HH:mm'
                        )}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex items-center space-x-2 text-sm text-gray-500">
                  <AlertCircle className="h-4 w-4" />
                  <span>{t('admin.noRecentActivity')}</span>
                </div>
              )}
            </div>
            {recentActivities && recentActivities.length > 0 && (
              <div className="mt-4 border-t pt-4">
                <Link href="/admin/activity" className="text-sm text-blue-600 hover:text-blue-500">
                  {t('admin.viewAllActivity')} →
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
