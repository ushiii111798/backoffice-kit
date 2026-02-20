# API Client Guide

## Overview

Backoffice Kit exposes a typed API client at `src/lib/api-client.ts` for frontend requests.

## Usage

```typescript
import { apiClient } from '@/lib/api-client'

const data = await apiClient.get('/api/admin/users')
await apiClient.post('/api/admin/users', { email: 'user@example.com' })
```

## Error Handling

- Catch `ApiError` and branch on `error.code`.
- Use shared error utilities from `src/lib/errors` for user-facing messages.

## React Query Integration

- Build hooks around `useQuery` and `useMutation`.
- Reuse keys from `src/lib/react-query-config`.
- Invalidate relevant keys after successful mutations.

## Best Practices

1. Handle loading and error states in every data-driven component.
2. Prefer reusable hooks over direct component-level requests.
3. Keep request payloads and response types explicit.

## Tenant Context

- Most admin endpoints are tenant-scoped. The server should derive tenant context from the authenticated session.
- Cross-tenant operations should be restricted to `SYSTEM_ADMIN` and make scope explicit.
