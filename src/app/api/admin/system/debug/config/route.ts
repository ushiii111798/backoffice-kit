import { NextRequest } from 'next/server'
import { requireAuth } from '@/lib/middleware'
import { UserRole } from '@prisma/client'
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

    // Get all environment variables
    const allEnvVars = process.env

    // Define categories and sensitivity for environment variables actually used by this application
    const knownVars: Record<string, { description: string; category: string; sensitive: boolean }> =
      {
        // Core System (Required)
        DATABASE_URL: {
          description: 'PostgreSQL database connection string (required)',
          category: 'system',
          sensitive: true,
        },
        NODE_ENV: { description: 'Current environment mode', category: 'system', sensitive: false },
        JWT_SECRET: {
          description: 'Secret key for JWT token signing (required)',
          category: 'system',
          sensitive: true,
        },
        ENCRYPTION_KEY: {
          description: 'Key for encrypting sensitive data (required)',
          category: 'system',
          sensitive: true,
        },
        npm_package_version: {
          description: 'Application version from package.json',
          category: 'system',
          sensitive: false,
        },

        // Authentication & Admin
        SYSTEM_ADMIN_EMAIL: {
          description: 'Default system administrator email for seeding',
          category: 'auth',
          sensitive: false,
        },
        SYSTEM_ADMIN_PASSWORD: {
          description: 'Default system administrator password for seeding',
          category: 'auth',
          sensitive: true,
        },

        // Email Configuration (SMTP)
        SMTP_HOST: {
          description: 'SMTP server hostname for email delivery (required for email)',
          category: 'email',
          sensitive: false,
        },
        SMTP_PORT: {
          description: 'SMTP server port (defaults to 587)',
          category: 'email',
          sensitive: false,
        },
        SMTP_USER: {
          description: 'SMTP authentication username',
          category: 'email',
          sensitive: true,
        },
        SMTP_PASS: {
          description: 'SMTP authentication password',
          category: 'email',
          sensitive: true,
        },
        SMTP_FROM: {
          description: 'Default email sender address (required for email)',
          category: 'email',
          sensitive: false,
        },
        SMTP_FROM_NAME: {
          description: 'Display name for sender (defaults to "OpsNow Platform")',
          category: 'email',
          sensitive: false,
        },
        SMTP_REPLY_TO: {
          description: 'Reply-to email address',
          category: 'email',
          sensitive: false,
        },

        // Public URLs
        NEXT_PUBLIC_BASE_URL: {
          description: 'Base URL for SAML metadata generation',
          category: 'system',
          sensitive: false,
        },

        // Logging Configuration
        LOG_LEVEL: {
          description: 'Logging level (DEBUG, INFO, WARN, ERROR)',
          category: 'logging',
          sensitive: false,
        },
        LOG_FORMAT: { description: 'Log output format', category: 'logging', sensitive: false },
        LOG_COLORS: {
          description: 'Enable/disable colored log output',
          category: 'logging',
          sensitive: false,
        },
        LOG_PII_MASKING: {
          description: 'Enable/disable PII masking in logs',
          category: 'logging',
          sensitive: false,
        },
        LOG_INCLUDE_DATETIME: {
          description: 'Include datetime in log output',
          category: 'logging',
          sensitive: false,
        },
        LOG_INCLUDE_MODULE: {
          description: 'Include module name in log output',
          category: 'logging',
          sensitive: false,
        },
        LOG_INCLUDE_LEVEL: {
          description: 'Include log level in log output',
          category: 'logging',
          sensitive: false,
        },
        LOG_MODULE: {
          description: 'Default module name for logs',
          category: 'logging',
          sensitive: false,
        },
        LOG_CUSTOM_PII_PATTERNS: {
          description: 'Custom PII patterns for masking (JSON)',
          category: 'logging',
          sensitive: false,
        },
        LOG_FALLBACK_LEVEL: {
          description: 'Fallback log level',
          category: 'logging',
          sensitive: false,
        },
        LOG_MAX_OBJECT_DEPTH: {
          description: 'Maximum object depth for logging',
          category: 'logging',
          sensitive: false,
        },
        LOG_MAX_ARRAY_LENGTH: {
          description: 'Maximum array length for logging',
          category: 'logging',
          sensitive: false,
        },
        LOG_TRUNCATE_STRINGS: {
          description: 'String truncation length for logs',
          category: 'logging',
          sensitive: false,
        },
        LOG_TIMESTAMP_FORMAT: {
          description: 'Timestamp format for logs',
          category: 'logging',
          sensitive: false,
        },
        LOG_ENABLE_STACK_TRACE: {
          description: 'Enable stack traces in error logs',
          category: 'logging',
          sensitive: false,
        },
      }

    // Convert all environment variables to configuration format
    const configurations = Object.entries(allEnvVars)
      .filter(([, value]) => value !== undefined && value !== '')
      .map(([key, value]) => {
        const known = knownVars[key]
        const isSensitive =
          known?.sensitive ||
          key.includes('SECRET') ||
          key.includes('PASSWORD') ||
          key.includes('PASS') ||
          key.includes('KEY') ||
          key.includes('TOKEN') ||
          key.includes('PRIVATE') ||
          key.includes('CREDENTIAL')

        return {
          key,
          value: isSensitive ? '[CONFIGURED]' : value || '[NOT SET]',
          description: known?.description || 'Environment variable',
          category: known?.category || 'unknown',
          sensitive: isSensitive,
        }
      })
      .sort((a, b) => {
        // Sort by category first, then by key
        if (a.category !== b.category) {
          return a.category.localeCompare(b.category)
        }
        return a.key.localeCompare(b.key)
      })

    return apiSuccess({ configurations })
  } catch (error) {
    return handleApiError(error)
  }
}
