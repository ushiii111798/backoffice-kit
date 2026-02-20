'use client'

import { useAuth } from '@/lib/auth-context'
import {
  useTenantEmailSettings,
  useUpdateTenantEmailSettings,
  useTestTenantEmail,
  useDeleteTenantEmailSettings,
} from '@/hooks/use-tenant-settings'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog-new'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Mail, Check, X, TestTube, Save, Plus, AlertCircle, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

interface EmailFormData {
  smtpHost: string
  smtpPort: number
  smtpSecure: boolean
  smtpUser: string
  smtpPassword: string
  fromEmail: string
  fromName: string
  enabled: boolean
}

const initialFormData: EmailFormData = {
  smtpHost: '',
  smtpPort: 587,
  smtpSecure: false,
  smtpUser: '',
  smtpPassword: '',
  fromEmail: '',
  fromName: '',
  enabled: true,
}

export default function EmailConfigurationPage() {
  const t = useTranslations()
  const { user } = useAuth()
  const [formData, setFormData] = useState<EmailFormData>(initialFormData)
  const [isTestDialogOpen, setIsTestDialogOpen] = useState(false)
  const [testEmail, setTestEmail] = useState('')
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)
  const [isEditing, setIsEditing] = useState(false)

  // Use React Query hooks for tenant email settings only
  const { data: emailSettings, isLoading } = useTenantEmailSettings(user?.tenantId || '')
  const updateEmailMutation = useUpdateTenantEmailSettings(user?.tenantId || '')
  const testEmailMutation = useTestTenantEmail(user?.tenantId || '')
  const deleteTenantMutation = useDeleteTenantEmailSettings(user?.tenantId || '')

  const handleEdit = () => {
    if (emailSettings) {
      setFormData({
        smtpHost: emailSettings.smtpHost,
        smtpPort: emailSettings.smtpPort,
        smtpSecure: emailSettings.smtpSecure,
        smtpUser: emailSettings.smtpUser || '',
        smtpPassword: '', // Don't pre-fill password
        fromEmail: emailSettings.fromEmail,
        fromName: emailSettings.fromName,
        enabled: emailSettings.enabled || false,
      })
    }
    setIsEditing(true)
  }

  const handleSave = () => {
    updateEmailMutation.mutate(formData, {
      onSuccess: () => {
        toast.success(t('emailConfig.configSavedSuccess'))
        setIsEditing(false)
      },
      onError: (error) => {
        toast.error(`${t('emailConfig.configSaveError')}: ${error.message}`)
      },
    })
  }

  const handleTest = () => {
    if (!testEmail || testEmail.trim() === '') {
      setTestResult({ success: false, message: t('emailConfig.enterTestEmailError') })
      return
    }

    testEmailMutation.mutate(testEmail, {
      onSuccess: () => {
        setTestResult({ success: true, message: t('emailConfig.testEmailSentSuccess') })
      },
      onError: (error) => {
        setTestResult({ success: false, message: error.message })
      },
    })
  }

  const handleDelete = () => {
    deleteTenantMutation.mutate(undefined, {
      onSuccess: () => {
        toast.success(t('emailConfig.configDeletedSuccess'))
        setIsEditing(false)
      },
      onError: (error) => {
        toast.error(`${t('emailConfig.configDeleteError')}: ${error.message}`)
      },
    })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">{t('emailConfig.loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('emailConfig.title')}</h1>
          <p className="text-gray-600">{t('emailConfig.description')}</p>
        </div>
        <div className="flex space-x-2">
          <Dialog
            open={isTestDialogOpen}
            onOpenChange={(open) => {
              setIsTestDialogOpen(open)
              if (!open) {
                // Reset test state when closing
                setTestEmail('')
                setTestResult(null)
              }
            }}
          >
            <DialogTrigger asChild>
              <Button variant="outline" disabled={emailSettings === null && !isEditing}>
                <TestTube className="mr-2 h-4 w-4" />
                {t('emailConfig.testEmail')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('emailConfig.testEmailConfiguration')}</DialogTitle>
                <DialogDescription>{t('emailConfig.testEmailDescription')}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="testEmail">{t('emailConfig.testEmailAddress')}</Label>
                  <Input
                    id="testEmail"
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder={t('emailConfig.enterEmailPlaceholder')}
                    required
                  />
                </div>
                {testResult && (
                  <div
                    className={`flex items-center space-x-2 rounded-md p-3 ${
                      testResult.success ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
                    }`}
                  >
                    {testResult.success ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                    <span className="text-sm">{testResult.message}</span>
                  </div>
                )}
                <div className="flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsTestDialogOpen(false)}
                    disabled={testEmailMutation.isPending}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button type="button" onClick={handleTest} disabled={testEmailMutation.isPending}>
                    {testEmailMutation.isPending
                      ? t('emailConfig.testing')
                      : t('emailConfig.sendTestEmail')}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          {emailSettings && !isEditing && (
            <>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline">
                    <Trash2 className="mr-2 h-4 w-4" />
                    {t('emailConfig.deleteConfiguration')}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t('emailConfig.deleteEmailConfiguration')}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t('emailConfig.deleteConfirmation')}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDelete}
                      className="bg-red-600 hover:bg-red-700"
                      disabled={deleteTenantMutation.isPending}
                    >
                      {deleteTenantMutation.isPending
                        ? t('emailConfig.deleting')
                        : t('emailConfig.deleteConfiguration')}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button onClick={handleEdit}>
                <Mail className="mr-2 h-4 w-4" />
                {t('emailConfig.editConfiguration')}
              </Button>
            </>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Mail className="h-5 w-5" />
            <span>{t('emailConfig.smtpConfiguration')}</span>
            {emailSettings && (
              <Badge variant={emailSettings.enabled ? 'default' : 'secondary'}>
                {emailSettings.enabled ? t('emailConfig.active') : t('emailConfig.inactive')}
              </Badge>
            )}
            {!emailSettings && <Badge variant="outline">{t('emailConfig.notConfigured')}</Badge>}
          </CardTitle>
          <CardDescription>{t('emailConfig.smtpConfigDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          {!emailSettings && !isEditing ? (
            <div className="py-12 text-center">
              <Mail className="mx-auto mb-4 h-12 w-12 text-gray-400" />
              <h3 className="mb-2 text-lg font-medium text-gray-900">
                {t('emailConfig.noConfigurationFound')}
              </h3>
              <p className="mb-4 text-gray-600">{t('emailConfig.noConfigDescription')}</p>
              <Button onClick={() => setIsEditing(true)}>
                <Plus className="mr-2 h-4 w-4" />
                {t('emailConfig.addEmailConfiguration')}
              </Button>
            </div>
          ) : isEditing ? (
            <div className="space-y-6">
              <div className="flex items-center space-x-2">
                <Switch
                  id="enabled"
                  checked={formData.enabled}
                  onCheckedChange={(checked) => setFormData({ ...formData, enabled: checked })}
                />
                <Label htmlFor="enabled">{t('emailConfig.enableEmailNotifications')}</Label>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="smtpHost">{t('emailConfig.smtpHost')} *</Label>
                  <Input
                    id="smtpHost"
                    value={formData.smtpHost}
                    onChange={(e) => setFormData({ ...formData, smtpHost: e.target.value })}
                    placeholder="smtp.example.com"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="smtpPort">{t('emailConfig.smtpPort')} *</Label>
                  <Select
                    value={formData.smtpPort.toString()}
                    onValueChange={(value) =>
                      setFormData({ ...formData, smtpPort: parseInt(value) })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="25">{t('emailConfig.portOptions.25')}</SelectItem>
                      <SelectItem value="465">{t('emailConfig.portOptions.465')}</SelectItem>
                      <SelectItem value="587">{t('emailConfig.portOptions.587')}</SelectItem>
                      <SelectItem value="2525">{t('emailConfig.portOptions.2525')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="smtpSecure"
                  checked={formData.smtpSecure}
                  onCheckedChange={(checked) => setFormData({ ...formData, smtpSecure: checked })}
                />
                <Label htmlFor="smtpSecure">{t('emailConfig.useSslTls')}</Label>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="smtpUser">{t('emailConfig.smtpUser')}</Label>
                  <Input
                    id="smtpUser"
                    value={formData.smtpUser}
                    onChange={(e) => setFormData({ ...formData, smtpUser: e.target.value })}
                    placeholder="your-email@example.com"
                  />
                </div>
                <div>
                  <Label htmlFor="smtpPassword">{t('emailConfig.smtpPassword')}</Label>
                  <Input
                    id="smtpPassword"
                    type="password"
                    value={formData.smtpPassword}
                    onChange={(e) => setFormData({ ...formData, smtpPassword: e.target.value })}
                    placeholder={
                      emailSettings
                        ? t('emailConfig.leaveBlankToKeepExisting')
                        : t('emailConfig.enterPassword')
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="fromEmail">{t('emailConfig.fromEmail')} *</Label>
                  <Input
                    id="fromEmail"
                    type="email"
                    value={formData.fromEmail}
                    onChange={(e) => setFormData({ ...formData, fromEmail: e.target.value })}
                    placeholder="noreply@example.com"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="fromName">{t('emailConfig.fromName')} *</Label>
                  <Input
                    id="fromName"
                    value={formData.fromName}
                    onChange={(e) => setFormData({ ...formData, fromName: e.target.value })}
                    placeholder="OpsNow Platform"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <div className="flex space-x-2">
                  <Button
                    variant="outline"
                    onClick={() => setIsEditing(false)}
                    disabled={updateEmailMutation.isPending}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button onClick={handleSave} disabled={updateEmailMutation.isPending}>
                    {updateEmailMutation.isPending
                      ? t('emailConfig.saving')
                      : t('emailConfig.saveConfiguration')}
                    <Save className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <Label className="text-sm font-medium text-gray-700">
                    {t('emailConfig.smtpHost')}
                  </Label>
                  <p className="text-sm text-gray-900">{emailSettings!.smtpHost}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700">
                    {t('emailConfig.smtpPort')}
                  </Label>
                  <p className="text-sm text-gray-900">{emailSettings!.smtpPort}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700">
                    {t('emailConfig.security')}
                  </Label>
                  <p className="text-sm text-gray-900">
                    {emailSettings!.smtpSecure ? 'SSL/TLS' : 'STARTTLS'}
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700">
                    {t('emailConfig.smtpUser')}
                  </Label>
                  <p className="text-sm text-gray-900">
                    {emailSettings!.smtpUser || t('emailConfig.notConfigured')}
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700">
                    {t('emailConfig.fromEmail')}
                  </Label>
                  <p className="text-sm text-gray-900">{emailSettings!.fromEmail}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700">
                    {t('emailConfig.fromName')}
                  </Label>
                  <p className="text-sm text-gray-900">{emailSettings!.fromName}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700">
                    {t('emailConfig.smtpPassword')}
                  </Label>
                  <p className="text-sm text-gray-900">
                    {emailSettings!.hasPassword
                      ? t('emailConfig.hasPassword')
                      : t('emailConfig.notConfigured')}
                  </p>
                </div>
              </div>

              <div className="border-t pt-4">
                <div className="text-sm text-gray-600">
                  <p>
                    <strong>{t('emailConfig.lastTested')}:</strong>{' '}
                    {emailSettings!.lastTested
                      ? new Date(emailSettings!.lastTested).toLocaleString()
                      : t('emailConfig.neverTested')}
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {updateEmailMutation.error && (
        <div className="flex items-center space-x-2 rounded-md bg-red-50 p-3 text-red-800">
          <AlertCircle className="h-4 w-4" />
          <span className="text-sm">
            {t('common.error')}: {updateEmailMutation.error.message}
          </span>
        </div>
      )}
    </div>
  )
}
