# Code Style Guide

## Overview

This guide defines the coding standards and conventions for the Backoffice Kit project. Following these guidelines ensures consistency, readability, and maintainability across the codebase.

## Language and Framework Guidelines

### TypeScript

We use TypeScript for type safety and better developer experience. Follow these conventions:

#### Type Definitions

```typescript
// ✅ Good: Use interfaces for objects
interface User {
  id: string
  email: string
  name: string
  role: UserRole
}

// ✅ Good: Use type for unions and aliases
type UserRole = 'USER' | 'ADMIN' | 'SYSTEM_ADMIN'
type UserId = string

// ❌ Bad: Using 'any' (ESLint: @typescript-eslint/no-explicit-any - warn)
let data: any = fetchData() // Avoid this

// ✅ Good: Use unknown for truly unknown types
let data: unknown = fetchData()
```

#### Function Types

```typescript
// ✅ Good: Explicit return types for public functions
export function calculatePercentageChange(current: number, previous: number): number {
  if (previous === 0) return 0
  return (current - previous) / previous
}

// ✅ Good: Type parameters for generic functions
export function findById<T extends { id: string }>(items: T[], id: string): T | undefined {
  return items.find((item) => item.id === id)
}

// ✅ Good: Async functions with Promise types
export async function fetchUser(id: string): Promise<User> {
  const response = await apiClient.get<User>(`/api/users/${id}`)
  return response
}
```

#### Component Props

```typescript
// ✅ Good: Interface for component props
interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  onClick?: () => void
  children: React.ReactNode
  disabled?: boolean
}

// ✅ Good: Destructured props with defaults
export function Button({
  variant = 'primary',
  size = 'md',
  onClick,
  children,
  disabled = false,
}: ButtonProps) {
  // Component implementation
}
```

### React/Next.js Conventions

#### Component Structure

```typescript
// ✅ Good: Functional components with proper imports
'use client' // Only for client components

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { apiClient } from '@/lib/api-client'
import { Button } from '@/components/ui/button'
import styles from './component.module.css'

export function MyComponent() {
  const t = useTranslations('myComponent')
  const [data, setData] = useState<Data | null>(null)

  // Hooks first
  useEffect(() => {
    // Effect logic
  }, [])

  // Event handlers
  const handleClick = () => {
    // Handler logic
  }

  // Render
  return (
    <div className={styles.container}>
      {/* JSX content */}
    </div>
  )
}
```

#### Hooks

```typescript
// ✅ Good: Custom hooks with clear naming
export function useUsers(params: UsersParams) {
  const { data, error, isLoading } = useQuery({
    queryKey: ['admin', 'users', params],
    queryFn: () => fetchUsers(params),
  })

  return {
    users: data,
    error,
    isLoading,
  }
}

// ✅ Good: Proper dependency arrays
useEffect(() => {
  if (userId) {
    loadUserData(userId)
  }
}, [userId]) // Include all dependencies
```

## ESLint Configuration

Our ESLint configuration extends:

- `next/core-web-vitals` - Next.js best practices
- `plugin:@typescript-eslint/recommended` - TypeScript rules
- `plugin:prettier/recommended` - Prettier integration

### Key Rules

```json
{
  "@typescript-eslint/no-explicit-any": "warn",
  "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_" }],
  "prettier/prettier": "error"
}
```

#### Rule Explanations

1. **@typescript-eslint/no-explicit-any**: Warns when using `any` type

   ```typescript
   // ⚠️ Warning
   const data: any = getData()

   // ✅ Better
   const data: unknown = getData()
   const data: UserData = getData()
   ```

2. **@typescript-eslint/no-unused-vars**: Errors on unused variables

   ```typescript
   // ❌ Error
   const unused = 5 // Never used

   // ✅ OK - underscore prefix for intentionally unused
   function handleEvent(_event: Event, data: Data) {
     processData(data)
   }
   ```

3. **prettier/prettier**: Enforces Prettier formatting

## Prettier Configuration

Our Prettier settings ensure consistent formatting:

```json
{
  "jsonRecursiveSort": true,
  "plugins": ["prettier-plugin-tailwindcss", "prettier-plugin-sort-json"],
  "printWidth": 100,
  "semi": false,
  "singleQuote": true,
  "tabWidth": 2,
  "trailingComma": "es5"
}
```

### Formatting Examples

#### Semicolons and Quotes

```typescript
// ✅ Good: No semicolons, single quotes
const message = 'Hello, world'
const user = await fetchUser(id)

// ❌ Bad: Semicolons and double quotes
const message = 'Hello, world'
const user = await fetchUser(id)
```

