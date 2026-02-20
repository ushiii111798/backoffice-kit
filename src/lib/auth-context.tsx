'use client'

import { createContext, useContext, ReactNode } from 'react'
import { UserRole, UserPermission } from '@prisma/client'
import { useCurrentUser, useLogin, useLogout } from '@/hooks/use-auth'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { queryKeys } from '@/lib/react-query-config'

// Re-export for convenience
export { UserRole, UserPermission }

export interface AuthUser {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  role: UserRole
  timezone: string
  tenantId: string
  tenant: {
    id: string
    name: string
    domain: string | null
  }
  permissions: UserPermission[]
  phoneNumber: string | null
  phoneVerified: boolean
  phoneVerifiedAt: Date | null
  totpEnabled: boolean
}

// Re-export User type for backward compatibility
export type User = AuthUser

interface AuthContextType {
  user: AuthUser | null
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  updateTimezone: (timezone: string) => Promise<void>
  refreshUser: () => Promise<void>
  loading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const { data: user, isLoading } = useCurrentUser()
  const loginMutation = useLogin()
  const logoutMutation = useLogout()
  const queryClient = useQueryClient()

  const updateTimezoneMutation = useMutation({
    mutationFn: (timezone: string) => apiClient.patch<AuthUser>('/api/auth/me', { timezone }),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.me, data)
    },
  })

  const login = async (email: string, password: string) => {
    await loginMutation.mutateAsync({ email, password })
  }

  const logout = async () => {
    await logoutMutation.mutateAsync()
  }

  const updateTimezone = async (timezone: string) => {
    await updateTimezoneMutation.mutateAsync(timezone)
  }

  const refreshUser = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.me })
  }

  return (
    <AuthContext.Provider
      value={{
        user: user || null,
        login,
        logout,
        updateTimezone,
        refreshUser,
        loading: isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
