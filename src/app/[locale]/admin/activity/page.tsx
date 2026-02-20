'use client'

import { useAuth } from '@/lib/auth-context'
import { useActivities, useActivityStats, Activity } from '@/hooks/use-admin'
import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Activity as ActivityIcon,
  User,
  Shield,
  Database,
  Mail,
  FileText,
  Settings,
  LogIn,
  LogOut,
  Eye,
  Plus,
  Edit,
  Trash2,
  Play,
  TestTube,
  CheckCircle,
  XCircle,
  Clock,
  TrendingUp,
  Filter,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react'
import { formatInUserTimezone } from '@/lib/timezone'
import { useTranslations } from 'next-intl'

export default function ActivityLogPage() {
  const { user } = useAuth()
  const t = useTranslations()
  const [filters, setFilters] = useState({
    page: 1,
    limit: 25,
    action: 'all',
    resource: 'all',
    userId: '',
    success: 'all',
    search: '',
    startDate: '',
    endDate: '',
  })
  const [selectedLog, setSelectedLog] = useState<Activity | null>(null)
  const [showStats, setShowStats] = useState(false)

  const {
    data: logsData,
    isLoading: logsLoading,
    refetch: refetchLogs,
  } = useActivities({
    page: filters.page,
    limit: filters.limit,
    userId: filters.userId || undefined,
    resource: filters.resource !== 'all' ? filters.resource : undefined,
    action: filters.action !== 'all' ? filters.action : undefined,
    startDate: filters.startDate || undefined,
    endDate: filters.endDate || undefined,
  })

  const { data: statsData } = useActivityStats()

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'create':
        return Plus
      case 'update':
        return Edit
      case 'delete':
        return Trash2
      case 'view':
        return Eye
      case 'execute':
        return Play
      case 'login':
        return LogIn
      case 'logout':
        return LogOut
      case 'test':
        return TestTube
      default:
        return ActivityIcon
    }
  }

  const getResourceIcon = (resource: string) => {
    switch (resource) {
      case 'user':
        return User
      case 'tenant':
        return Database
      case 'report':
        return FileText
      case 'email_settings':
        return Mail
      case 'auth':
        return Shield
      case 'aws_config':
        return Database
      case 'saml_config':
        return Shield
      default:
        return Settings
    }
  }

  const getStatusBadge = (success: boolean) => {
    return success ? (
      <Badge variant="default" className="bg-green-100 text-green-800">
        <CheckCircle className="mr-1 h-3 w-3" />
        {t('admin.activity.status.success')}
      </Badge>
    ) : (
      <Badge variant="destructive">
        <XCircle className="mr-1 h-3 w-3" />
        {t('admin.activity.status.failed')}
      </Badge>
    )
  }

  const getActionBadge = (action: string) => {
    const colors = {
      create: 'bg-blue-100 text-blue-800',
      update: 'bg-yellow-100 text-yellow-800',
      delete: 'bg-red-100 text-red-800',
      view: 'bg-gray-100 text-gray-800',
      execute: 'bg-green-100 text-green-800',
      login: 'bg-purple-100 text-purple-800',
      logout: 'bg-purple-100 text-purple-800',
      test: 'bg-orange-100 text-orange-800',
    }

    return (
      <Badge
        variant="secondary"
        className={colors[action as keyof typeof colors] || 'bg-gray-100 text-gray-800'}
      >
        {action.toUpperCase()}
      </Badge>
    )
  }

  const handleFilterChange = (key: string, value: string) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: 1, // Reset to first page when filtering
    }))
  }

  const handlePageChange = (newPage: number) => {
    setFilters((prev) => ({ ...prev, page: newPage }))
  }

  const resetFilters = () => {
    setFilters({
      page: 1,
      limit: 25,
      action: 'all',
      resource: 'all',
      userId: '',
      success: 'all',
      search: '',
      startDate: '',
      endDate: '',
    })
  }

  if (logsLoading && !logsData) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">{t('admin.activity.loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('admin.activity.title')}</h1>
          <p className="text-gray-600">{t('admin.activity.description')}</p>
        </div>
        <div className="flex space-x-2">
          <Button variant="outline" onClick={() => setShowStats(!showStats)}>
            <TrendingUp className="mr-2 h-4 w-4" />
            {showStats
              ? t('admin.activity.buttons.hideStats')
              : t('admin.activity.buttons.showStats')}
          </Button>
          <Button variant="outline" onClick={() => refetchLogs()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t('admin.activity.buttons.refresh')}
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      {showStats && statsData && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                {t('admin.activity.stats.totalActivity')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statsData.totalActivities}</div>
              <p className="text-muted-foreground text-xs">
                {t('admin.activity.stats.uniqueUsers', { count: statsData.uniqueUsers })}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                {t('admin.activity.stats.successRate')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {statsData.totalActivities > 0 ? '100' : '0'}%
              </div>
              <p className="text-muted-foreground text-xs">
                {t('admin.activity.stats.totalActivities', { count: statsData.totalActivities })}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                {t('admin.activity.stats.mostActiveUser')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm font-medium">
                {statsData.topActions[0]?.action || t('common.notAvailable')}
              </div>
              <p className="text-muted-foreground text-xs">
                {t('admin.activity.stats.times', { count: statsData.topActions[0]?.count || 0 })}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                {t('admin.activity.stats.recentFailures')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">
                {statsData.activityByHour.reduce(
                  (sum: number, item: { hour: number; count: number }) => sum + item.count,
                  0
                )}
              </div>
              <p className="text-muted-foreground text-xs">
                {t('admin.activity.stats.lastFailures')}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Filter className="h-5 w-5" />
            <span>{t('admin.activity.filters.title')}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label htmlFor="search">{t('admin.activity.filters.search')}</Label>
              <Input
                id="search"
                placeholder={t('admin.activity.filters.searchPlaceholder')}
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="action">{t('admin.activity.filters.action')}</Label>
              <Select
                value={filters.action}
                onValueChange={(value) => handleFilterChange('action', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('admin.activity.filters.allActions')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('admin.activity.filters.allActions')}</SelectItem>
                  <SelectItem value="create">
                    {t('admin.activity.filters.actions.create')}
                  </SelectItem>
                  <SelectItem value="update">
                    {t('admin.activity.filters.actions.update')}
                  </SelectItem>
                  <SelectItem value="delete">
                    {t('admin.activity.filters.actions.delete')}
                  </SelectItem>
                  <SelectItem value="view">{t('admin.activity.filters.actions.view')}</SelectItem>
                  <SelectItem value="execute">
                    {t('admin.activity.filters.actions.execute')}
                  </SelectItem>
                  <SelectItem value="login">{t('admin.activity.filters.actions.login')}</SelectItem>
                  <SelectItem value="logout">
                    {t('admin.activity.filters.actions.logout')}
                  </SelectItem>
                  <SelectItem value="test">{t('admin.activity.filters.actions.test')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="resource">{t('admin.activity.filters.resource')}</Label>
              <Select
                value={filters.resource}
                onValueChange={(value) => handleFilterChange('resource', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('admin.activity.filters.allResources')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('admin.activity.filters.allResources')}</SelectItem>
                  <SelectItem value="user">{t('admin.activity.filters.resources.user')}</SelectItem>
                  <SelectItem value="tenant">
                    {t('admin.activity.filters.resources.tenant')}
                  </SelectItem>
                  <SelectItem value="report">
                    {t('admin.activity.filters.resources.report')}
                  </SelectItem>
                  <SelectItem value="email_settings">
                    {t('admin.activity.filters.resources.emailSettings')}
                  </SelectItem>
                  <SelectItem value="auth">{t('admin.activity.filters.resources.auth')}</SelectItem>
                  <SelectItem value="saml_config">
                    {t('admin.activity.filters.resources.samlConfig')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="success">{t('admin.activity.filters.status')}</Label>
              <Select
                value={filters.success}
                onValueChange={(value) => handleFilterChange('success', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('admin.activity.filters.allStatuses')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('admin.activity.filters.allStatuses')}</SelectItem>
                  <SelectItem value="true">{t('admin.activity.status.success')}</SelectItem>
                  <SelectItem value="false">{t('admin.activity.status.failed')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button variant="outline" onClick={resetFilters}>
              {t('admin.activity.filters.clearFilters')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Activity Log Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <ActivityIcon className="h-5 w-5" />
            <span>{t('admin.activity.table.title')}</span>
          </CardTitle>
          <CardDescription>
            {t('admin.activity.table.showingEntries', {
              start: ((logsData?.page || 1) - 1) * filters.limit + 1,
              end: Math.min((logsData?.page || 1) * filters.limit, logsData?.total || 0),
              total: logsData?.total || 0,
            })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('admin.activity.table.time')}</TableHead>
                <TableHead>{t('admin.activity.table.user')}</TableHead>
                <TableHead>{t('admin.activity.table.action')}</TableHead>
                <TableHead>{t('admin.activity.table.resource')}</TableHead>
                <TableHead>{t('admin.activity.table.description')}</TableHead>
                <TableHead>{t('admin.activity.table.status')}</TableHead>
                <TableHead>{t('admin.activity.table.ipAddress')}</TableHead>
                <TableHead>{t('admin.activity.table.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logsData?.activities?.map((log: Activity) => {
                const ActionIcon = getActionIcon(log.action)
                const ResourceIcon = getResourceIcon(log.resource)

                return (
                  <TableRow key={log.id}>
                    <TableCell className="text-sm">
                      <div className="flex items-center space-x-1">
                        <Clock className="h-3 w-3 text-gray-400" />
                        <span>
                          {formatInUserTimezone(
                            log.createdAt,
                            user?.timezone || 'UTC',
                            'MMM d, HH:mm'
                          )}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <User className="h-4 w-4 text-gray-400" />
                        <span className="text-sm">
                          {log.user?.email ||
                            (log.user?.firstName && log.user?.lastName
                              ? `${log.user.firstName} ${log.user.lastName}`
                              : t('admin.activity.table.system'))}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <ActionIcon className="h-4 w-4 text-gray-400" />
                        {getActionBadge(log.action)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <ResourceIcon className="h-4 w-4 text-gray-400" />
                        <span className="text-sm capitalize">{log.resource}</span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-md">
                      <p
                        className="truncate text-sm"
                        title={log.description || t('admin.activity.table.noDescription')}
                      >
                        {log.description || t('admin.activity.table.noDescription')}
                      </p>
                    </TableCell>
                    <TableCell>{getStatusBadge(log.success)}</TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {log.ipAddress || t('common.notAvailable')}
                    </TableCell>
                    <TableCell>
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="sm" onClick={() => setSelectedLog(log)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl">
                          <DialogHeader>
                            <DialogTitle>{t('admin.activity.details.title')}</DialogTitle>
                            <DialogDescription>
                              {t('admin.activity.details.description')}
                            </DialogDescription>
                          </DialogHeader>
                          {selectedLog && (
                            <div className="space-y-4">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <Label className="text-sm font-medium">
                                    {t('admin.activity.details.time')}
                                  </Label>
                                  <p className="text-sm">
                                    {formatInUserTimezone(
                                      selectedLog.createdAt,
                                      user?.timezone || 'UTC',
                                      'PPp zzz'
                                    )}
                                  </p>
                                </div>
                                <div>
                                  <Label className="text-sm font-medium">
                                    {t('admin.activity.details.user')}
                                  </Label>
                                  <p className="text-sm">
                                    {selectedLog.user?.email ||
                                      (selectedLog.user?.firstName && selectedLog.user?.lastName
                                        ? `${selectedLog.user.firstName} ${selectedLog.user.lastName}`
                                        : t('admin.activity.details.system'))}
                                  </p>
                                </div>
                                <div>
                                  <Label className="text-sm font-medium">
                                    {t('admin.activity.details.action')}
                                  </Label>
                                  <p className="text-sm">{selectedLog.action}</p>
                                </div>
                                <div>
                                  <Label className="text-sm font-medium">
                                    {t('admin.activity.details.resource')}
                                  </Label>
                                  <p className="text-sm">{selectedLog.resource}</p>
                                </div>
                                <div>
                                  <Label className="text-sm font-medium">
                                    {t('admin.activity.details.resourceId')}
                                  </Label>
                                  <p className="text-sm">
                                    {selectedLog.resourceId || t('common.notAvailable')}
                                  </p>
                                </div>
                                <div>
                                  <Label className="text-sm font-medium">
                                    {t('admin.activity.details.status')}
                                  </Label>
                                  <div className="mt-1">{getStatusBadge(selectedLog.success)}</div>
                                </div>
                              </div>
                              <div>
                                <Label className="text-sm font-medium">
                                  {t('admin.activity.details.description')}
                                </Label>
                                <p className="mt-1 text-sm">
                                  {selectedLog.description ||
                                    t('admin.activity.details.noDescription')}
                                </p>
                              </div>
                              {selectedLog.errorMessage && (
                                <div>
                                  <Label className="text-sm font-medium">
                                    {t('admin.activity.details.errorMessage')}
                                  </Label>
                                  <p className="mt-1 text-sm text-red-600">
                                    {selectedLog.errorMessage}
                                  </p>
                                </div>
                              )}
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <Label className="text-sm font-medium">
                                    {t('admin.activity.details.ipAddress')}
                                  </Label>
                                  <p className="text-sm">
                                    {selectedLog.ipAddress || t('common.notAvailable')}
                                  </p>
                                </div>
                                <div>
                                  <Label className="text-sm font-medium">
                                    {t('admin.activity.details.userAgent')}
                                  </Label>
                                  <p
                                    className="truncate text-sm"
                                    title={selectedLog.userAgent || t('common.notAvailable')}
                                  >
                                    {selectedLog.userAgent || t('common.notAvailable')}
                                  </p>
                                </div>
                              </div>
                              {selectedLog.metadata && (
                                <div>
                                  <Label className="text-sm font-medium">
                                    {t('admin.activity.details.metadata')}
                                  </Label>
                                  <pre className="mt-1 overflow-auto rounded bg-gray-50 p-2 text-xs">
                                    {JSON.stringify(selectedLog.metadata, null, 2)}
                                  </pre>
                                </div>
                              )}
                            </div>
                          )}
                        </DialogContent>
                      </Dialog>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>

          {/* Pagination */}
          {logsData && (
            <div className="mt-4 flex items-center justify-between">
              <div className="text-sm text-gray-500">
                {t('admin.activity.table.showingEntries', {
                  start: (logsData.page - 1) * filters.limit + 1,
                  end: Math.min(logsData.page * filters.limit, logsData.total),
                  total: logsData.total,
                })}
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(logsData.page - 1)}
                  disabled={logsData.page <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                  {t('admin.activity.table.previous')}
                </Button>
                <span className="text-sm">
                  {t('admin.activity.table.pageOf', {
                    current: logsData.page,
                    total: logsData.totalPages,
                  })}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(logsData.page + 1)}
                  disabled={logsData.page >= logsData.totalPages}
                >
                  {t('admin.activity.table.next')}
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
