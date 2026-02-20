'use client'

import { useAuth } from '@/lib/auth-context'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Navigation } from '@/components/navigation'
import { AdminSidebar } from '@/components/admin/admin-sidebar'
import { UserRole } from '@prisma/client'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (
      !loading &&
      (!user || (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN))
    ) {
      router.push('/')
    }
  }, [user, loading, router])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user || (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN)) {
    return null
  }

  return (
    <div className="h-screen bg-gray-50">
      <Navigation />
      <div className="flex h-[calc(100vh-4rem)]">
        <AdminSidebar />
        <main className="flex-1 overflow-y-auto p-8">{children}</main>
      </div>
    </div>
  )
}
