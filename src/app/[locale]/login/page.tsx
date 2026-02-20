'use client'

import { useState, useEffect, Suspense } from 'react'
import { useAuth } from '@/lib/auth-context'
import { useTenantByDomain } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSearchParams } from 'next/navigation'
import { Shield, Loader2 } from 'lucide-react'
import { errorLogger } from '@/lib/logger'
import { useTranslations } from 'next-intl'

function LoginPageContent() {
  const t = useTranslations()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [domain, setDomain] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showSSOInput, setShowSSOInput] = useState(false)
  const { login } = useAuth()
  const searchParams = useSearchParams()

  // Use React Query for domain checking
  const { isLoading: checkingDomain, refetch: checkDomain } = useTenantByDomain(domain)

  useEffect(() => {
    const errorParam = searchParams.get('error')
    if (errorParam === 'saml_auth_failed') {
      setError(t('auth.ssoNotConfigured'))
    }
  }, [searchParams, t])

  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await login(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.authenticationFailed'))
    } finally {
      setLoading(false)
    }
  }

  const handleSSOClick = () => {
    setShowSSOInput(true)
    setError('')
  }

  const handleBackToLogin = () => {
    setShowSSOInput(false)
    setDomain('')
    setError('')
  }

  const handleSSOLogin = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!domain) {
      setError(t('auth.organizationDomain'))
      return
    }

    setError('')

    try {
      // Check domain will be triggered by React Query when domain changes
      const result = await checkDomain()

      if (result.data && result.data.settings && result.data.settings.samlEnabled) {
        // Redirect to SSO login
        window.location.href = `/api/auth/saml/login/${result.data.id}`
      } else {
        setError(t('auth.ssoNotConfigured'))
      }
    } catch (error) {
      errorLogger.error('Failed to check domain:', error)
      setError(t('auth.authenticationFailed'))
    }
  }

  if (showSSOInput) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>{t('auth.signInWithSSO')}</CardTitle>
            <CardDescription>{t('auth.ssoDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSSOLogin} className="space-y-4">
              {error && (
                <div className="rounded-md bg-red-50 p-3">
                  <div className="text-sm text-red-600">{error}</div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="domain">{t('auth.organizationDomain')}</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="domain"
                    type="text"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    placeholder="example.com"
                    required
                    autoFocus
                  />
                </div>
                <p className="text-xs text-gray-500">{t('auth.ssoDescription')}</p>
              </div>

              <div className="space-y-2">
                <Button type="submit" className="w-full" disabled={checkingDomain || !domain}>
                  {checkingDomain ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('common.loading')}
                    </>
                  ) : (
                    <>
                      <Shield className="mr-2 h-4 w-4" />
                      {t('auth.signInWithSSO')}
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleBackToLogin}
                >
                  {t('common.back')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{t('auth.signIn')}</CardTitle>
          <CardDescription>{t('auth.signInDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleEmailPasswordLogin} className="space-y-4">
            {error && (
              <div className="rounded-md bg-red-50 p-3">
                <div className="text-sm text-red-600">{error}</div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">{t('auth.email')}</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{t('auth.password')}</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            <div className="space-y-2">
              <Button type="submit" className="w-full" disabled={loading || !email || !password}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('common.loading')}
                  </>
                ) : (
                  t('auth.signInButton')
                )}
              </Button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-gray-500">Or</span>
                </div>
              </div>

              <Button type="button" variant="outline" className="w-full" onClick={handleSSOClick}>
                <Shield className="mr-2 h-4 w-4" />
                {t('auth.loginWithSSO')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  )
}
