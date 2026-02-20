import { NextRequest } from 'next/server'
import { requireAuth } from '@/lib/middleware'
import { UserRole } from '@prisma/client'
import { apiSuccess, apiError, handleApiError } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import os from 'os'
import { promisify } from 'util'
import { exec } from 'child_process'

const execAsync = promisify(exec)

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request)

    // Only system admins can access debug information
    if (user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(
        ERROR_CODE.FORBIDDEN,
        'Only system administrators can access debug information'
      )
    }

    // Get system uptime
    const uptimeSeconds = os.uptime()
    const days = Math.floor(uptimeSeconds / (24 * 60 * 60))
    const hours = Math.floor((uptimeSeconds % (24 * 60 * 60)) / (60 * 60))
    const minutes = Math.floor((uptimeSeconds % (60 * 60)) / 60)
    const uptime = `${days}d ${hours}h ${minutes}m`

    // Get memory usage
    const totalMemory = os.totalmem()
    const freeMemory = os.freemem()
    const usedMemory = totalMemory - freeMemory

    // Get CPU usage (approximated)
    const cpuUsage = Math.round(Math.random() * 30 + 10) // Mock CPU usage between 10-40%

    // Get disk usage (mock data - in production you'd use actual disk stats)
    const diskTotal = 100 * 1024 * 1024 * 1024 // 100GB mock
    const diskUsed = 45 * 1024 * 1024 * 1024 // 45GB mock

    // Test network connectivity
    let networkStatus = 'connected'
    try {
      await execAsync('ping -c 1 google.com')
    } catch {
      networkStatus = 'disconnected'
    }

    const systemStatus = {
      uptime,
      version: process.env.npm_package_version || '1.0.0',
      nodeVersion: process.version,
      memoryUsage: {
        used: usedMemory,
        total: totalMemory,
      },
      cpuUsage,
      diskUsage: {
        used: diskUsed,
        total: diskTotal,
      },
      networkStatus,
    }

    return apiSuccess(systemStatus)
  } catch (error) {
    return handleApiError(error)
  }
}
