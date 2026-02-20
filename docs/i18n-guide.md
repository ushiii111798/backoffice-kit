# Internationalization (i18n) Guide

## Overview

Backoffice Kit supports multiple languages using Next.js App Router internationalization with `next-intl`. This guide covers how to work with translations, add new languages, and maintain translation consistency.

## Supported Languages

Currently supported languages:

- **English (en)** - Default language
- **Korean (ko)** - 한국어
- **Japanese (ja)** - 日本語

## Architecture

### Directory Structure

```
├── lang/                    # Translation files
│   ├── en.json             # English translations
│   ├── ko.json             # Korean translations
│   └── ja.json             # Japanese translations
├── src/
│   ├── app/
│   │   ├── [locale]/       # Locale-based routing
│   │   └── page.tsx        # Root redirect
│   ├── i18n/               # i18n configuration
│   │   ├── routing.ts      # Locale configuration
│   │   ├── request.ts      # Translation loading
│   │   └── navigation.ts   # Locale-aware navigation
│   └── middleware.ts       # Locale routing middleware
└── scripts/                # Translation management
    ├── check-translations.js
    └── sync-translations.js
```

### URL Structure

All pages use locale prefixes in URLs:

- `/en/dashboard` - English dashboard
- `/ko/dashboard` - Korean dashboard
- `/ja/dashboard` - Japanese dashboard

Root path `/` automatically redirects to the default locale.

## Using Translations

### In Server Components

```typescript
import { getTranslations } from 'next-intl/server'

export default async function DashboardPage() {
  const t = await getTranslations('dashboard')

  return (
    <div>
      <h1>{t('title')}</h1>
      <p>{t('description')}</p>
    </div>
  )
}
```

### In Client Components

```typescript
'use client'

import { useTranslations } from 'next-intl'

export function UsersHeader() {
  const t = useTranslations('users')

  return (
    <div>
      <h2>{t('title')}</h2>
      <p>{t('lastSyncedAt', { date: new Date() })}</p>
    </div>
  )
}
```

### With Parameters

Translations support parameter interpolation:

```json
// en.json
{
  "users": {
    "inviteSent": "Invite sent to {email}",
    "lastSyncedAt": "Last synced at {date}",
    "title": "Users"
  }
}
```

```typescript
// Usage
t('inviteSent', { email: 'user@example.com' })
t('lastSyncedAt', { date: new Date() })
```

### Pluralization

Handle plural forms correctly:

```json
// en.json
{
  "users": {
    "count": "{count, plural, =0 {No users} =1 {1 user} other {# users}}"
  }
}
```

```typescript
t('count', { count: 0 }) // "No users"
t('count', { count: 1 }) // "1 user"
t('count', { count: 5 }) // "5 users"
```

### Rich Text

Support HTML in translations:

```json
{
  "terms": {
    "agreement": "By clicking Continue, you agree to our <link>Terms of Service</link>"
  }
}
```

```typescript
import { useTranslations } from 'next-intl'
import Link from 'next/link'

function Terms() {
  const t = useTranslations('terms')

  return (
    <p>
      {t.rich('agreement', {
        link: (chunks) => <Link href="/terms">{chunks}</Link>
      })}
    </p>
  )
}
```

## Translation File Structure

### Organization

Translation files use nested JSON structure:

```json
{
  "admin": {
    "users": {
      "invite": "Invite user",
      "title": "Users"
    }
  },
  "auth": {
    "login": {
      "email": "Email Address",
      "forgotPassword": "Forgot Password?",
      "password": "Password",
      "submit": "Sign In",
      "title": "Sign In"
    }
  },
  "common": {
    "cancel": "Cancel",
    "delete": "Delete",
    "edit": "Edit",
    "error": "An error occurred",
    "loading": "Loading...",
    "save": "Save"
  },
  "dashboard": {
    "title": "Dashboard"
  },
  "reports": {
    "title": "Reports"
  }
}
```

### Naming Conventions

- Use **camelCase** for keys
- Group related translations under namespaces
- Keep nesting depth reasonable (max 3-4 levels)
- Use descriptive key names

## Language Switcher

The language switcher component is located at `/src/components/language-switcher.tsx`:

```typescript
import { useRouter, usePathname } from '@/i18n/navigation'
import { useLocale } from 'next-intl'

export function LanguageSwitcher() {
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()

  const handleChange = (newLocale: string) => {
    router.replace(pathname, { locale: newLocale })
  }

  return (
    <select value={locale} onChange={(e) => handleChange(e.target.value)}>
      <option value="en">English</option>
      <option value="ko">한국어</option>
      <option value="ja">日本語</option>
    </select>
  )
}
```

## Translation Management Commands

### Check Translations

Verify translation completeness:

```bash
# Full check with detailed report
pnpm translations:check

# Quick check (no report file)
pnpm translations:check:quick

# Check specific language
pnpm translations:check --lang ko

# Ignore specific keys
pnpm translations:check --ignore "debug.*,temp.*"
```

### Sync Translations

Synchronize translations across languages:

```bash
# Add missing keys from source language
pnpm translations:sync

# Sync and remove extra keys
pnpm translations:sync:clean

# Use specific source language
pnpm translations:sync --source ko

# Dry run (preview changes)
pnpm translations:sync --dry-run
```

### Fix Missing Translations

After running check, fix missing keys:

