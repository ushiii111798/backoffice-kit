import { format, toZonedTime } from 'date-fns-tz'

/**
 * Convert a date to user's timezone
 * @param date - The date to convert
 * @param timezone - The user's timezone (e.g., 'America/New_York')
 * @returns The date in the user's timezone
 */
export function toUserTimezone(date: Date | string, timezone: string): Date {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return toZonedTime(dateObj, timezone)
}

/**
 * Format a date in user's timezone
 * @param date - The date to format (Toss Payments returns dates in KST)
 * @param timezone - The user's timezone
 * @param formatStr - The format string (using date-fns format)
 * @returns Formatted date string
 */
export function formatInUserTimezone(
  date: Date | string | null | undefined,
  timezone: string,
  formatStr: string = 'yyyy-MM-dd HH:mm:ss'
): string {
  // Handle null/undefined dates
  if (!date) {
    return '-'
  }

  // Parse the date string properly
  let dateObj: Date
  if (typeof date === 'string') {
    // Handle empty strings
    if (date.trim() === '') {
      return '-'
    }

    // Check if the date string has timezone info
    if (date.includes('Z') || date.includes('+') || date.includes('-')) {
      // Date already has timezone info, parse as-is
      dateObj = new Date(date)
    } else {
      // Toss Payments API returns dates in KST (UTC+9) without timezone indicator
      // We need to parse it as KST and convert to UTC first
      dateObj = new Date(date + '+09:00')
    }
  } else {
    dateObj = date
  }

  // Check if the date is valid
  if (isNaN(dateObj.getTime())) {
    return '-'
  }

  // Convert to user's timezone and format
  const zonedDate = toZonedTime(dateObj, timezone)
  return format(zonedDate, formatStr, { timeZone: timezone })
}

/**
 * Get the current time in user's timezone
 * @param timezone - The user's timezone
 * @returns Current date in user's timezone
 */
export function nowInUserTimezone(timezone: string): Date {
  return toUserTimezone(new Date(), timezone)
}

/**
 * Convert a date range to user's timezone
 * @param startDate - Start date
 * @param endDate - End date
 * @param timezone - User's timezone
 * @returns Object with start and end dates in user's timezone
 */
export function dateRangeInUserTimezone(
  startDate: Date | string,
  endDate: Date | string,
  timezone: string
): { start: Date; end: Date } {
  return {
    start: toUserTimezone(startDate, timezone),
    end: toUserTimezone(endDate, timezone),
  }
}

/**
 * Get timezone offset string (e.g., '-05:00')
 * @param timezone - The timezone
 * @returns Offset string
 */
export function getTimezoneOffset(timezone: string): string {
  const now = new Date()
  const formatter = new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    timeZoneName: 'longOffset',
  })

  const parts = formatter.formatToParts(now)
  const offsetPart = parts.find((part) => part.type === 'timeZoneName')
  return offsetPart?.value || '+00:00'
}

/**
 * Convert a local date to UTC for API calls
 * @param date - Date in user's timezone
 * @param timezone - User's timezone
 * @returns UTC date
 */
export function toUTC(date: Date, timezone: string): Date {
  // This reverses the timezone conversion
  const offset = date.getTimezoneOffset() * 60000
  const utcTime = date.getTime() + offset

  // Get the timezone offset
  const tempDate = new Date(utcTime)
  const tzOffset =
    new Intl.DateTimeFormat('en', {
      timeZone: timezone,
      timeZoneName: 'longOffset',
    })
      .formatToParts(tempDate)
      .find((part) => part.type === 'timeZoneName')?.value || '+00:00'

  const [sign, hours, minutes] = tzOffset.match(/([+-])(\d{2}):(\d{2})/)?.slice(1) || [
    '+',
    '00',
    '00',
  ]
  const offsetMs = (parseInt(hours) * 60 + parseInt(minutes)) * 60000 * (sign === '+' ? -1 : 1)

  return new Date(utcTime + offsetMs)
}

/**
 * Check if a timezone is valid
 * @param timezone - Timezone string to validate
 * @returns Whether the timezone is valid
 */
export function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat('en', { timeZone: timezone })
    return true
  } catch {
    return false
  }
}
