import { NextRequest } from 'next/server'
import { requireAuth } from '@/lib/middleware'
import { UserRole } from '@prisma/client'
import { db } from '@/lib/database'
import { apiSuccess, apiError, handleApiError } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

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

    // Test database connection
    let connectionStatus = 'connected'
    try {
      await db.$queryRaw`SELECT 1`
    } catch {
      connectionStatus = 'error'
    }

    // Get actual database connection stats
    let activeConnections = 0
    let maxConnections = 100
    try {
      const connectionStats = await db.$queryRaw<Array<{ count: bigint }>>`
        SELECT COUNT(*) as count FROM pg_stat_activity WHERE state = 'active'
      `
      activeConnections = Number(connectionStats[0]?.count || 0)

      const maxConnectionsResult = await db.$queryRaw<Array<{ setting: string }>>`
        SELECT setting FROM pg_settings WHERE name = 'max_connections'
      `
      maxConnections = parseInt(maxConnectionsResult[0]?.setting || '100')
    } catch (error) {
      console.error('Failed to get connection stats:', error)
    }

    // Get actual database size
    let databaseSize = 'Unknown'
    try {
      const sizeResult = await db.$queryRaw<Array<{ size: string }>>`
        SELECT pg_size_pretty(pg_database_size(current_database())) as size
      `
      databaseSize = sizeResult[0]?.size || 'Unknown'
    } catch (error) {
      console.error('Failed to get database size:', error)
    }

    // Get migration status by checking if Prisma migration table exists and has entries
    let migrationStatus = 'up-to-date'
    try {
      const migrationResult = await db.$queryRaw<Array<{ count: bigint }>>`
        SELECT COUNT(*) as count 
        FROM information_schema.tables 
        WHERE table_name = '_prisma_migrations'
      `

      if (Number(migrationResult[0]?.count || 0) > 0) {
        // Check if there are any failed migrations
        const failedMigrations = await db.$queryRaw<Array<{ count: bigint }>>`
          SELECT COUNT(*) as count 
          FROM "_prisma_migrations" 
          WHERE finished_at IS NULL OR rolled_back_at IS NOT NULL
        `

        if (Number(failedMigrations[0]?.count || 0) > 0) {
          migrationStatus = 'error'
        } else {
          migrationStatus = 'up-to-date'
        }
      }
    } catch (error) {
      console.error('Failed to check migration status:', error)
      migrationStatus = 'error'
    }

    // Get actual table statistics by querying information_schema first
    let tableStats = []
    try {
      // Get all tables that actually exist in the database
      const existingTables = await db.$queryRaw<Array<{ table_name: string }>>`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
        ORDER BY table_name
      `

      for (const table of existingTables) {
        try {
          // Get row count
          const countResult = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
            `SELECT COUNT(*) as count FROM "${table.table_name}"`
          )
          const rowCount = Number(countResult[0]?.count || 0)

          // Get table size
          let tableSize = 'Unknown'
          try {
            const sizeResult = await db.$queryRawUnsafe<Array<{ size: string }>>(
              `SELECT pg_size_pretty(pg_total_relation_size('"${table.table_name}"')) as size`
            )
            tableSize = sizeResult[0]?.size || 'Unknown'
          } catch (sizeError) {
            console.error(`Failed to get size for table ${table.table_name}:`, sizeError)
          }

          tableStats.push({
            name: table.table_name,
            rows: rowCount,
            size: tableSize,
          })
        } catch (error) {
          console.error(`Failed to get stats for table ${table.table_name}:`, error)
          tableStats.push({
            name: table.table_name,
            rows: 0,
            size: 'Error',
          })
        }
      }
    } catch (error) {
      console.error('Failed to get table list:', error)
      tableStats = []
    }

    // Get last backup info (if you have a backup system)
    const lastBackup = undefined
    try {
      // This is a placeholder - you would implement based on your backup system
      // For example, if you store backup info in a table or check backup files
      // const backupResult = await db.$queryRaw`SELECT created_at FROM backups ORDER BY created_at DESC LIMIT 1`
      // lastBackup = backupResult[0]?.created_at
    } catch (error) {
      console.error('Failed to get backup info:', error)
    }

    // Get database version and other info
    let databaseInfo = {}
    try {
      const versionResult = await db.$queryRaw<Array<{ version: string }>>`SELECT version()`
      const uptimeResult = await db.$queryRaw<Array<{ uptime: string }>>`
        SELECT CAST(date_trunc('second', now() - pg_postmaster_start_time()) AS TEXT) as uptime
      `

      databaseInfo = {
        version: versionResult[0]?.version || 'Unknown',
        uptime: uptimeResult[0]?.uptime || 'Unknown',
      }
    } catch (error) {
      console.error('Failed to get database info:', error)
    }

    const databaseStatus = {
      connectionStatus,
      activeConnections,
      maxConnections,
      databaseSize,
      lastBackup,
      migrationStatus,
      tables: tableStats,
      ...databaseInfo,
    }

    return apiSuccess(databaseStatus)
  } catch (error) {
    return handleApiError(error)
  }
}