#### Line Length

```typescript
// ✅ Good: Within 100 characters
const result = await apiClient.post('/api/users', { name, email, role })

// ✅ Good: Break long lines
const complexResult = await apiClient.post('/api/complex-endpoint', {
  firstName: userData.firstName,
  lastName: userData.lastName,
  email: userData.email,
  permissions: userData.permissions,
})
```

#### Trailing Commas

```typescript
// ✅ Good: Trailing commas in ES5 positions
const obj = {
  name: 'John',
  age: 30,
  city: 'Seoul',
}

// ✅ Good: Arrays
const arr = ['apple', 'banana', 'orange']

// ❌ Bad: No trailing comma in function parameters
function myFunc(
  a: string,
  b: number // No comma here
) {}
```

## File and Folder Structure

### Naming Conventions

#### Files

- **Components**: PascalCase - `UserProfile.tsx`
- **Utilities**: camelCase - `formatCurrency.ts`
- **Hooks**: camelCase with 'use' prefix - `useUsers.ts`
- **API Routes**: kebab-case - `route.ts` in folders
- **Styles**: kebab-case - `user-profile.module.css`

#### Folders

- **Feature folders**: kebab-case - `user-management/`
- **Component folders**: kebab-case - `ui/`, `charts/`
- **Shared code**: Singular - `lib/`, `hook/`, `component/`

### Import Organization

Order imports consistently:

```typescript
// 1. React/Next.js imports
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

// 2. Third-party libraries
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'

// 3. Internal aliases (@/)
import { apiClient } from '@/lib/api-client'
import { Button } from '@/components/ui/button'

// 4. Relative imports
import { localHelper } from './helper'
import styles from './styles.module.css'

// 5. Types (if separate)
import type { User, UserRole } from '@/types'
```

## Coding Patterns

### Error Handling

```typescript
// ✅ Good: Consistent error handling
try {
  const data = await apiClient.get('/api/data')
  return data
} catch (error) {
  if (isApiError(error, ERROR_CODE.NOT_FOUND)) {
    // Handle specific error
    return null
  }
  // Re-throw unexpected errors
  throw error
}

// ✅ Good: Error boundaries for components
function MyComponent() {
  return (
    <ErrorBoundary fallback={<ErrorFallback />}>
      <DataComponent />
    </ErrorBoundary>
  )
}
```

### State Management

```typescript
// ✅ Good: Proper state initialization
const [user, setUser] = useState<User | null>(null)
const [isLoading, setIsLoading] = useState(false)
const [error, setError] = useState<Error | null>(null)

// ✅ Good: State updates
setUser((prevUser) => ({
  ...prevUser,
  name: newName,
}))

// ❌ Bad: Direct mutation
user.name = newName // Never mutate state directly
```

### API Calls

