'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Bell, Mail, MessageSquare, Send, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import {
  useSystemNotificationSettings,
  useUpdateSystemNotificationSettings,
} from '@/hooks/use-admin'

interface FormData {
  notificationsEnabled: boolean
  emailNotificationsEnabled: boolean
  slackEnabled: boolean
  slackWebhookUrl: string
  telegramEnabled: boolean
  telegramBotToken: string
}

export default function SystemNotificationsPage() {
  const t = useTranslations('admin.system.notifications')
  const [showSlackWebhook, setShowSlackWebhook] = useState(false)
  const [showTelegramToken, setShowTelegramToken] = useState(false)
  const [formData, setFormData] = useState<FormData>({
    notificationsEnabled: true,
    emailNotificationsEnabled: true,
    slackEnabled: false,
    slackWebhookUrl: '',
    telegramEnabled: false,
    telegramBotToken: '',
  })

  // Use React Query hooks
  const { data: settings, isLoading } = useSystemNotificationSettings()
  const updateSettingsMutation = useUpdateSystemNotificationSettings()

  useEffect(() => {
    if (settings) {
      setFormData({
        notificationsEnabled:
          settings.emailEnabled || settings.slackEnabled || settings.telegramEnabled,
        emailNotificationsEnabled: settings.emailEnabled,
        slackEnabled: settings.slackEnabled,
        slackWebhookUrl: settings.slackWebhookUrl ? '***CONFIGURED***' : '',
        telegramEnabled: settings.telegramEnabled,
        telegramBotToken: settings.telegramBotToken ? '***CONFIGURED***' : '',
      })
    }
  }, [settings])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (formData.slackEnabled && !formData.slackWebhookUrl) {
      toast.error(t('validation.slackWebhookRequired'))
      return
    }

    if (formData.telegramEnabled && !formData.telegramBotToken) {
      toast.error(t('validation.telegramTokenRequired'))
      return
    }

    try {
      await updateSettingsMutation.mutateAsync({
        emailEnabled: formData.emailNotificationsEnabled,
        slackEnabled: formData.slackEnabled,
        slackWebhookUrl:
          formData.slackWebhookUrl === '***CONFIGURED***' ? undefined : formData.slackWebhookUrl,
        telegramEnabled: formData.telegramEnabled,
        telegramBotToken:
          formData.telegramBotToken === '***CONFIGURED***' ? undefined : formData.telegramBotToken,
        telegramChatId: '', // Not used in current UI
      })
      // Clear sensitive fields after successful update
      setFormData((prev) => ({
        ...prev,
        slackWebhookUrl: settings?.slackWebhookUrl ? '***CONFIGURED***' : '',
        telegramBotToken: settings?.telegramBotToken ? '***CONFIGURED***' : '',
      }))
      toast.success(t('messages.updateSuccess'))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('messages.updateError'))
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
              <Bell className="h-5 w-5" />
              <span>{t('settings.title')}</span>
            </div>
            <Badge variant={formData.notificationsEnabled ? 'default' : 'secondary'}>
              {formData.notificationsEnabled ? t('status.enabled') : t('status.disabled')}
            </Badge>
          </CardTitle>
          <CardDescription>{t('settings.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-center space-x-3">
                <Switch
                  id="notifications-enabled"
                  checked={formData.notificationsEnabled}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, notificationsEnabled: checked })
                  }
                />
                <Label htmlFor="notifications-enabled" className="cursor-pointer">
                  {t('settings.enableSystemNotifications')}
                </Label>
              </div>

              {formData.notificationsEnabled && (
                <>
                  <div className="ml-6 space-y-4">
                    {/* Email Notifications */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center space-x-2 text-base">
                          <Mail className="h-4 w-4" />
                          <span>{t('email.title')}</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center space-x-3">
                          <Switch
                            id="email-notifications"
                            checked={formData.emailNotificationsEnabled}
                            onCheckedChange={(checked) =>
                              setFormData({ ...formData, emailNotificationsEnabled: checked })
                            }
                          />
                          <Label htmlFor="email-notifications" className="cursor-pointer">
                            {t('email.enable')}
                          </Label>
                        </div>
                        <p className="mt-2 text-sm text-gray-500">
                          {t('email.requiresConfiguration')}
                        </p>
                      </CardContent>
                    </Card>

                    {/* Slack Integration */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center space-x-2 text-base">
                          <MessageSquare className="h-4 w-4" />
                          <span>{t('slack.title')}</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex items-center space-x-3">
                          <Switch
                            id="slack-enabled"
                            checked={formData.slackEnabled}
                            onCheckedChange={(checked) =>
                              setFormData({ ...formData, slackEnabled: checked })
                            }
                          />
                          <Label htmlFor="slack-enabled" className="cursor-pointer">
                            {t('slack.enable')}
                          </Label>
                        </div>

                        {formData.slackEnabled && (
                          <div>
                            <Label htmlFor="slack-webhook">
                              {t('slack.webhookUrl')} <span className="text-red-500">*</span>
                            </Label>
                            <div className="relative">
                              <Input
                                id="slack-webhook"
                                type={showSlackWebhook ? 'text' : 'password'}
                                value={formData.slackWebhookUrl}
                                onChange={(e) =>
                                  setFormData({ ...formData, slackWebhookUrl: e.target.value })
                                }
                                placeholder={
                                  settings?.slackWebhookUrl
                                    ? t('slack.configuredPlaceholder')
                                    : t('slack.webhookPlaceholder')
                                }
                                required
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="absolute top-1/2 right-2 -translate-y-1/2"
                                onClick={() => setShowSlackWebhook(!showSlackWebhook)}
                              >
                                {showSlackWebhook ? t('common.hide') : t('common.show')}
                              </Button>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Telegram Integration */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center space-x-2 text-base">
                          <Send className="h-4 w-4" />
                          <span>{t('telegram.title')}</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex items-center space-x-3">
                          <Switch
                            id="telegram-enabled"
                            checked={formData.telegramEnabled}
                            onCheckedChange={(checked) =>
                              setFormData({ ...formData, telegramEnabled: checked })
                            }
                          />
                          <Label htmlFor="telegram-enabled" className="cursor-pointer">
                            {t('telegram.enable')}
                          </Label>
                        </div>

                        {formData.telegramEnabled && (
                          <div>
                            <Label htmlFor="telegram-token">
                              {t('telegram.botToken')} <span className="text-red-500">*</span>
                            </Label>
                            <div className="relative">
                              <Input
                                id="telegram-token"
                                type={showTelegramToken ? 'text' : 'password'}
                                value={formData.telegramBotToken}
                                onChange={(e) =>
                                  setFormData({ ...formData, telegramBotToken: e.target.value })
                                }
                                placeholder={
                                  settings?.telegramBotToken
                                    ? t('telegram.configuredPlaceholder')
                                    : t('telegram.tokenPlaceholder')
                                }
                                required
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="absolute top-1/2 right-2 -translate-y-1/2"
                                onClick={() => setShowTelegramToken(!showTelegramToken)}
                              >
                                {showTelegramToken ? t('common.hide') : t('common.show')}
                              </Button>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={updateSettingsMutation.isPending}>
                {updateSettingsMutation.isPending ? t('buttons.saving') : t('buttons.saveSettings')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <AlertCircle className="h-5 w-5 text-amber-600" />
            <span>{t('guide.title')}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 text-sm text-gray-600">
            <div>
              <h4 className="font-medium text-gray-900">{t('guide.slack.title')}</h4>
              <ol className="mt-1 list-inside list-decimal space-y-1">
                <li>{t('guide.slack.step1')}</li>
                <li>{t('guide.slack.step2')}</li>
                <li>{t('guide.slack.step3')}</li>
                <li>{t('guide.slack.step4')}</li>
              </ol>
            </div>
            <div>
              <h4 className="font-medium text-gray-900">{t('guide.telegram.title')}</h4>
              <ol className="mt-1 list-inside list-decimal space-y-1">
                <li>{t('guide.telegram.step1')}</li>
                <li>{t('guide.telegram.step2')}</li>
                <li>{t('guide.telegram.step3')}</li>
                <li>{t('guide.telegram.step4')}</li>
              </ol>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
