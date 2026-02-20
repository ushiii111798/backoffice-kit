import { AuthUser } from './auth'

/**
 * Check if a user has a specific permission
 * System admins always have all permissions
 */
export function hasPermission(user: AuthUser, permission: string): boolean {
  if (!user || !user.permissions) return false
  return user.role === 'SYSTEM_ADMIN' || user.permissions.includes(permission as never)
}

/**
 * Check if a user has any of the specified permissions
 * System admins always have all permissions
 */
export function hasAnyPermission(user: AuthUser, permissions: string[]): boolean {
  if (!user || !user.permissions) return false
  if (user.role === 'SYSTEM_ADMIN') return true
  return permissions.some((permission) => user.permissions.includes(permission as never))
}

/**
 * Check if a user has all of the specified permissions
 * System admins always have all permissions
 */
export function hasAllPermissions(user: AuthUser, permissions: string[]): boolean {
  if (!user || !user.permissions) return false
  if (user.role === 'SYSTEM_ADMIN') return true
  return permissions.every((permission) => user.permissions.includes(permission as never))
}