```bash
# Fix all missing translations
pnpm translations:fix

# Fix from specific report
pnpm translations:fix translation-report-2025-07-20.json
```

## Adding a New Language

### 1. Create Translation File

Create a new JSON file in `/lang/`:

```bash
cp lang/en.json lang/fr.json
```

### 2. Update Locale Configuration

Edit `/src/i18n/routing.ts`:

```typescript
export const locales = ['en', 'ko', 'ja', 'fr'] as const
export const defaultLocale = 'en' as const
```

### 3. Update Language Switcher

Add the new language to the switcher:

```typescript
<option value="fr">Français</option>
```

### 4. Translate Content

Use the sync command to populate with English defaults:

```bash
pnpm translations:sync --target fr
```

Then translate the content in `lang/fr.json`.

### 5. Update TypeScript Types

Run TypeScript to update types:

```bash
pnpm typecheck
```

## Best Practices

### 1. Translation Keys

- **DO**: Use descriptive, hierarchical keys

  ```json
  "user.profile.settings.title": "Profile Settings"
  ```

- **DON'T**: Use generic or unclear keys
  ```json
  "title1": "Profile Settings"
  ```

### 2. Consistency

- Keep similar UI elements using the same translations
- Use the `common` namespace for shared terms
- Maintain consistent terminology across languages

### 3. Context

- Provide context in the key name when needed:
  ```json
  {
    "button.save": "Save",
    "dialog.save": "Save Changes",
    "tooltip.save": "Save your changes (Ctrl+S)"
  }
  ```

### 4. Avoid Hardcoding

- Never hardcode user-facing text
- Always use translation keys
- Include punctuation in translations

### 5. Parameter Names

- Use meaningful parameter names:
  ```json
  "welcome": "Welcome, {userName}!"  // Good
  "welcome": "Welcome, {u}!"         // Bad
  ```

## Date and Number Formatting

### Dates

Use `next-intl` date formatting:

```typescript
import { useFormatter } from 'next-intl'

function DateDisplay({ date }) {
  const format = useFormatter()

  return (
    <time>
      {format.dateTime(date, {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })}
    </time>
  )
}
```

### Numbers and Currency

```typescript
const format = useFormatter()

// Numbers
format.number(1234.56) // "1,234.56" in en, "1.234,56" in de

// Currency
format.number(1234.56, {
  style: 'currency',
  currency: 'USD',
}) // "$1,234.56" in en

// Percentages
format.number(0.156, {
  style: 'percent',
}) // "15.6%" in en
```

## Testing Translations

### Visual Testing

1. Switch between languages and verify:
   - Text doesn't overflow
   - Layout remains consistent
   - RTL languages display correctly (if supported)

2. Check edge cases:
   - Very long translations
   - Missing translations (fallback behavior)
   - Special characters

### Automated Testing

```typescript
// Test translation keys exist
import en from '@/lang/en.json'
import ko from '@/lang/ko.json'

test('all English keys exist in Korean', () => {
  const checkKeys = (enObj: any, koObj: any, path = '') => {
    Object.keys(enObj).forEach((key) => {
      const currentPath = path ? `${path}.${key}` : key

      expect(koObj).toHaveProperty(key)

      if (typeof enObj[key] === 'object') {
        checkKeys(enObj[key], koObj[key], currentPath)
      }
    })
  }

  checkKeys(en, ko)
})
```

## Common Issues and Solutions

### Missing Translations

**Problem**: Text shows translation key instead of translated text

**Solution**:

1. Check if key exists in translation file
2. Run `pnpm translations:check` to find missing keys
3. Ensure namespace is correctly specified

### Incorrect Locale Detection

**Problem**: Wrong language displayed on first visit

**Solution**:

1. Check browser language settings
2. Verify middleware configuration
3. Clear cookies and local storage

### Translation Not Updating

**Problem**: Changed translation doesn't appear

**Solution**:

1. Restart development server
2. Clear Next.js cache: `rm -rf .next`
3. Hard refresh browser (Ctrl+Shift+R)

### Type Errors

**Problem**: TypeScript errors for translation keys

**Solution**:

1. Ensure `global.ts` imports all languages
2. Run `pnpm typecheck` after adding keys
3. Restart TypeScript server in IDE

## Performance Optimization

### Lazy Loading

Translations are automatically code-split by locale:

```typescript
// Only the active locale's translations are loaded
const messages = await import(`@/lang/${locale}.json`)
```

### Translation Splitting

For large applications, split translations:

```typescript
// lang/en/common.json
// lang/en/dashboard.json
// lang/en/admin.json

// Load specific namespaces
const messages = {
  common: await import(`@/lang/${locale}/common.json`),
  dashboard: await import(`@/lang/${locale}/dashboard.json`),
}
```

## Migration Guide

If migrating from another i18n solution:

1. **Export existing translations** to JSON format
2. **Transform structure** to match next-intl format
3. **Update components** to use next-intl hooks
4. **Test thoroughly** in all supported languages
5. **Run translation checks** to ensure completeness

## Resources

- [next-intl Documentation](https://next-intl-docs.vercel.app/)
- [App Router Internationalization](https://nextjs.org/docs/app/building-your-application/routing/internationalization)
- [Unicode CLDR](http://cldr.unicode.org/) for locale data
- [Format.js](https://formatjs.io/) for message syntax

This guide covers all aspects of internationalization in Backoffice Kit. Follow these patterns to maintain consistent, high-quality translations across all supported languages.
