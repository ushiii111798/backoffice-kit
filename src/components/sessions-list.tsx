'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { format } from 'date-fns'
import { Monitor, Smartphone, Globe, Trash2, ShieldOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useSessions, useRevokeSession, useRevokeAllSessions } from '@/hooks/use-sessions'
import { useToast } from '@/hooks/use-toast'
import { Skeleton } from '@/components/ui/skeleton'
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

export function SessionsList() {
  const t = useTranslations()
  const { data, isLoading, error } = useSessions()
  const revokeSession = useRevokeSession()
  const revokeAllSessions = useRevokeAllSessions()
  const { toast } = useToast()
  const [sessionToRevoke, setSessionToRevoke] = useState<string | null>(null)
  const [showRevokeAllDialog, setShowRevokeAllDialog] = useState(false)

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await revokeSession.mutateAsync(sessionId)
      toast({
        title: t('sessions.revoked'),
        description: t('sessions.revokedDescription'),
      })
    } catch {
      toast({
        title: t('errors.generic'),
        description: t('errors.updateFailed'),
        variant: 'destructive',
      })
    }
    setSessionToRevoke(null)
  }

  const handleRevokeAllSessions = async () => {
    try {
      await revokeAllSessions.mutateAsync('')
      toast({
        title: t('sessions.allRevoked'),
        description: t('sessions.allRevokedDescription'),
      })
    } catch {
      toast({
        title: t('errors.generic'),
        description: t('errors.updateFailed'),
        variant: 'destructive',
      })
    }
    setShowRevokeAllDialog(false)
  }

  const getDeviceIcon = (deviceName: string) => {
    if (deviceName.toLowerCase().includes('mobile')) {
      return <Smartphone className="h-5 w-5" />
    }
    if (deviceName.toLowerCase().includes('browser')) {
      return <Monitor className="h-5 w-5" />
    }
    return <Globe className="h-5 w-5" />
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('sessions.title')}</CardTitle>
          <CardDescription>{t('sessions.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-8 w-20" />
            </div>
          ))}
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{t('sessions.loadError')}</AlertDescription>
      </Alert>
    )
  }

  const sessions = data?.sessions || []
  const otherSessions = sessions.filter((s) => !s.isCurrentSession)

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{t('sessions.title')}</CardTitle>
              <CardDescription>{t('sessions.description')}</CardDescription>
            </div>
            {otherSessions.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowRevokeAllDialog(true)}
                disabled={revokeAllSessions.isPending}
              >
                <ShieldOff className="mr-2 h-4 w-4" />
                {t('sessions.revokeAllOthers')}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {sessions.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center text-sm">
              {t('sessions.noSessions')}
            </p>
          ) : (
            sessions.map((session) => (
              <div
                key={session.id}
                className={`flex items-center justify-between rounded-lg border p-4 ${
                  session.isCurrentSession ? 'border-accent bg-accent/5' : ''
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div className="mt-1">{getDeviceIcon(session.deviceName || 'Unknown')}</div>
                  <div className="space-y-1">
                    <div className="font-medium">
                      {session.deviceName || t('sessions.unknownDevice')}
                      {session.isCurrentSession && (
                        <span className="text-muted-foreground ml-2 text-xs">
                          ({t('sessions.currentSession')})
                        </span>
                      )}
                    </div>
                    <div className="text-muted-foreground text-sm">
                      {t('sessions.ip')} {session.ipAddress}
                    </div>
                    <div className="text-muted-foreground text-sm">
                      {t('sessions.lastActive')}: {format(new Date(session.lastUsedAt), 'PPp')}
                    </div>
                    <div className="text-muted-foreground text-sm">
                      {t('sessions.expires')}: {format(new Date(session.expiresAt), 'PPp')}
                    </div>
                  </div>
                </div>
                {!session.isCurrentSession && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => session.id && setSessionToRevoke(session.id)}
                    disabled={revokeSession.isPending}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!sessionToRevoke} onOpenChange={() => setSessionToRevoke(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('sessions.revokeSession')}</AlertDialogTitle>
            <AlertDialogDescription>{t('sessions.revokeConfirmation')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => sessionToRevoke && handleRevokeSession(sessionToRevoke)}
            >
              {t('sessions.revokeSession')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showRevokeAllDialog} onOpenChange={setShowRevokeAllDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('sessions.revokeAllOtherSessions')}</AlertDialogTitle>
            <AlertDialogDescription>{t('sessions.revokeAllConfirmation')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleRevokeAllSessions}>
              {t('sessions.revokeAllSessions')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