```typescript
// ✅ Good: Using React Query
export function useUser(userId: string) {
  return useQuery({
    queryKey: ['user', userId],
    queryFn: () => apiClient.get<User>(`/api/users/${userId}`),
    enabled: !!userId,
  })
}

// ✅ Good: Mutations
export function useUpdateUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateUserData) => apiClient.put(`/api/users/${data.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
```

## CSS and Styling

### Tailwind CSS

```typescript
// ✅ Good: Organized class names
<div className="flex items-center justify-between p-4 bg-white rounded-lg shadow-sm">
  <h2 className="text-lg font-semibold text-gray-900">Title</h2>
  <Button variant="primary" size="sm">
    Action
  </Button>
</div>

// ✅ Good: Conditional classes
<div
  className={cn(
    'px-4 py-2 rounded-md',
    isActive && 'bg-blue-500 text-white',
    disabled && 'opacity-50 cursor-not-allowed'
  )}
>
  Content
</div>

// ✅ Good: Extracted for reuse
const buttonStyles = {
  base: 'px-4 py-2 rounded-md font-medium transition-colors',
  primary: 'bg-blue-500 text-white hover:bg-blue-600',
  secondary: 'bg-gray-200 text-gray-900 hover:bg-gray-300',
}
```

### CSS Modules

```css
/* user-profile.module.css */
.container {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.title {
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--foreground);
}
```

## Comments and Documentation

### Code Comments

```typescript
// ✅ Good: Explain WHY, not WHAT
// We need to debounce the search to avoid excessive API calls
const debouncedSearch = useDebouncedCallback(
  (query: string) => {
    search(query)
  },
  500 // 500ms delay
)

// ❌ Bad: Obvious comments
// Set loading to true
setIsLoading(true)

// ✅ Good: Complex logic explanation
// Calculate the compound monthly growth rate using the formula:
// CMGR = (Ending Value / Beginning Value)^(1 / # of Months) - 1
const cmgr = Math.pow(endValue / startValue, 1 / months) - 1
```

### JSDoc Comments

```typescript
/**
 * Calculates the total amount including tax and discounts
 * @param subtotal - The base amount before adjustments
 * @param taxRate - Tax rate as a decimal (e.g., 0.08 for 8%)
 * @param discount - Optional discount amount
 * @returns The final total after all adjustments
 */
export function calculateTotal(subtotal: number, taxRate: number, discount = 0): number {
  const taxAmount = subtotal * taxRate
  return subtotal + taxAmount - discount
}
```

## Testing Conventions

### Test File Naming

- Unit tests: `*.test.ts` or `*.test.tsx`
- Integration tests: `*.integration.test.ts`
- E2E tests: `*.e2e.ts`

### Test Structure

```typescript
// ✅ Good: Descriptive test structure
describe('UserProfile', () => {
  describe('when user is logged in', () => {
    it('should display user information', () => {
      // Test implementation
    })

    it('should allow editing profile', () => {
      // Test implementation
    })
  })

  describe('when user is not logged in', () => {
    it('should redirect to login', () => {
      // Test implementation
    })
  })
})
```

## Git Commit Messages

Follow conventional commits:

```bash
# ✅ Good commit messages
feat: Add user profile editing functionality
fix: Resolve date formatting issue in reports table
docs: Update API documentation for v2 endpoints
style: Format code with Prettier
refactor: Extract common auth logic to custom hook
test: Add unit tests for RBAC policy checks
chore: Update dependencies to latest versions

# ❌ Bad commit messages
Fixed stuff
WIP
Update files
```

## Environment Variables

### Naming Convention

- Use SCREAMING_SNAKE_CASE
- Prefix with `NEXT_PUBLIC_` for client-side variables
- Group related variables

```bash
# Database
DATABASE_URL=postgresql://...

# Authentication
JWT_SECRET=...
JWT_EXPIRATION=24h

# External Services
EXTERNAL_SERVICE_API_KEY=...
EXTERNAL_SERVICE_API_SECRET=...

# Public Variables
NEXT_PUBLIC_APP_URL=https://app.example.com
NEXT_PUBLIC_API_URL=https://api.example.com
```

## Performance Best Practices

### Component Optimization

```typescript
// ✅ Good: Memoize expensive computations
const expensiveValue = useMemo(() => {
  return calculateExpensiveValue(data)
}, [data])

// ✅ Good: Memoize callbacks
const handleClick = useCallback(() => {
  doSomething(id)
}, [id])

// ✅ Good: Lazy load components
const HeavyComponent = lazy(() => import('./HeavyComponent'))
```

### Image Optimization

```typescript
// ✅ Good: Use Next.js Image component
import Image from 'next/image'

<Image
  src="/logo.png"
  alt="Company Logo"
  width={200}
  height={50}
  priority // For above-the-fold images
/>
```

## Security Best Practices

```typescript
// ✅ Good: Validate and sanitize inputs
const sanitizedInput = DOMPurify.sanitize(userInput)

// ✅ Good: Use environment variables for secrets
const apiKey = process.env.API_KEY

// ❌ Bad: Hardcoded secrets
const apiKey = 'sk-1234567890abcdef' // Never do this

// ✅ Good: Proper error messages (don't leak info)
throw new Error('Authentication failed') // Generic message
// Not: 'User with email john@example.com not found'
```

## Running Code Quality Checks

```bash
# Check linting
pnpm lint

# Fix linting issues
pnpm lint --fix

# Type checking
pnpm typecheck

# Format code
pnpm format

# Check formatting
pnpm format:check
```

## IDE Setup

### VS Code Extensions

- ESLint
- Prettier - Code formatter
- TypeScript and JavaScript Language Features
- Tailwind CSS IntelliSense

### VS Code Settings

```json
{
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.formatOnSave": true,
  "typescript.preferences.importModuleSpecifier": "non-relative"
}
```

## Summary

Following this style guide ensures:

- **Consistency** across the codebase
- **Readability** for all team members
- **Maintainability** for long-term development
- **Quality** through automated checks
- **Performance** through best practices

Remember: Code is read more often than it's written. Write for your future self and your teammates.
