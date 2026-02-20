import { useCallback } from 'react'
import { useAppDispatch, useAppSelector } from '@/lib/store'
import {
  setDateRange,
  setGranularity,
  setCustomDateRange,
  refreshDates,
  selectTimeRangeState,
  DateRangeOption,
  GranularityOption,
} from '@/lib/features/time-range/timeRangeSlice'

export function useTimeRange() {
  const dispatch = useAppDispatch()
  const timeRangeState = useAppSelector(selectTimeRangeState)

  const updateDateRange = useCallback(
    (dateRange: DateRangeOption) => {
      dispatch(setDateRange(dateRange))
    },
    [dispatch]
  )

  const updateGranularity = useCallback(
    (granularity: GranularityOption) => {
      dispatch(setGranularity(granularity))
    },
    [dispatch]
  )

  const updateCustomDateRange = useCallback(
    (startDate: string, endDate: string) => {
      dispatch(setCustomDateRange({ startDate, endDate }))
    },
    [dispatch]
  )

  const refreshTimeRange = useCallback(() => {
    dispatch(refreshDates())
  }, [dispatch])

  return {
    // State
    dateRange: timeRangeState.dateRange,
    granularity: timeRangeState.granularity,
    startDate: timeRangeState.startDate,
    endDate: timeRangeState.endDate,

    // Actions
    setDateRange: updateDateRange,
    setGranularity: updateGranularity,
    setCustomDateRange: updateCustomDateRange,
    refreshDates: refreshTimeRange,
  }
}
