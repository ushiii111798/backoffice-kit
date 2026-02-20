import { NextRequest, NextResponse } from 'next/server'
import { verifyToken, AuthUser } from './auth'
import { UserRole } from '@prisma/client'
import { AppError, ERROR_CODE } from './errors'

export async function authenticate(
  request: NextRequest
): Promise<{ user: AuthUser | null; response?: NextResponse }> {
  const token =
    request.headers.get('authorization')?.replace('Bearer ', '') ||
    request.cookies.get('auth-token')?.value

  if (!token) {
    return { user: null }
  }

  const user = await verifyToken(token)

  if (!user) {
    return {
      user: null,
      response: NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 }),
    }
  }

  return { user }
}

export async function requireAuth(request: NextRequest): Promise<AuthUser> {
  const { user, response } = await authenticate(request)

  if (!user || response) {
    throw new AppError(ERROR_CODE.UNAUTHORIZED, 'Authentication required')
  }

  return user
}

export async function requireAuthWithRoles(
  request: NextRequest,
  allowedRoles?: string[]
): Promise<{ success: true; user: AuthUser } | { success: false; error: string }> {
  try {
    const user = await requireAuth(request)

    if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
      return { success: false, error: 'Insufficient permissions' }
    }

    return { success: true, user }
  } catch {
    return { success: false, error: 'Authentication required' }
  }
}

export async function requireRole(user: AuthUser, role: UserRole | string): Promise<void> {
  // System admin has access to everything
  if (user.role === UserRole.SYSTEM_ADMIN) {
    return
  }

  // Check if the user has the required role
  if (user.role !== role) {
    throw new AppError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Insufficient permissions')
  }
}
