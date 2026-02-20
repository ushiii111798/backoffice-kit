import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { requireAuth } from '@/lib/middleware'
import { hashPassword } from '@/lib/auth'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { UserRole } from '@prisma/client'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

export const PUT = withErrorHandler(
  async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    const user = await requireAuth(request)

    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Unauthorized')
    }

    const body = await request.json()
    const { email, firstName, lastName, role, password, tenantId, phoneNumber } = body

    if (!email) {
      return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Email is required')
    }

    const params = await context.params

    // Get existing user to check permissions
    const existingUser = await db.user.findFirst({
      where: {
        id: params.id,
        ...(user.role === UserRole.ADMIN && { tenantId: user.tenantId }),
      },
    })

    if (!existingUser) {
      return apiError(ERROR_CODE.NOT_FOUND, 'User not found')
    }

    // Validate role permissions
    if (user.role === UserRole.ADMIN && role === UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Cannot assign system admin role')
    }

    // Check if phone number is already verified by another user
    if (phoneNumber && phoneNumber !== existingUser.phoneNumber) {
      const existingUserWithPhone = await db.user.findFirst({
        where: {
          phoneNumber,
          phoneVerified: true,
          isActive: true,
          NOT: { id: params.id },
        },
      })

      if (existingUserWithPhone) {
        return apiError(
          ERROR_CODE.ALREADY_EXISTS,
          'This phone number is already verified by another user'
        )
      }
    }

    // Prepare update data
    const updateData: {
      email: string
      firstName: string | null
      lastName: string | null
      role: UserRole
      tenantId?: string
      passwordHash?: string
      phoneNumber?: string | null
      phoneVerified?: boolean
      phoneVerifiedAt?: Date | null
    } = {
      email,
      firstName: firstName || null,
      lastName: lastName || null,
      role,
    }

    // Handle phone number updates
    if (phoneNumber !== undefined) {
      if (phoneNumber === null || phoneNumber === '') {
        // Clear phone number
        updateData.phoneNumber = null
        updateData.phoneVerified = false
        updateData.phoneVerifiedAt = null
      } else if (phoneNumber !== existingUser.phoneNumber) {
        // Set new phone number (admin-set, so considered verified)
        updateData.phoneNumber = phoneNumber
        updateData.phoneVerified = true
        updateData.phoneVerifiedAt = new Date()
      }
    }

    // Only system admins can change tenant assignment
    if (user.role === UserRole.SYSTEM_ADMIN && tenantId) {
      updateData.tenantId = tenantId
    }

    // Update password if provided
    if (password) {
      updateData.passwordHash = await hashPassword(password)
    }

    const updatedUser = await db.user.update({
      where: {
        id: params.id,
      },
      data: updateData,
    })

    // Log update action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.UPDATE,
      RESOURCES.USER,
      updatedUser.id,
      `User ${user.email} updated user ${updatedUser.email}`,
      {
        updatedUserEmail: updatedUser.email,
        updatedUserRole: updatedUser.role,
        updatedFields: Object.keys(updateData),
        passwordChanged: !!password,
      },
      request
    )

    // Remove password hash from response
    const { passwordHash: _passwordHash, ...userWithoutPassword } = updatedUser
    return apiSuccess(userWithoutPassword)
  }
)

export const DELETE = withErrorHandler(
  async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    const user = await requireAuth(request)

    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Unauthorized')
    }

    const params = await context.params

    // Get existing user to check permissions
    const existingUser = await db.user.findFirst({
      where: {
        id: params.id,
        ...(user.role === UserRole.ADMIN && { tenantId: user.tenantId }),
      },
    })

    if (!existingUser) {
      return apiError(ERROR_CODE.NOT_FOUND, 'User not found')
    }

    // Prevent self-deletion
    if (existingUser.id === user.id) {
      return apiError(ERROR_CODE.VALIDATION_ERROR, 'Cannot delete your own account')
    }

    // Soft delete by setting isActive to false
    const deletedUser = await db.user.update({
      where: {
        id: params.id,
      },
      data: {
        isActive: false,
      },
    })

    // Log delete action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.DELETE,
      RESOURCES.USER,
      deletedUser.id,
      `User ${user.email} deleted user ${deletedUser.email}`,
      {
        deletedUserEmail: deletedUser.email,
        deletedUserRole: deletedUser.role,
      },
      request
    )

    return apiSuccess({ message: 'User deleted successfully' })
  }
)
