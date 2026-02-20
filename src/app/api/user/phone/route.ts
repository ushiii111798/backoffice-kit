import { NextRequest, NextResponse } from 'next/server'
import { withAuth, AuthUser } from '@/lib/api-logger-middleware'
import { db } from '@/lib/database'
import { logger } from '@/lib/logger'
import { z } from 'zod'

const updatePhoneSchema = z.object({
  phoneNumber: z
    .string()
    .min(10)
    .max(20)
    .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format'),
})

async function updatePhoneHandler(
  request: NextRequest,
  user: AuthUser,
  _context: { params: Promise<Record<string, string>> }
) {
  try {
    const body = await request.json()
    const { phoneNumber } = updatePhoneSchema.parse(body)

    // Update user's phone number (unverified)
    const updatedUser = await db.user.update({
      where: { id: user.id },
      data: {
        phoneNumber,
        phoneVerified: false,
        phoneVerifiedAt: null,
      },
      select: {
        id: true,
        email: true,
        phoneNumber: true,
        phoneVerified: true,
        phoneVerifiedAt: true,
      },
    })

    logger.info('User phone number updated', {
      userId: user.id,
      phoneNumber: phoneNumber.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'), // Mask for logging
    })

    return NextResponse.json({
      success: true,
      user: updatedUser,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid phone number format',
          errors: error.issues,
        },
        { status: 400 }
      )
    }

    logger.error('Error updating user phone number', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to update phone number',
      },
      { status: 500 }
    )
  }
}

async function getPhoneHandler(
  _request: NextRequest,
  user: AuthUser,
  _context: { params: Promise<Record<string, string>> }
) {
  try {
    const userData = await db.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        phoneNumber: true,
        phoneVerified: true,
        phoneVerifiedAt: true,
      },
    })

    if (!userData) {
      return NextResponse.json(
        {
          success: false,
          message: 'User not found',
        },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      user: userData,
    })
  } catch (error) {
    logger.error('Error fetching user phone info', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch phone information',
      },
      { status: 500 }
    )
  }
}

export const PUT = withAuth(updatePhoneHandler)
export const GET = withAuth(getPhoneHandler)
