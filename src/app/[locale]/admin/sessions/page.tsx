'use client'

import { useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import {
  useSessions,
  useRevokeSession,
  useRevokeAllSessions,
  type UserSession,
} from '@/hooks/use-sessions'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Monitor, Smartphone, Globe, Trash2, ShieldOff, Search, Users, Shield } from 'lucide-react'
import { toast } from 'sonner'
import { UserRole } from '@prisma/client'
import { useTranslations } from 'next-intl'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog-new'

export default function AdminSessionsPage() {
  const { user } = useAuth()
  const t = useTranslations()
  const [searchEmail, setSearchEmail] = useState('')
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('active')
  const [sessionToRevoke, setSessionToRevoke] = useState<string | null>(null)
  const [userToRevokeAll, setUserToRevokeAll] = useState<{ userId: string; email: string } | null>(
    null
  )

  const { data: sessionsData, isLoading } = useSessions({
    userId: selectedUserId || undefined,
    active: activeFilter === 'all' ? undefined : activeFilter === 'active',
  })

  const revokeSessionMutation = useRevokeSession()
  const revokeAllSessionsMutation = useRevokeAllSessions()

  const sessions = sessionsData?.sessions || []

  const handleRevokeSession = (sessionId: string) => {
    revokeSessionMutation.mutate(sessionId, {
      onSuccess: () => {
        toast.success(t('sessions.revoked'))
        setSessionToRevoke(null)
      },
      onError: (error) => {
        toast.error(error instanceof Error ? error.message : t('sessions.revokeSession'))
      },
    })
  }

  const handleRevokeAllSessions = (userId: string) => {
    revokeAllSessionsMutation.mutate(userId, {
      onSuccess: () => {
        toast.success(t('sessions.allRevoked'))
        setUserToRevokeAll(null)
      },
      onError: (error) => {
        toast.error(error instanceof Error ? error.message : t('sessions.revokeAllSessions'))
      },
    })
  }

  const getDeviceIcon = (userAgent: string | null) => {
    if (!userAgent) return <Globe className="h-4 w-4" />
    const lowerAgent = userAgent.toLowerCase()
    if (
      lowerAgent.includes('mobile') ||
      lowerAgent.includes('android') ||
      lowerAgent.includes('iphone')
    ) {
      return <Smartphone className="h-4 w-4" />
    }
    if (
      lowerAgent.includes('chrome') ||
      lowerAgent.includes('firefox') ||
      lowerAgent.includes('safari')
    ) {
      return <Monitor className="h-4 w-4" />
    }
    return <Globe className="h-4 w-4" />
  }

  const getDeviceName = (userAgent: string | null) => {
    if (!userAgent) return t('admin.sessions.unknownDevice')
    const lowerAgent = userAgent.toLowerCase()
    if (lowerAgent.includes('mobile') || lowerAgent.includes('android'))
      return t('admin.sessions.mobileDevice')
    if (lowerAgent.includes('iphone')) return t('admin.sessions.iPhone')
    if (lowerAgent.includes('ipad')) return t('admin.sessions.iPad')
    if (lowerAgent.includes('chrome')) return t('admin.sessions.chromeBrowser')
    if (lowerAgent.includes('firefox')) return t('admin.sessions.firefoxBrowser')
    if (lowerAgent.includes('safari')) return t('admin.sessions.safariBrowser')
    return t('admin.sessions.webBrowser')
  }

  const filteredSessions = sessions.filter((session: UserSession) => {
    if (!searchEmail) return true
    return session.user.email.toLowerCase().includes(searchEmail.toLowerCase())
  })

  const uniqueUsers = Array.from(
    new Map(sessions.map((s: UserSession) => [s.user.id, s.user])).values()
  )

  // Group sessions by user
  const sessionsByUser: Record<string, UserSession[]> = filteredSessions.reduce(
    (acc: Record<string, UserSession[]>, session: UserSession) => {
      if (!acc[session.user.id]) {
        acc[session.user.id] = []
      }
      acc[session.user.id].push(session)
      return acc
    },
    {} as Record<string, UserSession[]>
  )

  if (user?.role !== UserRole.ADMIN && user?.role !== UserRole.SYSTEM_ADMIN) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <Shield className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">
            {t('admin.sessions.accessDenied')}
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            {t('admin.sessions.accessDeniedDescription')}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{t('admin.sessions.title')}</h1>
        <p className="text-gray-600">
          {user?.role === UserRole.SYSTEM_ADMIN
            ? t('admin.sessions.descriptionSystemAdmin')
            : t('admin.sessions.descriptionAdmin')}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.sessions.cardTitle')}</CardTitle>
          <CardDescription>{t('admin.sessions.cardDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-500" />
                <Input
                  placeholder={t('admin.sessions.searchPlaceholder')}
                  value={searchEmail}
                  onChange={(e) => setSearchEmail(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select
              value={selectedUserId || 'all'}
              onValueChange={(value) => setSelectedUserId(value === 'all' ? null : value)}
            >
              <SelectTrigger className="w-[250px]">
                <SelectValue placeholder={t('admin.sessions.filterByUser')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('admin.sessions.allUsers')}</SelectItem>
                {uniqueUsers.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={activeFilter}
              onValueChange={(value) => setActiveFilter(value as 'all' | 'active' | 'inactive')}
            >
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder={t('admin.sessions.filterByStatus')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('admin.sessions.allSessions')}</SelectItem>
                <SelectItem value="active">{t('admin.sessions.activeOnly')}</SelectItem>
                <SelectItem value="inactive">{t('admin.sessions.inactiveOnly')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600"></div>
                <p className="mt-2 text-sm text-gray-600">{t('admin.sessions.loading')}</p>
              </div>
            </div>
          ) : Object.keys(sessionsByUser).length === 0 ? (
            <div className="py-8 text-center text-gray-500">{t('admin.sessions.noSessions')}</div>
          ) : (
            <div className="space-y-6">
              {Object.entries(sessionsByUser).map(([userId, userSessions]) => {
                // Check if this is an extended user object from the API
                interface ExtendedUser {
                  id: string
                  email: string
                  firstName?: string
                  lastName?: string
                  name?: string
                  role: string
                  tenant?: { name: string }
                }
                const userInfo = userSessions[0].user as ExtendedUser
                const activeSessions = userSessions.filter((s: UserSession) => s.isActive)

                return (
                  <div key={userId} className="rounded-lg border p-4">
                    <div className="mb-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
                          <Users className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                          <div className="font-medium">{userInfo.email}</div>
                          <div className="text-sm text-gray-500">
                            {userInfo.firstName && userInfo.lastName
                              ? `${userInfo.firstName} ${userInfo.lastName}`
                              : userInfo.name || t('admin.sessions.noName')}{' '}
                            • {userInfo.role} •{' '}
                            {user?.role === UserRole.SYSTEM_ADMIN && userInfo.tenant?.name}
                          </div>
                        </div>
                      </div>
                      {activeSessions.length > 1 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setUserToRevokeAll({ userId, email: userInfo.email })}
                          disabled={revokeAllSessionsMutation.isPending}
                        >
                          <ShieldOff className="mr-2 h-4 w-4" />
                          {t('admin.sessions.revokeAll')} ({activeSessions.length})
                        </Button>
                      )}
                    </div>

                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t('admin.sessions.device')}</TableHead>
                          <TableHead>{t('admin.sessions.ipAddress')}</TableHead>
                          <TableHead>{t('admin.sessions.lastActive')}</TableHead>
                          <TableHead>{t('admin.sessions.expires')}</TableHead>
                          <TableHead>{t('admin.sessions.status')}</TableHead>
                          <TableHead>{t('admin.sessions.actions')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {userSessions.map((session: UserSession) => (
                          <TableRow key={session.id}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {getDeviceIcon(session.userAgent)}
                                <span>{getDeviceName(session.userAgent)}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {session.ipAddress || t('admin.sessions.unknown')}
                            </TableCell>
                            <TableCell>{format(new Date(session.lastUsedAt), 'PPp')}</TableCell>
                            <TableCell>{format(new Date(session.expiresAt), 'PPp')}</TableCell>
                            <TableCell>
                              <Badge variant={session.isActive ? 'default' : 'secondary'}>
                                {session.isActive
                                  ? t('admin.sessions.active')
                                  : t('admin.sessions.revoked')}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {session.isActive && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setSessionToRevoke(session.id)}
                                  disabled={revokeSessionMutation.isPending}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!sessionToRevoke} onOpenChange={() => setSessionToRevoke(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('admin.sessions.revokeSessionTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('admin.sessions.revokeSessionDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => sessionToRevoke && handleRevokeSession(sessionToRevoke)}
            >
              {t('admin.sessions.revokeSession')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!userToRevokeAll} onOpenChange={() => setUserToRevokeAll(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('admin.sessions.revokeAllSessionsTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('admin.sessions.revokeAllSessionsDescription', {
                email: userToRevokeAll?.email || '',
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => userToRevokeAll && handleRevokeAllSessions(userToRevokeAll.userId)}
            >
              {t('admin.sessions.revokeAllSessions')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
