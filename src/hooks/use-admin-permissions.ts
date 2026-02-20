import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { UserPermission, UserRole } from '@prisma/client'

export interface UserWithPermissions {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  role: UserRole
  permissions: UserPermission[]
}

export function useAdminUsers() {
  return useQuery({
    queryKey: ['admin-users-permissions'],
    queryFn: async () => {
      const response = await fetch('/api/admin/users', {
        credentials: 'include',
      })
      if (!response.ok) throw new Error('Failed to fetch users')
      const data = await response.json()
      return (data.data?.users || []) as UserWithPermissions[]
    },
  })
}

export function useAddPermission() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ userId, permission }: { userId: string; permission: UserPermission }) => {
      const response = await fetch(`/api/admin/users/${userId}/permissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permission }),
        credentials: 'include',
      })
      if (!response.ok) throw new Error('Failed to add permission')
      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users-permissions'] })
    },
  })
}

export function useRemovePermission() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ userId, permission }: { userId: string; permission: UserPermission }) => {
      const response = await fetch(`/api/admin/users/${userId}/permissions`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permission }),
        credentials: 'include',
      })
      if (!response.ok) throw new Error('Failed to remove permission')
      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users-permissions'] })
    },
  })
}
