'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useAuth } from '@/lib/auth-context'
import { ApiError, apiClient, getErrorMessage } from '@/lib/api-client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface EnrollResponse {
  secret: string
  otpauthUri: string
  recoveryCodes: string[]
}

interface TotpToggleResponse {
  totpEnabled: boolean
}

interface RecoveryCodesResponse {
  recoveryCodes: string[]
}

interface ApiErrorState {
  code: string
  message: string
}

type SuccessKey = 'enrollStarted' | 'confirmed' | 'recoveryCodesRegenerated' | 'disabled'

const privilegedRoles = new Set(['ADMIN', 'SYSTEM_ADMIN'])

export default function SystemSecurityPage() {
  const t = useTranslations('admin.system.security.totp')
  const { user, loading, refreshUser } = useAuth()

  const [enrollment, setEnrollment] = useState<EnrollResponse | null>(null)
  const [confirmCode, setConfirmCode] = useState('')
  const [disableCode, setDisableCode] = useState('')
  const [disableRecoveryCode, setDisableRecoveryCode] = useState('')
  const [latestRecoveryCodes, setLatestRecoveryCodes] = useState<string[]>([])
  const [apiError, setApiError] = useState<ApiErrorState | null>(null)
  const [successKey, setSuccessKey] = useState<SuccessKey | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isPrivileged = user == null || privilegedRoles.has(user.role)

  const hasTotpEnabled = Boolean(user?.totpEnabled)
  const visibleRecoveryCodes = useMemo(() => {
    if (latestRecoveryCodes.length > 0) {
      return latestRecoveryCodes
    }

    return enrollment?.recoveryCodes ?? []
  }, [enrollment, latestRecoveryCodes])

  const clearMessages = () => {
    setApiError(null)
    setSuccessKey(null)
  }

  const successMessageByKey: Record<SuccessKey, string> = {
    enrollStarted: t('toast.enrollStarted'),
    confirmed: t('toast.confirmed'),
    recoveryCodesRegenerated: t('toast.recoveryCodesRegenerated'),
    disabled: t('toast.disabled'),
  }

  const setApiErrorFromUnknown = (error: unknown) => {
    if (error instanceof ApiError) {
      setApiError({
        code: error.code,
        message: error.message,
      })
      return
    }

    setApiError({
      code: t('apiError.unknownCode'),
      message: getErrorMessage(error),
    })
  }

  const handleEnrollmentStart = async () => {
    clearMessages()
    setIsSubmitting(true)
    try {
      const data = await apiClient.post<EnrollResponse>('/api/user/totp/enroll')
      setEnrollment(data)
      setLatestRecoveryCodes([])
      setConfirmCode('')
      setSuccessKey('enrollStarted')
    } catch (error) {
      setApiErrorFromUnknown(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirm = async () => {
    if (!confirmCode.trim()) {
      setApiError({
        code: t('apiError.validationCode'),
        message: t('validation.confirmCodeRequired'),
      })
      setSuccessKey(null)
      return
    }

    clearMessages()
    setIsSubmitting(true)
    try {
      await apiClient.post<TotpToggleResponse>('/api/user/totp/confirm', {
        code: confirmCode,
      })

      await refreshUser()
      setConfirmCode('')
      setSuccessKey('confirmed')
    } catch (error) {
      setApiErrorFromUnknown(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRegenerateRecoveryCodes = async () => {
    clearMessages()
    setIsSubmitting(true)
    try {
      const data = await apiClient.post<RecoveryCodesResponse>(
        '/api/user/totp/regenerate-recovery-codes'
      )
      setLatestRecoveryCodes(data.recoveryCodes)
      setEnrollment(null)
      setSuccessKey('recoveryCodesRegenerated')
    } catch (error) {
      setApiErrorFromUnknown(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDisable = async () => {
    if (!disableCode.trim() && !disableRecoveryCode.trim()) {
      setApiError({
        code: t('apiError.validationCode'),
        message: t('validation.disableCredentialRequired'),
      })
      setSuccessKey(null)
      return
    }

    clearMessages()
    setIsSubmitting(true)
    try {
      await apiClient.post<TotpToggleResponse>('/api/user/totp/disable', {
        code: disableCode || undefined,
        recoveryCode: disableRecoveryCode || undefined,
      })

      await refreshUser()
      setEnrollment(null)
      setLatestRecoveryCodes([])
      setDisableCode('')
      setDisableRecoveryCode('')
      setSuccessKey('disabled')
    } catch (error) {
      setApiErrorFromUnknown(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loading || !user) {
    return <div className="py-8 text-sm text-gray-600">{t('loading')}</div>
  }

  if (!isPrivileged) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('accessDenied')}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">{t('title')}</h2>
        <p className="text-gray-600">{t('description')}</p>
      </div>

      {successKey && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">{t('messages.successTitle')}</p>
          <p className="mt-1">{successMessageByKey[successKey]}</p>
        </div>
      )}

      {apiError && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-semibold">{t('messages.errorTitle')}</p>
          <p className="mt-1">
            <span className="font-semibold">{t('apiError.codeLabel')}</span> {apiError.code}
          </p>
          <p>
            <span className="font-semibold">{t('apiError.messageLabel')}</span> {apiError.message}
          </p>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t('status.title')}</CardTitle>
          <CardDescription>
            {hasTotpEnabled ? t('status.enabledDescription') : t('status.disabledDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm font-medium text-gray-900">
            {hasTotpEnabled ? t('status.enabled') : t('status.disabled')}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('enroll.title')}</CardTitle>
          <CardDescription>{t('enroll.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button type="button" onClick={handleEnrollmentStart} disabled={isSubmitting}>
            {t('buttons.startEnrollment')}
          </Button>

          {enrollment && (
            <div className="space-y-4 rounded-md border border-gray-200 p-4">
              <div>
                <Label>{t('enroll.secret')}</Label>
                <p className="mt-1 rounded bg-gray-100 px-2 py-1 font-mono text-sm break-all">
                  {enrollment.secret}
                </p>
              </div>

              <div>
                <Label>{t('enroll.otpauthUri')}</Label>
                <p className="mt-1 rounded bg-gray-100 px-2 py-1 text-xs break-all">
                  {enrollment.otpauthUri}
                </p>
              </div>

              <div>
                <Label htmlFor="totp-confirm-code">{t('confirm.label')}</Label>
                <Input
                  id="totp-confirm-code"
                  value={confirmCode}
                  onChange={(event) => setConfirmCode(event.target.value)}
                  placeholder={t('confirm.placeholder')}
                  inputMode="numeric"
                />
              </div>

              <Button type="button" onClick={handleConfirm} disabled={isSubmitting}>
                {t('buttons.confirm')}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {hasTotpEnabled && (
        <Card>
          <CardHeader>
            <CardTitle>{t('recoveryCodes.title')}</CardTitle>
            <CardDescription>{t('recoveryCodes.description')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button type="button" onClick={handleRegenerateRecoveryCodes} disabled={isSubmitting}>
              {t('buttons.regenerateRecoveryCodes')}
            </Button>

            <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              {t('recoveryCodes.shownOnceWarning')}
            </p>

            {visibleRecoveryCodes.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {visibleRecoveryCodes.map((code) => (
                  <div key={code} className="rounded bg-gray-100 px-3 py-2 font-mono text-sm">
                    {code}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {hasTotpEnabled && (
        <Card>
          <CardHeader>
            <CardTitle>{t('disable.title')}</CardTitle>
            <CardDescription>{t('disable.description')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="disable-code">{t('disable.codeLabel')}</Label>
              <Input
                id="disable-code"
                value={disableCode}
                onChange={(event) => setDisableCode(event.target.value)}
                placeholder={t('disable.codePlaceholder')}
                inputMode="numeric"
              />
            </div>

            <div>
              <Label htmlFor="disable-recovery-code">{t('disable.recoveryCodeLabel')}</Label>
              <Input
                id="disable-recovery-code"
                value={disableRecoveryCode}
                onChange={(event) => setDisableRecoveryCode(event.target.value)}
                placeholder={t('disable.recoveryCodePlaceholder')}
              />
            </div>

            <Button
              type="button"
              variant="destructive"
              onClick={handleDisable}
              disabled={isSubmitting}
            >
              {t('buttons.disable')}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
