'use client'

import { useState, useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { useTenantSamlConfig, useUpdateTenantSamlConfig } from '@/hooks/use-tenant-settings'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Shield, Settings, Key, ExternalLink, AlertCircle, Upload, Link } from 'lucide-react'
import { toast } from 'sonner'
import type { SamlConfig } from '@/hooks/use-tenant-settings'

interface SamlConfigProps {
  tenantId: string
}

const DEFAULT_FORM_DATA: Partial<SamlConfig> = {
  enabled: false,
  entryPoint: '',
  issuer: '',
  cert: '',
  acceptedClockSkewMs: -1,
  identifierFormat: 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
  signatureAlgorithm: 'sha256',
  digestAlgorithm: 'sha256',
  attributeMapping: {
    email: 'email',
    name: 'name',
  },
}

export default function SamlConfig({ tenantId }: SamlConfigProps) {
  const t = useTranslations()
  const [formData, setFormData] = useState<Partial<SamlConfig>>(DEFAULT_FORM_DATA)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [metadataUrl, setMetadataUrl] = useState('')
  const [isImporting, setIsImporting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { data: config, isLoading } = useTenantSamlConfig(tenantId)
  const updateConfigMutation = useUpdateTenantSamlConfig(tenantId)

  const importMetadata = async (source: { url?: string; xml?: string }) => {
    setIsImporting(true)
    try {
      const response = await fetch(`/api/admin/tenants/${tenantId}/saml/metadata`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          metadataUrl: source.url,
          metadataXml: source.xml,
        }),
        credentials: 'include',
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}: Failed to import metadata`)
      }

      const parsed = data.data || data
      // Update form with parsed values
      setFormData((prev) => ({
        ...prev,
        enabled: true,
        entryPoint: parsed.entryPoint,
        issuer: parsed.issuer,
        cert: parsed.cert,
        signatureAlgorithm: parsed.signatureAlgorithm,
        digestAlgorithm: parsed.digestAlgorithm,
      }))

      toast.success(t('saml.importMetadata.success'))
      setMetadataUrl('')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('saml.importMetadata.error'))
    } finally {
      setIsImporting(false)
    }
  }

  const handleMetadataUrlImport = () => {
    if (!metadataUrl) {
      toast.error(t('saml.importMetadata.enterUrl'))
      return
    }
    importMetadata({ url: metadataUrl })
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (
      file.type !== 'text/xml' &&
      file.type !== 'application/xml' &&
      !file.name.endsWith('.xml')
    ) {
      toast.error(t('saml.importMetadata.uploadXmlFile'))
      return
    }

    try {
      const content = await file.text()
      importMetadata({ xml: content })
    } catch {
      toast.error(t('saml.importMetadata.readFileError'))
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  useEffect(() => {
    if (config) {
      setFormData({
        enabled: config.enabled,
        entryPoint: config.entryPoint || '',
        issuer: config.issuer || '',
        cert: config.cert || '',
        acceptedClockSkewMs: config.acceptedClockSkewMs ?? -1,
        identifierFormat:
          config.identifierFormat || 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
        signatureAlgorithm: config.signatureAlgorithm || 'sha256',
        digestAlgorithm: config.digestAlgorithm || 'sha256',
        attributeMapping: config.attributeMapping || {
          email: 'email',
          name: 'name',
        },
      })
    }
  }, [config])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    updateConfigMutation.mutate(formData, {
      onSuccess: () => {
        toast.success(t('saml.actions.updateSuccess'))
      },
      onError: (error) => {
        toast.error(error.message || t('saml.actions.updateError'))
      },
    })
  }

  const getCallbackUrl = () => {
    const baseUrl = window.location.origin
    return `${baseUrl}/api/auth/saml/callback/${tenantId}`
  }

  const generateMetadataUrl = () => {
    const baseUrl = window.location.origin
    return `${baseUrl}/api/auth/saml/metadata/${tenantId}`
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">{t('saml.loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{t('saml.title')}</h2>
          <p className="text-gray-600">{t('saml.description')}</p>
        </div>
        <div className="flex items-center space-x-2">
          <Shield className="h-5 w-5 text-blue-600" />
          <Badge variant={formData.enabled ? 'default' : 'secondary'}>
            {formData.enabled ? t('saml.enabled') : t('saml.disabled')}
          </Badge>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Settings className="h-5 w-5" />
            <span>{t('saml.settings')}</span>
          </CardTitle>
          <CardDescription>{t('saml.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Enable SAML */}
            <div className="flex items-center space-x-3">
              <Switch
                id="saml-enabled"
                checked={formData.enabled}
                onCheckedChange={(checked) => setFormData({ ...formData, enabled: checked })}
              />
              <Label htmlFor="saml-enabled" className="text-sm font-medium">
                {t('settings.authSecurity.sso.title')}
              </Label>
            </div>

            {/* Metadata Import Section */}
            <div className="space-y-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
              <div>
                <h3 className="text-sm font-medium text-gray-900">
                  {t('saml.importMetadata.title')}
                </h3>
                <p className="mt-1 text-sm text-gray-600">{t('saml.description')}</p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* URL Import */}
                <div className="space-y-2">
                  <Label htmlFor="metadata-url" className="text-sm">
                    {t('saml.fields.metadataUrl')}
                  </Label>
                  <div className="flex space-x-2">
                    <Input
                      id="metadata-url"
                      type="url"
                      value={metadataUrl}
                      onChange={(e) => setMetadataUrl(e.target.value)}
                      placeholder={t('saml.importMetadata.urlPlaceholder')}
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleMetadataUrlImport}
                      disabled={isImporting || !metadataUrl}
                    >
                      <Link className="mr-2 h-4 w-4" />
                      {t('saml.importMetadata.import')}
                    </Button>
                  </div>
                </div>

                {/* File Upload */}
                <div className="space-y-2">
                  <Label htmlFor="metadata-file" className="text-sm">
                    {t('saml.importMetadata.uploadXml')}
                  </Label>
                  <div>
                    <input
                      ref={fileInputRef}
                      id="metadata-file"
                      type="file"
                      accept=".xml,application/xml,text/xml"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isImporting}
                      className="w-full"
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      {t('saml.importMetadata.uploadXml')}
                    </Button>
                  </div>
                </div>
              </div>

              {isImporting && (
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-blue-600"></div>
                  <span>{t('saml.importMetadata.importing')}</span>
                </div>
              )}
            </div>

            {/* Basic Configuration */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="saml-entry-point">
                  {t('saml.fields.entryPoint')} <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="saml-entry-point"
                  value={formData.entryPoint}
                  onChange={(e) => setFormData({ ...formData, entryPoint: e.target.value })}
                  placeholder={t('saml.fields.entryPointPlaceholder')}
                  required={formData.enabled}
                  disabled={!formData.enabled}
                />
                <p className="mt-1 text-sm text-gray-500">{t('saml.description')}</p>
              </div>

              <div>
                <Label htmlFor="saml-issuer">
                  {t('saml.fields.issuer')} <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="saml-issuer"
                  value={formData.issuer}
                  onChange={(e) => setFormData({ ...formData, issuer: e.target.value })}
                  placeholder={t('saml.fields.issuerPlaceholder')}
                  required={formData.enabled}
                  disabled={!formData.enabled}
                />
                <p className="mt-1 text-sm text-gray-500">{t('saml.fields.issuerDescription')}</p>
              </div>
            </div>

            {/* Callback URL */}
            <div>
              <Label htmlFor="saml-callback-url">{t('saml.fields.callbackUrl')}</Label>
              <div className="flex space-x-2">
                <Input id="saml-callback-url" value={getCallbackUrl()} readOnly disabled />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(getCallbackUrl())
                    toast.success(t('saml.actions.copiedToClipboard'))
                  }}
                >
                  {t('common.copy')}
                </Button>
              </div>
              <p className="mt-1 text-sm text-gray-500">{t('saml.description')}</p>
            </div>

            {/* Certificate */}
            <div>
              <Label htmlFor="saml-cert">
                {t('saml.fields.certificate')} <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="saml-cert"
                value={formData.cert || ''}
                onChange={(e) => setFormData({ ...formData, cert: e.target.value })}
                placeholder={t('saml.fields.certificatePlaceholder')}
                rows={6}
                required={formData.enabled}
                disabled={!formData.enabled}
              />
              <p className="mt-1 text-sm text-gray-500">{t('saml.description')}</p>
            </div>

            {/* Metadata URL */}
            {formData.enabled && (
              <div className="rounded-lg border border-gray-200 p-4">
                <div className="flex items-center space-x-2">
                  <ExternalLink className="h-4 w-4 text-blue-600" />
                  <Label className="text-sm font-medium">
                    {t('saml.fields.serviceProviderMetadata')}
                  </Label>
                </div>
                <p className="mt-1 text-sm text-gray-500">{t('saml.description')}</p>
                <div className="mt-2 flex items-center space-x-2">
                  <Input value={generateMetadataUrl()} readOnly className="font-mono text-sm" />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(generateMetadataUrl())
                      toast.success(t('saml.actions.copiedToClipboard'))
                    }}
                  >
                    {t('common.copy')}
                  </Button>
                </div>
              </div>
            )}

            {/* Advanced Settings */}
            <div className="space-y-4">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center space-x-2"
              >
                <Settings className="h-4 w-4" />
                <span>{t('saml.advanced.title')}</span>
              </Button>

              {showAdvanced && (
                <div className="space-y-4 border-l-2 border-gray-200 pl-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <Label htmlFor="saml-identifier-format">
                        {t('saml.advanced.nameIdFormat')}
                      </Label>
                      <Input
                        id="saml-identifier-format"
                        value={formData.identifierFormat || ''}
                        onChange={(e) =>
                          setFormData({ ...formData, identifierFormat: e.target.value })
                        }
                        placeholder={t('saml.advanced.nameIdFormatPlaceholder')}
                        disabled={!formData.enabled}
                      />
                    </div>

                    <div>
                      <Label htmlFor="saml-signature-algorithm">
                        {t('saml.advanced.signatureAlgorithm')}
                      </Label>
                      <Input
                        id="saml-signature-algorithm"
                        value={formData.signatureAlgorithm || ''}
                        onChange={(e) =>
                          setFormData({ ...formData, signatureAlgorithm: e.target.value })
                        }
                        placeholder={t('saml.advanced.signatureAlgorithmPlaceholder')}
                        disabled={!formData.enabled}
                      />
                    </div>

                    <div>
                      <Label htmlFor="saml-digest-algorithm">
                        {t('saml.advanced.digestAlgorithm')}
                      </Label>
                      <Input
                        id="saml-digest-algorithm"
                        value={formData.digestAlgorithm || ''}
                        onChange={(e) =>
                          setFormData({ ...formData, digestAlgorithm: e.target.value })
                        }
                        placeholder={t('saml.advanced.digestAlgorithmPlaceholder')}
                        disabled={!formData.enabled}
                      />
                    </div>

                    <div>
                      <Label htmlFor="saml-clock-skew">{t('saml.advanced.clockSkew')}</Label>
                      <Input
                        id="saml-clock-skew"
                        type="number"
                        value={formData.acceptedClockSkewMs || -1}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            acceptedClockSkewMs: parseInt(e.target.value),
                          })
                        }
                        disabled={!formData.enabled}
                      />
                    </div>
                  </div>

                  {/* Attribute Mapping */}
                  <div>
                    <Label className="mb-2 block">{t('saml.advanced.attributeMapping')}</Label>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <Label htmlFor="attr-map-email" className="text-sm">
                          {t('saml.advanced.emailAttribute')}
                        </Label>
                        <Input
                          id="attr-map-email"
                          value={formData.attributeMapping?.email || ''}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              attributeMapping: {
                                ...(formData.attributeMapping || { email: 'email', name: 'name' }),
                                email: e.target.value,
                              },
                            })
                          }
                          placeholder={t('saml.advanced.emailAttributePlaceholder')}
                          disabled={!formData.enabled}
                        />
                      </div>
                      <div>
                        <Label htmlFor="attr-map-name" className="text-sm">
                          {t('saml.advanced.nameAttribute')}
                        </Label>
                        <Input
                          id="attr-map-name"
                          value={formData.attributeMapping?.name || ''}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              attributeMapping: {
                                ...(formData.attributeMapping || { email: 'email', name: 'name' }),
                                name: e.target.value,
                              },
                            })
                          }
                          placeholder={t('saml.advanced.nameAttributePlaceholder')}
                          disabled={!formData.enabled}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Submit Button */}
            <div className="flex justify-end space-x-2">
              <Button type="submit" disabled={updateConfigMutation.isPending}>
                {updateConfigMutation.isPending
                  ? t('saml.actions.saving')
                  : t('saml.actions.saveConfiguration')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Test Section */}
      {formData.enabled && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Key className="h-5 w-5" />
              <span>{t('saml.actions.testConfiguration')}</span>
            </CardTitle>
            <CardDescription>{t('saml.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <AlertCircle className="mt-0.5 h-5 w-5 text-amber-500" />
                <div>
                  <p className="text-sm font-medium">{t('saml.actions.testInstructions')}</p>
                  <p className="text-sm text-gray-600">
                    1. {t('saml.actions.saveConfiguration')}
                    <br />
                    2. {t('saml.description')}
                    <br />
                    3. {t('saml.description')}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  window.open(`/api/auth/saml/login/${tenantId}`, '_blank')
                }}
                disabled={!formData.enabled}
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                {t('auth.signInWithSSO')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
