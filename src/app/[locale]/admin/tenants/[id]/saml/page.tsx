'use client'

import { useAuth } from '@/lib/auth-context'
import { useParams } from 'next/navigation'
import SamlConfig from '@/components/admin/saml-config'
import { UserRole } from '@prisma/client'

export default function TenantSamlConfigPage() {
  const { user } = useAuth()
  const params = useParams()
  const tenantId = params.id as string

  // Check if user has permission to configure SAML for this tenant
  const hasPermission =
    user?.role === UserRole.SYSTEM_ADMIN ||
    (user?.role === UserRole.ADMIN && user?.tenantId === tenantId)

  if (!hasPermission) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <h3 className="mt-2 text-sm font-medium text-gray-900">Access Denied</h3>
          <p className="mt-1 text-sm text-gray-500">
            You don&apos;t have permission to configure SAML for this tenant.
          </p>
        </div>
      </div>
    )
  }

  return <SamlConfig tenantId={tenantId} />
}
