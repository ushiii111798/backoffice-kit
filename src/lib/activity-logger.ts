import { db } from './database'
import { NextRequest } from 'next/server'
import { ActivityAction, ActivityResource } from '@prisma/client'
import { logger } from './logger'

export interface ActivityLogEntry {
  tenantId: string
  userId?: string
  action: ActivityAction
  resource: ActivityResource
  resourceId?: string
  description: string
  metadata?: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
  success?: boolean
  errorMessage?: string
}

export class ActivityLogger {
  async log(entry: ActivityLogEntry): Promise<void> {
    try {
      await db.activityLog.create({
        data: {
          tenantId: entry.tenantId,
          userId: entry.userId || null,
          action: entry.action,
          resource: entry.resource,
          resourceId: entry.resourceId || null,
          description: entry.description,
          metadata: entry.metadata ? JSON.parse(JSON.stringify(entry.metadata)) : undefined,
          ipAddress: entry.ipAddress || null,
          userAgent: entry.userAgent || null,
          success: entry.success ?? true,
          errorMessage: entry.errorMessage || null,
        },
      })
    } catch (error) {
      logger.error('Failed to log activity', error)
      // Don't throw error to prevent breaking the main flow
    }
  }

  async logUserAction(
    tenantId: string,
    userId: string,
    action: ActivityAction,
    resource: ActivityResource,
    resourceId: string | undefined,
    description: string,
    metadata?: Record<string, unknown>,
    request?: NextRequest
  ): Promise<void> {
    const ipAddress = this.getClientIp(request)
    const userAgent = request?.headers.get('user-agent') || undefined

    await this.log({
      tenantId,
      userId,
      action,
      resource,
      resourceId,
      description,
      metadata,
      ipAddress,
      userAgent,
      success: true,
    })
  }

  async logSystemAction(
    tenantId: string,
    action: ActivityAction,
    resource: ActivityResource,
    resourceId: string | undefined,
    description: string,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.log({
      tenantId,
      action,
      resource,
      resourceId,
      description,
      metadata,
      success: true,
    })
  }

  async logError(
    tenantId: string,
    userId: string | undefined,
    action: ActivityAction,
    resource: ActivityResource,
    resourceId: string | undefined,
    description: string,
    errorMessage: string,
    metadata?: Record<string, unknown>,
    request?: NextRequest
  ): Promise<void> {
    const ipAddress = this.getClientIp(request)
    const userAgent = request?.headers.get('user-agent') || undefined

    await this.log({
      tenantId,
      userId,
      action,
      resource,
      resourceId,
      description,
      metadata,
      ipAddress,
      userAgent,
      success: false,
      errorMessage,
    })
  }

  async logAuth(
    tenantId: string,
    userId: string | undefined,
    action: ActivityAction,
    description: string,
    metadata?: Record<string, unknown>,
    request?: NextRequest
  ): Promise<void> {
    const ipAddress = this.getClientIp(request)
    const userAgent = request?.headers.get('user-agent') || undefined

    await this.log({
      tenantId,
      userId,
      action,
      resource: ActivityResource.AUTH,
      description,
      metadata,
      ipAddress,
      userAgent,
      success: true,
    })
  }

  private getClientIp(request?: NextRequest): string | undefined {
    if (!request) return undefined

    // Try various headers for getting client IP
    const forwardedFor = request.headers.get('x-forwarded-for')
    const realIp = request.headers.get('x-real-ip')
    const cfConnectingIp = request.headers.get('cf-connecting-ip')

    if (forwardedFor) {
      return forwardedFor.split(',')[0].trim()
    }

    if (realIp) {
      return realIp
    }

    if (cfConnectingIp) {
      return cfConnectingIp
    }

    return undefined
  }
}

// Re-export enums for convenience
export { ActivityAction as ACTIONS, ActivityResource as RESOURCES }

export const activityLogger = new ActivityLogger()

// Helper function for direct logging
export async function logActivityAction(entry: {
  tenantId: string
  userId?: string
  action: ActivityAction
  resource: ActivityResource
  resourceId?: string
  description: string
  metadata?: string
  ipAddress?: string
  userAgent?: string
}): Promise<void> {
  await activityLogger.log({
    tenantId: entry.tenantId,
    userId: entry.userId,
    action: entry.action,
    resource: entry.resource,
    resourceId: entry.resourceId,
    description: entry.description,
    metadata: entry.metadata ? JSON.parse(entry.metadata) : undefined,
    ipAddress: entry.ipAddress,
    userAgent: entry.userAgent,
    success: true,
  })
}

// Export alias for backward compatibility
export const logActivity = activityLogger.log.bind(activityLogger)
