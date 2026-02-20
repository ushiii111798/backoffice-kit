import * as React from 'react'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

// Common timezones grouped by region
const timezones = [
  {
    label: 'UTC',
    value: 'UTC',
    offset: '+00:00',
  },
  {
    label: 'timezone.regions.northAmerica',
    options: [
      { value: 'America/New_York', label: 'Eastern Time (New York)', offset: '-05:00' },
      { value: 'America/Chicago', label: 'Central Time (Chicago)', offset: '-06:00' },
      { value: 'America/Denver', label: 'Mountain Time (Denver)', offset: '-07:00' },
      { value: 'America/Los_Angeles', label: 'Pacific Time (Los Angeles)', offset: '-08:00' },
      { value: 'America/Phoenix', label: 'Arizona Time (Phoenix)', offset: '-07:00' },
      { value: 'America/Toronto', label: 'Eastern Time (Toronto)', offset: '-05:00' },
      { value: 'America/Vancouver', label: 'Pacific Time (Vancouver)', offset: '-08:00' },
    ],
  },
  {
    label: 'timezone.regions.europe',
    options: [
      { value: 'Europe/London', label: 'GMT (London)', offset: '+00:00' },
      { value: 'Europe/Paris', label: 'CET (Paris)', offset: '+01:00' },
      { value: 'Europe/Berlin', label: 'CET (Berlin)', offset: '+01:00' },
      { value: 'Europe/Rome', label: 'CET (Rome)', offset: '+01:00' },
      { value: 'Europe/Madrid', label: 'CET (Madrid)', offset: '+01:00' },
      { value: 'Europe/Amsterdam', label: 'CET (Amsterdam)', offset: '+01:00' },
      { value: 'Europe/Stockholm', label: 'CET (Stockholm)', offset: '+01:00' },
      { value: 'Europe/Moscow', label: 'MSK (Moscow)', offset: '+03:00' },
    ],
  },
  {
    label: 'timezone.regions.asia',
    options: [
      { value: 'Asia/Tokyo', label: 'JST (Tokyo)', offset: '+09:00' },
      { value: 'Asia/Shanghai', label: 'CST (Shanghai)', offset: '+08:00' },
      { value: 'Asia/Hong_Kong', label: 'HKT (Hong Kong)', offset: '+08:00' },
      { value: 'Asia/Singapore', label: 'SGT (Singapore)', offset: '+08:00' },
      { value: 'Asia/Seoul', label: 'KST (Seoul)', offset: '+09:00' },
      { value: 'Asia/Kolkata', label: 'IST (India)', offset: '+05:30' },
      { value: 'Asia/Dubai', label: 'GST (Dubai)', offset: '+04:00' },
      { value: 'Asia/Bangkok', label: 'ICT (Bangkok)', offset: '+07:00' },
    ],
  },
  {
    label: 'timezone.regions.australiaPacific',
    options: [
      { value: 'Australia/Sydney', label: 'AEDT (Sydney)', offset: '+11:00' },
      { value: 'Australia/Melbourne', label: 'AEDT (Melbourne)', offset: '+11:00' },
      { value: 'Australia/Brisbane', label: 'AEST (Brisbane)', offset: '+10:00' },
      { value: 'Australia/Perth', label: 'AWST (Perth)', offset: '+08:00' },
      { value: 'Pacific/Auckland', label: 'NZDT (Auckland)', offset: '+13:00' },
      { value: 'Pacific/Honolulu', label: 'HST (Honolulu)', offset: '-10:00' },
    ],
  },
]

// Flatten timezones for search
const flatTimezones = [
  { value: 'UTC', label: 'UTC', offset: '+00:00' },
  ...timezones.flatMap((group) => group.options || []),
]

interface TimezoneSelectProps {
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  className?: string
}

