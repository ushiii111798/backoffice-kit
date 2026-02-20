import { beforeEach, describe, expect, it, vi } from 'vitest'

const { requireAuthMock, dbMock } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  dbMock: {
    user: {
      findMany: vi.fn(),
    },
    activityLog: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
  },
}))

vi.mock('@/lib/access-logger', () => ({
  logApiRequest: vi.fn(() => 'test-request-id'),
  logApiResponse: vi.fn(),
  logApiError: vi.fn(),
}))

vi.mock('@/lib/middleware', () => ({
  requireAuth: requireAuthMock,
  requireRole: vi.fn(),
}))

vi.mock('@/lib/database', () => ({
  db: dbMock,
}))

vi.mock('@/lib/activity-logger', () => ({
  activityLogger: {
    logUserAction: vi.fn(),
  },
  ACTIONS: {
    VIEW: 'VIEW',
  },
  RESOURCES: {
    USER: 'USER',
  },
}))

import { GET as getUsers } from '@/app/api/admin/users/route'
import { GET as getActivity } from '@/app/api/admin/activity/route'

describe('admin API tenant isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAuthMock.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'ADMIN',
      tenantId: 'tenant-1',
      totpEnabled: true,
    })
  })

  it('scopes admin users list query to the admin tenant', async () => {
    dbMock.user.findMany.mockResolvedValue([])

    const request = new Request('http://localhost/api/admin/users') as unknown as Parameters<
      typeof getUsers
    >[0]
    const response = await getUsers(request)

    expect(response.status).toBe(200)
    expect(dbMock.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isActive: true,
          tenantId: 'tenant-1',
        }),
      })
    )
  })

  it('scopes admin activity log query to the admin tenant', async () => {
    dbMock.activityLog.findMany.mockResolvedValue([])
    dbMock.activityLog.count.mockResolvedValue(0)

    const request = new Request(
      'http://localhost/api/admin/activity?page=1&limit=10'
    ) as unknown as Parameters<typeof getActivity>[0]
    const response = await getActivity(request)

    expect(response.status).toBe(200)
    expect(dbMock.activityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
        }),
      })
    )
    expect(dbMock.activityLog.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
        }),
      })
    )
  })
})
