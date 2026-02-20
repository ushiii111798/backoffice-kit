import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns'

export type DateRangeOption = '7' | '30' | '90' | 'current-month'
export type GranularityOption = 'DAILY' | 'MONTHLY'

export interface TimeRangeState {
  dateRange: DateRangeOption
  granularity: GranularityOption
  startDate: string
  endDate: string
}

// Helper function to calculate dates based on range
function calculateDates(range: DateRangeOption): { startDate: string; endDate: string } {
  const today = new Date()

  if (range === 'current-month') {
    return {
      startDate: format(startOfMonth(today), 'yyyy-MM-dd'),
      endDate: format(endOfMonth(today), 'yyyy-MM-dd'),
    }
  } else {
    return {
      startDate: format(subDays(today, parseInt(range)), 'yyyy-MM-dd'),
      endDate: format(today, 'yyyy-MM-dd'),
    }
  }
}

// Initial state
const initialDates = calculateDates('30')

const initialState: TimeRangeState = {
  dateRange: '30',
  granularity: 'DAILY',
  startDate: initialDates.startDate,
  endDate: initialDates.endDate,
}

const timeRangeSlice = createSlice({
  name: 'timeRange',
  initialState,
  reducers: {
    setDateRange: (state, action: PayloadAction<DateRangeOption>) => {
      state.dateRange = action.payload
      const newDates = calculateDates(action.payload)
      state.startDate = newDates.startDate
      state.endDate = newDates.endDate
    },
    setGranularity: (state, action: PayloadAction<GranularityOption>) => {
      state.granularity = action.payload
    },
    setCustomDateRange: (state, action: PayloadAction<{ startDate: string; endDate: string }>) => {
      state.startDate = action.payload.startDate
      state.endDate = action.payload.endDate
      // Reset dateRange to indicate custom range
      state.dateRange = '30' // fallback, could add 'custom' option later
    },
    refreshDates: (state) => {
      // Recalculate dates based on current dateRange (useful for current-month)
      const newDates = calculateDates(state.dateRange)
      state.startDate = newDates.startDate
      state.endDate = newDates.endDate
    },
  },
})

export const { setDateRange, setGranularity, setCustomDateRange, refreshDates } =
  timeRangeSlice.actions

export default timeRangeSlice.reducer

// Selectors
export const selectDateRange = (state: { timeRange: TimeRangeState }) => state.timeRange.dateRange
export const selectGranularity = (state: { timeRange: TimeRangeState }) =>
  state.timeRange.granularity
export const selectStartDate = (state: { timeRange: TimeRangeState }) => state.timeRange.startDate
export const selectEndDate = (state: { timeRange: TimeRangeState }) => state.timeRange.endDate
export const selectTimeRangeState = (state: { timeRange: TimeRangeState }) => state.timeRange