export function TimezoneSelect({
  value,
  onValueChange,
  placeholder,
  className,
}: TimezoneSelectProps) {
  const t = useTranslations()
  const [open, setOpen] = React.useState(false)
  const [searchTerm, setSearchTerm] = React.useState('')
  const scrollContainerRef = React.useRef<HTMLDivElement>(null)

  const selectedTimezone = flatTimezones.find((tz) => tz.value === value)

  const filteredTimezones = React.useMemo(() => {
    if (!searchTerm) return timezones

    const term = searchTerm.toLowerCase()
    const filtered = []

    // Check UTC
    if ('utc'.includes(term)) {
      filtered.push(timezones[0])
    }

    // Check regional groups
    timezones.slice(1).forEach((group) => {
      const filteredOptions = group.options?.filter(
        (tz) => tz.label.toLowerCase().includes(term) || tz.value.toLowerCase().includes(term)
      )
      if (filteredOptions && filteredOptions.length > 0) {
        filtered.push({ ...group, options: filteredOptions })
      }
    })

    return filtered
  }, [searchTerm])

  const handleSelect = (timezoneValue: string) => {
    onValueChange(timezoneValue)
    setOpen(false)
    setSearchTerm('')
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn('w-full justify-between', className)}
        >
          {selectedTimezone ? (
            <span className="flex items-center">
              {selectedTimezone.label}
              <span className="text-muted-foreground ml-2 text-xs">{selectedTimezone.offset}</span>
            </span>
          ) : (
            placeholder || t('timezone.searchPlaceholder')
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0">
        <div className="flex h-[350px] flex-col">
          {/* Search input */}
          <div className="flex items-center border-b px-3 py-3">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <Input
              placeholder={t('timezone.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="border-0 bg-transparent p-0 focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>

          {/* Scrollable timezone list */}
          <div
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto"
            style={{
              maxHeight: '280px',
              minHeight: '280px',
            }}
            onWheel={(e) => {
              e.stopPropagation()
              if (scrollContainerRef.current) {
                scrollContainerRef.current.scrollTop += e.deltaY
              }
            }}
          >
            <div className="p-1">
              {filteredTimezones.length === 0 ? (
                <div className="text-muted-foreground py-8 text-center text-sm">
                  {t('timezone.noTimezoneFound')}
                </div>
              ) : (
                <>
                  {/* Show timezones */}
                  {filteredTimezones.map((group) => (
                    <div key={group.label} className="mb-1">
                      {group.value ? (
                        // UTC case
                        <div
                          className={cn(
                            'hover:bg-accent/80 flex cursor-pointer items-center justify-between rounded-md px-3 py-2.5 text-sm transition-colors',
                            value === group.value && 'bg-accent text-accent-foreground'
                          )}
                          onClick={() => handleSelect(group.value)}
                        >
                          <div className="flex items-center">
                            <Check
                              className={cn(
                                'mr-3 h-4 w-4',
                                value === group.value ? 'opacity-100' : 'opacity-0'
                              )}
                            />
                            <span className="font-medium">{group.label}</span>
                          </div>
                          <span className="bg-muted text-muted-foreground rounded px-2 py-0.5 text-xs">
                            {group.offset}
                          </span>
                        </div>
                      ) : (
                        // Regional groups
                        <>
                          <div className="text-muted-foreground border-b px-3 py-2 text-xs font-semibold tracking-wide uppercase">
                            {group.label}
                          </div>
                          <div className="mb-3 space-y-0.5">
                            {group.options?.map((timezone) => (
                              <div
                                key={timezone.value}
                                className={cn(
                                  'hover:bg-accent/80 flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-sm transition-colors',
                                  value === timezone.value && 'bg-accent text-accent-foreground'
                                )}
                                onClick={() => handleSelect(timezone.value)}
                              >
                                <div className="flex items-center">
                                  <Check
                                    className={cn(
                                      'mr-3 h-4 w-4',
                                      value === timezone.value ? 'opacity-100' : 'opacity-0'
                                    )}
                                  />
                                  <span>{timezone.label}</span>
                                </div>
                                <span className="bg-muted text-muted-foreground rounded px-2 py-0.5 text-xs">
                                  {timezone.offset}
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
