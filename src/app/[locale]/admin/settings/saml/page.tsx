'use client'

import { useAuth } from '@/lib/auth-context'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

export default function TenantAdminSamlRedirect() {
  const { user } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (user) {
      // Redirect to the tenant's SAML configuration page
      router.replace(`/admin/tenants/${user.tenantId}/saml`)
    }
  }, [user, router])

  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-center">
        <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
        <p className="mt-4 text-gray-600">Redirecting to SAML settings...</p>
      </div>
    </div>
  )
}
