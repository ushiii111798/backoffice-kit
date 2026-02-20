'use client'

import { useAuth } from '@/lib/auth-context'
import { Button } from '@/components/ui/button'
import { LogOut, User, Settings, Clock } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { UserRole } from '@prisma/client'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { TimezoneSelect } from '@/components/ui/timezone-select'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import { LanguageSwitcher } from '@/components/language-switcher'

export function Navigation() {
  const t = useTranslations()
  const { user, logout, updateTimezone } = useAuth()
  const router = useRouter()
  const [timezoneDialogOpen, setTimezoneDialogOpen] = useState(false)
  const [selectedTimezone, setSelectedTimezone] = useState(user?.timezone || 'UTC')

  if (!user) return null

  const isAdmin = user.role === UserRole.ADMIN || user.role === UserRole.SYSTEM_ADMIN

  const handleAdminConsole = () => {
    router.push('/admin')
  }

  return (
    <nav className="h-16 flex-shrink-0 border-b border-gray-200 bg-white px-6">
      <div className="flex h-full items-center justify-between">
        <div className="cursor-pointer hover:opacity-80" onClick={() => router.replace('/')}>
          <h1 className="text-xl font-semibold text-gray-900">{t('navigation.appName')}</h1>
          <p className="text-sm text-gray-600">{user.tenant.name}</p>
        </div>
        <div className="flex items-center space-x-4">
          <LanguageSwitcher />
          {isAdmin && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleAdminConsole}
              className="flex items-center space-x-2"
            >
              <Settings className="h-4 w-4" />
              <span>{t('navigation.adminConsole')}</span>
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center space-x-2">
                <User className="h-4 w-4 text-gray-600" />
                <span className="text-sm text-gray-700">{user.firstName || user.email}</span>
                <span className="rounded bg-gray-100 px-2 py-1 text-xs text-gray-500">
                  {user.role}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{t('navigation.myAccount')}</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setTimezoneDialogOpen(true)}>
                <Clock className="mr-2 h-4 w-4" />
                <span>{t('navigation.timezoneSettings')}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout}>
                <LogOut className="mr-2 h-4 w-4" />
                <span>{t('navigation.logout')}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Timezone Settings Dialog */}
      <Dialog open={timezoneDialogOpen} onOpenChange={setTimezoneDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{t('timezone.title')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="text-muted-foreground mb-4 text-sm">{t('timezone.description')}</p>
              <TimezoneSelect
                value={selectedTimezone}
                onValueChange={setSelectedTimezone}
                placeholder="Select timezone..."
              />
            </div>
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedTimezone(user?.timezone || 'UTC')
                  setTimezoneDialogOpen(false)
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button
                onClick={async () => {
                  try {
                    await updateTimezone(selectedTimezone)
                    toast.success(t('timezone.saved'))
                    setTimezoneDialogOpen(false)
                  } catch {
                    toast.error(t('errors.updateFailed'))
                  }
                }}
              >
                {t('common.save')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </nav>
  )
}
