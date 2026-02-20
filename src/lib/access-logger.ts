/**
 * Access logger for API route logging
 * Tracks HTTP requests, responses, and performance metrics
 */

import { NextRequest, NextResponse } from 'next/server'
import { logger } from './logger'

export interface AccessLogEntry {
  method: string
  url: string
  path: string
  query: Record<string, string | string[]>
  userAgent?: string
  ip?: string
  referer?: string
  userId?: string
  tenantId?: string
  statusCode: number
  responseTime: number
  responseSize?: number
  error?: string
  timestamp: string
}

export class AccessLogger {
  private static instance: AccessLogger
  private requestStartTimes = new Map<string, number>()

  private constructor() {}

  static getInstance(): AccessLogger {
    if (!AccessLogger.instance) {
      AccessLogger.instance = new AccessLogger()
    }
    return AccessLogger.instance
  }

  /**
   * Log the start of a request
   */
  logRequestStart(request: NextRequest): string {
    const requestId = this.generateRequestId()
    const startTime = Date.now()

    this.requestStartTimes.set(requestId, startTime)

    const method = request.method
    const url = request.url
    const path = new URL(url).pathname
    const userAgent = request.headers.get('user-agent') || undefined
    const ip = this.getClientIP(request)
    const referer = request.headers.get('referer') || undefined

    logger.info('Request started', {
      requestId,
      method,
      url,
      path,
      userAgent,
      ip,
      referer,
      timestamp: new Date().toISOString(),
    })

    return requestId
  }

  /**
   * Log the completion of a request
   */
  logRequestComplete(
    request: NextRequest,
    response: NextResponse,
    requestId: string,
    options: {
      userId?: string
      tenantId?: string
      error?: string
    } = {}
  ): void {
    const endTime = Date.now()
    const startTime = this.requestStartTimes.get(requestId) || endTime
    const responseTime = endTime - startTime

    // Clean up the start time
    this.requestStartTimes.delete(requestId)

    const method = request.method
    const url = request.url
    const urlObj = new URL(url)
    const path = urlObj.pathname
    const query = Object.fromEntries(urlObj.searchParams.entries())
    const userAgent = request.headers.get('user-agent') || undefined
    const ip = this.getClientIP(request)
    const referer = request.headers.get('referer') || undefined
    const statusCode = response.status
    const responseSize = this.getResponseSize(response)

    const logEntry: AccessLogEntry = {
      method,
      url,
      path,
      query,
      userAgent,
      ip,
      referer,
      userId: options.userId,
      tenantId: options.tenantId,
      statusCode,
      responseTime,
      responseSize,
      error: options.error,
      timestamp: new Date().toISOString(),
    }

    // Log with appropriate level based on status code
    if (statusCode >= 500) {
      logger.error('Request completed with server error', logEntry)
    } else if (statusCode >= 400) {
      logger.warn('Request completed with client error', logEntry)
    } else {
      logger.info('Request completed successfully', logEntry)
    }
  }

  /**
   * Log a request error
   */
  logRequestError(
    request: NextRequest,
    requestId: string,
    error: Error,
    options: {
      userId?: string
      tenantId?: string
      statusCode?: number
    } = {}
  ): void {
    const endTime = Date.now()
    const startTime = this.requestStartTimes.get(requestId) || endTime
    const responseTime = endTime - startTime

    // Clean up the start time
    this.requestStartTimes.delete(requestId)

    const method = request.method
    const url = request.url
    const urlObj = new URL(url)
    const path = urlObj.pathname
    const query = Object.fromEntries(urlObj.searchParams.entries())
    const userAgent = request.headers.get('user-agent') || undefined
    const ip = this.getClientIP(request)
    const referer = request.headers.get('referer') || undefined
    const statusCode = options.statusCode || 500

    const logEntry: AccessLogEntry = {
      method,
      url,
      path,
      query,
      userAgent,
      ip,
      referer,
      userId: options.userId,
      tenantId: options.tenantId,
      statusCode,
      responseTime,
      error: error.message,
      timestamp: new Date().toISOString(),
    }

    logger.error('Request failed with error', logEntry, error)
  }

  /**
   * Get client IP address from request
   */
  private getClientIP(request: NextRequest): string {
    const xForwardedFor = request.headers.get('x-forwarded-for')
    const xRealIp = request.headers.get('x-real-ip')
    const cfConnectingIp = request.headers.get('cf-connecting-ip')

    if (xForwardedFor) {
      return xForwardedFor.split(',')[0].trim()
    }

    if (xRealIp) {
      return xRealIp
    }

    if (cfConnectingIp) {
      return cfConnectingIp
    }

    return 'unknown'
  }

  /**
   * Get response size (if available)
   */
  private getResponseSize(response: NextResponse): number | undefined {
    const contentLength = response.headers.get('content-length')
    return contentLength ? parseInt(contentLength, 10) : undefined
  }

  /**
   * Generate a unique request ID
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`
  }

  /**
   * Clean up old request start times (prevent memory leaks)
   */
  cleanup(): void {
    const now = Date.now()
    const maxAge = 5 * 60 * 1000 // 5 minutes

    this.requestStartTimes.forEach((startTime, requestId) => {
      if (now - startTime > maxAge) {
        this.requestStartTimes.delete(requestId)
      }
    })
  }
}

// Export singleton instance
export const accessLogger = AccessLogger.getInstance()

// Export helper functions for easier use in API routes
export function logApiRequest(request: NextRequest): string {
  return accessLogger.logRequestStart(request)
}

export function logApiResponse(
  request: NextRequest,
  response: NextResponse,
  requestId: string,
  options?: {
    userId?: string
    tenantId?: string
    error?: string
  }
): void {
  return accessLogger.logRequestComplete(request, response, requestId, options)
}

export function logApiError(
  request: NextRequest,
  requestId: string,
  error: Error,
  options?: {
    userId?: string
    tenantId?: string
    statusCode?: number
  }
): void {
  return accessLogger.logRequestError(request, requestId, error, options)
}

// Clean up old request times every 5 minutes
if (typeof window === 'undefined') {
  setInterval(
    () => {
      accessLogger.cleanup()
    },
    5 * 60 * 1000
  )
}
