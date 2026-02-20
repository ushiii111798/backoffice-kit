'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Mail, Send, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import {
  useSystemEmailSettings,
  useUpdateSystemEmailSettings,
  useTestSystemEmail,
} from '@/hooks/use-admin'

interface FormData {
  emailEnabled: boolean
  smtpHost: string
  smtpPort: number
  smtpSecure: boolean
  smtpUser: string
  smtpPassword: string
  fromEmail: string
  fromName: string
}

export default function SystemEmailPage() {
  const t = useTranslations('admin.system.email')
  const [showPassword, setShowPassword] = useState(false)
  const [testEmail, setTestEmail] = useState('')
  const [formData, setFormData] = useState<FormData>({
    emailEnabled: false,
    smtpHost: '',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPassword: '',
    fromEmail: '',
    fromName: '',
  })

  // Use React Query hooks
  const { data: settings, isLoading } = useSystemEmailSettings()
  const updateSettingsMutation = useUpdateSystemEmailSettings()
  const testEmailMutation = useTestSystemEmail()

  useEffect(() => {
    if (settings) {
      setFormData({
        emailEnabled: settings.emailEnabled,
        smtpHost: settings.smtpHost || '',
        smtpPort: settings.smtpPort,
        smtpSecure: settings.smtpSecure,
        smtpUser: settings.smtpUsername || '',
        smtpPassword: '', // Never pre-fill password
        fromEmail: settings.fromEmail || '',
        fromName: settings.fromName || '',
      })
    }
  }, [settings])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (formData.emailEnabled) {
      if (!formData.smtpHost || !formData.fromEmail || !formData.fromName) {
        toast.error(t('validation.requiredFields'))
        return
      }
    }

    try {
      await updateSettingsMutation.mutateAsync({
        emailEnabled: formData.emailEnabled,
        smtpHost: formData.smtpHost,
        smtpPort: formData.smtpPort,
        smtpSecure: formData.smtpSecure,
        smtpUsername: formData.smtpUser,
        hasSmtpPassword: !!formData.smtpPassword,
        fromEmail: formData.fromEmail,
        fromName: formData.fromName,
      })
      setFormData((prev) => ({ ...prev, smtpPassword: '' }))
      toast.success(t('toast.updateSuccess'))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('toast.updateError'))
    }
  }

  const handleTestEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!testEmail) {
      toast.error(t('validation.testEmailRequired'))
      return
    }

    try {
      await testEmailMutation.mutateAsync(testEmail)
      setTestEmail('')
      toast.success(t('toast.testEmailSuccess'))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('toast.testEmailError'))
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">{t('loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">{t('title')}</h2>
        <p className="text-gray-600">{t('description')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Mail className="h-5 w-5" />
              <span>{t('settings.title')}</span>
            </div>
            <Badge variant={formData.emailEnabled ? 'default' : 'secondary'}>
              {formData.emailEnabled ? t('status.enabled') : t('status.disabled')}
            </Badge>
          </CardTitle>
          <CardDescription>{t('settings.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex items-center space-x-3">
              <Switch
                id="email-enabled"
                checked={formData.emailEnabled}
                onCheckedChange={(checked) => setFormData({ ...formData, emailEnabled: checked })}
              />
              <Label htmlFor="email-enabled" className="cursor-pointer">
                {t('settings.enableEmail')}
              </Label>
            </div>

            {formData.emailEnabled && (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="smtp-host">
                      SMTP Host <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="smtp-host"
                      value={formData.smtpHost}
                      onChange={(e) => setFormData({ ...formData, smtpHost: e.target.value })}
                      placeholder="smtp.example.com"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="smtp-port">
                      SMTP Port <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="smtp-port"
                      type="number"
                      value={formData.smtpPort}
                      onChange={(e) =>
                        setFormData({ ...formData, smtpPort: parseInt(e.target.value) || 587 })
                      }
                      placeholder="587"
                      required
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="smtp-user">SMTP Username</Label>
                    <Input
                      id="smtp-user"
                      value={formData.smtpUser}
                      onChange={(e) => setFormData({ ...formData, smtpUser: e.target.value })}
                      placeholder="username@example.com"
                    />
                  </div>

                  <div>
                    <Label htmlFor="smtp-password">
                      {t('form.smtpPassword')}
                      {settings?.hasSmtpPassword && (
                        <span className="ml-2 text-xs text-gray-500">
                          ({t('form.leaveBlankToKeepCurrent')})
                        </span>
                      )}
                    </Label>
                    <div className="relative">
                      <Input
                        id="smtp-password"
                        type={showPassword ? 'text' : 'password'}
                        value={formData.smtpPassword}
                        onChange={(e) => setFormData({ ...formData, smtpPassword: e.target.value })}
                        placeholder={
                          settings?.hasSmtpPassword ? '••••••••' : t('form.enterPassword')
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute top-1/2 right-2 -translate-y-1/2"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? t('form.hide') : t('form.show')}
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="from-email">
                      {t('form.fromEmail')} <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="from-email"
                      type="email"
                      value={formData.fromEmail}
                      onChange={(e) => setFormData({ ...formData, fromEmail: e.target.value })}
                      placeholder={t('form.fromEmailPlaceholder')}
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="from-name">
                      {t('form.fromName')} <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="from-name"
                      value={formData.fromName}
                      onChange={(e) => setFormData({ ...formData, fromName: e.target.value })}
                      placeholder={t('form.fromNamePlaceholder')}
                      required
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <Switch
                    id="smtp-secure"
                    checked={formData.smtpSecure}
                    onCheckedChange={(checked) => setFormData({ ...formData, smtpSecure: checked })}
                  />
                  <Label htmlFor="smtp-secure" className="cursor-pointer">
                    {t('form.useSslTls')}
                  </Label>
                </div>
              </>
            )}

            <div className="flex justify-end">
              <Button type="submit" disabled={updateSettingsMutation.isPending}>
                {updateSettingsMutation.isPending ? t('buttons.saving') : t('buttons.saveSettings')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {settings?.emailEnabled && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Send className="h-5 w-5" />
              <span>{t('testEmail.title')}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleTestEmail} className="flex space-x-4">
              <Input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder={t('testEmail.placeholder')}
                className="flex-1"
              />
              <Button type="submit" disabled={testEmailMutation.isPending}>
                {testEmailMutation.isPending ? t('buttons.sending') : t('buttons.sendTestEmail')}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <AlertCircle className="h-5 w-5 text-amber-600" />
            <span>{t('security.title')}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-gray-600">
            <li>• {t('security.notes.encrypted')}</li>
            <li>• {t('security.notes.appSpecificPasswords')}</li>
            <li>• {t('security.notes.productionService')}</li>
            <li>• {t('security.notes.testConfiguration')}</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
