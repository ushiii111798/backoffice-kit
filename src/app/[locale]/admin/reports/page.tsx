'use client'

import { useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { useReports, useCreateReport, useUpdateReport } from '@/hooks/use-admin'
import { ReportFrequency, ReportType, TimeRange, NotificationType } from '@prisma/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Plus, Play, Edit, Trash2, Calendar, Clock, Mail, MessageSquare, Send } from 'lucide-react'
import { formatInUserTimezone } from '@/lib/timezone'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import type { CreateReportRequest, UpdateReportRequest, Report } from '@/hooks/use-admin'

interface EmailConfig {
  recipients: string[]
}

interface SlackConfig {
  webhookUrl: string
}

interface TelegramConfig {
  botToken: string
  chatId: string
}

type NotificationConfig = EmailConfig | SlackConfig | TelegramConfig

interface ReportFormData {
  name: string
  description: string
  frequency: ReportFrequency
  customFrequency: string
  scheduleTime: string
  weekDay: string
  monthDay: string
  reportType: ReportType
  timeRange: TimeRange
  customStartDate: string
  customEndDate: string
  notifications: Array<{
    type: NotificationType
    config: NotificationConfig
  }>
}

const initialFormData: ReportFormData = {
  name: '',
  description: '',
  frequency: ReportFrequency.DAILY,
  customFrequency: '',
  scheduleTime: '09:00',
  weekDay: '1',
  monthDay: '1',
  reportType: ReportType.COST_SUMMARY,
  timeRange: TimeRange.LAST_30_DAYS,
  customStartDate: '',
  customEndDate: '',
  notifications: [],
}

// Function to parse schedule back into form fields
const parseSchedule = (schedule: string, frequency: ReportFrequency) => {
  // Default values
  let scheduleTime = '09:00'
  let weekDay = '1'
  let monthDay = '1'
  let customFrequency = ''

  if (frequency === ReportFrequency.CUSTOM) {
    customFrequency = schedule
  } else {
    // Parse cron expression: minute hour day month weekday
    const parts = schedule.split(' ')
    if (parts.length >= 2) {
      const minute = parseInt(parts[0])
      const hour = parseInt(parts[1])
      scheduleTime = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
    }

    if (frequency === ReportFrequency.WEEKLY && parts.length >= 5) {
      weekDay = parts[4]
    }

    if (frequency === ReportFrequency.MONTHLY && parts.length >= 3) {
      monthDay = parts[2]
    }
  }

  return { scheduleTime, weekDay, monthDay, customFrequency }
}

interface ReportConfig {
  timeRange?: TimeRange
  customStartDate?: string
  customEndDate?: string
  notifications?: Array<{
    type: NotificationType
    config: NotificationConfig
  }>
}

export default function ScheduledReportsPage() {
  const { user } = useAuth()
  const t = useTranslations()
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [formData, setFormData] = useState<ReportFormData>(initialFormData)
  const [editingReport, setEditingReport] = useState<Report | null>(null)
  const [editingReportId, setEditingReportId] = useState<string | null>(null)
  const [alertDialog, setAlertDialog] = useState<{
    isOpen: boolean
    title: string
    message: string
    variant?: 'default' | 'destructive'
  } | null>(null)
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean
    title: string
    message: string
    onConfirm: () => void
  } | null>(null)
  const [isPendingSubmission, setIsPendingSubmission] = useState(false)

  // Use React Query hooks
  const { data: reportsData, isLoading } = useReports()
  const reports = reportsData?.reports || []

  const createReportMutation = useCreateReport()
  const updateReportMutation = useUpdateReport(editingReportId || '')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validate custom date range
    if (formData.timeRange === TimeRange.CUSTOM) {
      if (!formData.customStartDate || !formData.customEndDate) {
        setAlertDialog({
          isOpen: true,
          title: t('admin.reports.error.invalidDateRange'),
          message: t('admin.reports.error.selectBothDates'),
          variant: 'destructive',
        })
        return
      }

      const startDate = new Date(formData.customStartDate)
      const endDate = new Date(formData.customEndDate)

      if (startDate >= endDate) {
        setAlertDialog({
          isOpen: true,
          title: t('admin.reports.error.invalidDateRange'),
          message: t('admin.reports.error.endDateAfterStart'),
          variant: 'destructive',
        })
        return
      }
    }

    // Validate custom frequency
    if (formData.frequency === ReportFrequency.CUSTOM && !formData.customFrequency.trim()) {
      setAlertDialog({
        isOpen: true,
        title: t('admin.reports.error.missingCronExpression'),
        message: t('admin.reports.error.enterCronExpression'),
        variant: 'destructive',
      })
      return
    }

    // If basic validation passes, proceed to submit
    await submitFormData()
  }

  const submitFormData = async () => {
    // Check email notifications before submission
    const emailNotifications = formData.notifications.filter(
      (n) => n.type === NotificationType.EMAIL
    )
    if (emailNotifications.length > 0 && user?.tenantId) {
      try {
        // We can't use the hook here because it's inside a function, so we'll keep the fetch
        const response = await fetch(`/api/admin/tenants/${user.tenantId}/email-settings`, {
          credentials: 'include',
        })

        if (response.status === 404) {
          // No email settings configured
          setIsPendingSubmission(true)
          setConfirmDialog({
            isOpen: true,
            title: t('admin.reports.error.smtpNotConfigured'),
            message: t('admin.reports.error.smtpNotConfiguredMessage'),
            onConfirm: async () => {
              setConfirmDialog(null)
              setIsPendingSubmission(false)
              await actuallySubmitFormData()
            },
          })
          return // Stop submission until user confirms
        }

        if (!response.ok) {
          throw new Error('Failed to fetch email settings')
        }

        const data = await response.json()
        const emailSettings = data.data || data // Handle both formats

        if (!emailSettings.smtpHost) {
          setIsPendingSubmission(true)
          setConfirmDialog({
            isOpen: true,
            title: t('admin.reports.error.smtpNotConfigured'),
            message: t('admin.reports.error.smtpNotConfiguredMessage'),
            onConfirm: async () => {
              setConfirmDialog(null)
              setIsPendingSubmission(false)
              await actuallySubmitFormData()
            },
          })
          return // Stop submission until user confirms
        }
      } catch {
        setIsPendingSubmission(true)
        setConfirmDialog({
          isOpen: true,
          title: t('admin.reports.error.emailSettingsWarning'),
          message: t('admin.reports.error.emailSettingsWarningMessage'),
          onConfirm: async () => {
            setConfirmDialog(null)
            setIsPendingSubmission(false)
            await actuallySubmitFormData()
          },
        })
        return // Stop submission until user confirms
      }
    }

    // If no email notifications or email settings are OK, proceed with submission
    await actuallySubmitFormData()
  }

  const actuallySubmitFormData = async () => {
    try {
      let schedule: string

      if (formData.frequency === ReportFrequency.CUSTOM) {
        schedule = formData.customFrequency
      } else {
        // Generate schedule based on preset frequency and user-selected time
        const [hour, minute] = formData.scheduleTime.split(':').map(Number)

        switch (formData.frequency) {
          case ReportFrequency.DAILY:
            schedule = `${minute} ${hour} * * *`
            break
          case ReportFrequency.WEEKLY:
            schedule = `${minute} ${hour} * * ${formData.weekDay}`
            break
          case ReportFrequency.MONTHLY:
            schedule = `${minute} ${hour} ${formData.monthDay} * *`
            break
          default:
            throw new Error(`Unsupported frequency: ${formData.frequency}`)
        }
      }

      if (editingReport) {
        const updateData = {
          name: formData.name,
          description: formData.description,
          reportType: formData.reportType,
          frequency: formData.frequency,
          schedule,
          recipients: formData.notifications
            .filter((n) => n.type === NotificationType.EMAIL)
            .flatMap((n) => (n.config as EmailConfig).recipients),
          enabled: true,
          timeRange: formData.timeRange,
          customStartDate: formData.customStartDate,
          customEndDate: formData.customEndDate,
          notifications: formData.notifications.map((n) => ({
            type:
              n.type === NotificationType.EMAIL
                ? ('email' as const)
                : n.type === NotificationType.SLACK
                  ? ('slack' as const)
                  : ('webhook' as const),
            target:
              n.type === NotificationType.EMAIL
                ? (n.config as EmailConfig).recipients[0] || ''
                : n.type === NotificationType.SLACK
                  ? (n.config as SlackConfig).webhookUrl
                  : '',
            enabled: true,
          })),
        }
        await updateReportMutation.mutateAsync(updateData as UpdateReportRequest)
        setEditingReport(null)
        setEditingReportId(null)
      } else {
        const createData = {
          name: formData.name,
          description: formData.description,
          reportType: formData.reportType,
          frequency: formData.frequency,
          schedule,
          recipients: formData.notifications
            .filter((n) => n.type === NotificationType.EMAIL)
            .flatMap((n) => (n.config as EmailConfig).recipients),
          enabled: true,
          timeRange: formData.timeRange,
          customStartDate: formData.customStartDate,
          customEndDate: formData.customEndDate,
          notifications: formData.notifications.map((n) => ({
            type:
              n.type === NotificationType.EMAIL
                ? ('email' as const)
                : n.type === NotificationType.SLACK
                  ? ('slack' as const)
                  : ('webhook' as const),
            target:
              n.type === NotificationType.EMAIL
                ? (n.config as EmailConfig).recipients[0] || ''
                : n.type === NotificationType.SLACK
                  ? (n.config as SlackConfig).webhookUrl
                  : '',
            enabled: true,
          })),
        }
        await createReportMutation.mutateAsync(createData as CreateReportRequest)
      }

      setIsCreateDialogOpen(false)
      setFormData(initialFormData)
      setIsPendingSubmission(false)
      toast.success(
        editingReport
          ? t('admin.reports.success.reportUpdated')
          : t('admin.reports.success.reportCreated')
      )
    } catch (error) {
      setIsPendingSubmission(false)
      toast.error(
        error instanceof Error ? error.message : t('admin.reports.error.failedToSaveReport')
      )
    }
  }

  const handleDeleteConfirm = async (reportId: string) => {
    setConfirmDialog(null)
    try {
      const response = await fetch(`/api/admin/reports/${reportId}`, {
        method: 'DELETE',
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error('Failed to delete report')
      }

      toast.success(t('admin.reports.success.reportDeleted'))
      // Refetch reports data
      window.location.reload()
    } catch {
      toast.error(t('admin.reports.error.failedToDeleteReport'))
    }
  }

  const handleDelete = (reportId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: t('admin.reports.deleteConfirm.title'),
      message: t('admin.reports.deleteConfirm.message'),
      onConfirm: () => handleDeleteConfirm(reportId),
    })
  }

  const handleToggleActive = async (reportId: string, isActive: boolean) => {
    try {
      const response = await fetch(`/api/admin/reports/${reportId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          isActive: isActive,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to update report')
      }

      toast.success(t('admin.reports.success.reportStatusUpdated'))
      // Refetch reports data
      window.location.reload()
    } catch {
      toast.error(t('admin.reports.error.failedToUpdateReport'))
    }
  }

  const handleExecute = async (reportId: string) => {
    try {
      const response = await fetch(`/api/admin/reports/${reportId}/execute`, {
        method: 'POST',
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error('Failed to execute report')
      }

      // Show success message
      setAlertDialog({
        isOpen: true,
        title: t('admin.reports.success.title'),
        message: t('admin.reports.success.reportExecutionStarted'),
      })
    } catch {
      setAlertDialog({
        isOpen: true,
        title: t('admin.reports.error.executionFailed'),
        message: t('admin.reports.error.failedToExecuteReport'),
        variant: 'destructive',
      })
    }
  }

  const handleEdit = (report: Report) => {
    setEditingReport(report)
    setEditingReportId(report.id)
    // Convert frequency to enum value
    const frequency = report.frequency as ReportFrequency

    const { scheduleTime, weekDay, monthDay, customFrequency } = parseSchedule(
      report.schedule || '',
      frequency
    )

    // Extract data from report config
    const config = (report.config as ReportConfig) || {}

    // Convert report data to enum values
    const reportType = report.type as ReportType
    const timeRange = (config.timeRange as TimeRange) || TimeRange.LAST_30_DAYS

    setFormData({
      name: report.name,
      description: report.description || '',
      frequency: frequency,
      customFrequency: customFrequency,
      scheduleTime,
      weekDay,
      monthDay,
      reportType: reportType,
      timeRange: timeRange,
      customStartDate: config.customStartDate || '',
      customEndDate: config.customEndDate || '',
      notifications: config.notifications || [],
    })
    setIsCreateDialogOpen(true)
  }

  const addNotification = (type: NotificationType) => {
    const defaultConfig: NotificationConfig =
      type === NotificationType.EMAIL
        ? { recipients: [] }
        : type === NotificationType.SLACK
          ? { webhookUrl: '' }
          : { botToken: '', chatId: '' }

    setFormData((prev) => ({
      ...prev,
      notifications: [...prev.notifications, { type, config: defaultConfig }],
    }))
  }

  const removeNotification = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((_, i) => i !== index),
    }))
  }

  const updateNotificationConfig = (index: number, config: NotificationConfig) => {
    setFormData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n, i) => (i === index ? { ...n, config } : n)),
    }))
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">{t('admin.reports.loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('admin.reports.title')}</h1>
          <p className="text-gray-600">{t('admin.reports.description')}</p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              {t('admin.reports.createReport')}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingReport
                  ? t('admin.reports.editReport')
                  : t('admin.reports.createScheduledReport')}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">{t('admin.reports.form.reportName')}</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="frequency">{t('admin.reports.form.frequencyLabel')}</Label>
                  <Select
                    value={formData.frequency}
                    onValueChange={(value) =>
                      setFormData((prev) => ({ ...prev, frequency: value as ReportFrequency }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ReportFrequency.DAILY}>
                        {t('admin.reports.form.frequency.daily')}
                      </SelectItem>
                      <SelectItem value={ReportFrequency.WEEKLY}>
                        {t('admin.reports.form.frequency.weekly')}
                      </SelectItem>
                      <SelectItem value={ReportFrequency.MONTHLY}>
                        {t('admin.reports.form.frequency.monthly')}
                      </SelectItem>
                      <SelectItem value={ReportFrequency.CUSTOM}>
                        {t('admin.reports.form.frequency.custom')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Custom Frequency Input */}
              {formData.frequency === ReportFrequency.CUSTOM && (
                <div>
                  <Label htmlFor="customFrequency">{t('admin.reports.form.customFrequency')}</Label>
                  <Input
                    id="customFrequency"
                    value={formData.customFrequency}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, customFrequency: e.target.value }))
                    }
                    placeholder="e.g., 0 9 * * * (daily at 9 AM)"
                    required
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    Enter a cron expression. Examples: &apos;0 9 * * *&apos; (daily at 9 AM),
                    &apos;0 9 * * 1&apos; (Mondays at 9 AM)
                  </p>
                </div>
              )}

              {/* Schedule Time for Preset Frequencies */}
              {formData.frequency !== ReportFrequency.CUSTOM && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <Label htmlFor="scheduleTime">{t('admin.reports.form.time')}</Label>
                    <Input
                      id="scheduleTime"
                      type="time"
                      value={formData.scheduleTime}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, scheduleTime: e.target.value }))
                      }
                      required
                    />
                  </div>

                  {formData.frequency === ReportFrequency.WEEKLY && (
                    <div>
                      <Label htmlFor="weekDay">{t('admin.reports.form.dayOfWeek')}</Label>
                      <Select
                        value={formData.weekDay}
                        onValueChange={(value) =>
                          setFormData((prev) => ({ ...prev, weekDay: value }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">{t('admin.reports.form.days.monday')}</SelectItem>
                          <SelectItem value="2">{t('admin.reports.form.days.tuesday')}</SelectItem>
                          <SelectItem value="3">
                            {t('admin.reports.form.days.wednesday')}
                          </SelectItem>
                          <SelectItem value="4">{t('admin.reports.form.days.thursday')}</SelectItem>
                          <SelectItem value="5">{t('admin.reports.form.days.friday')}</SelectItem>
                          <SelectItem value="6">{t('admin.reports.form.days.saturday')}</SelectItem>
                          <SelectItem value="0">{t('admin.reports.form.days.sunday')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {formData.frequency === ReportFrequency.MONTHLY && (
                    <div>
                      <Label htmlFor="monthDay">{t('admin.reports.form.dayOfMonth')}</Label>
                      <Select
                        value={formData.monthDay}
                        onValueChange={(value) =>
                          setFormData((prev) => ({ ...prev, monthDay: value }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                            <SelectItem key={day} value={day.toString()}>
                              {day === 1
                                ? t('admin.reports.form.ordinals.first')
                                : day === 2
                                  ? t('admin.reports.form.ordinals.second')
                                  : day === 3
                                    ? t('admin.reports.form.ordinals.third')
                                    : t('admin.reports.form.ordinals.nth', { day })}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}

              <div>
                <Label htmlFor="description">{t('admin.reports.form.description')}</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, description: e.target.value }))
                  }
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="reportType">{t('admin.reports.form.reportTypeLabel')}</Label>
                  <Select
                    value={formData.reportType}
                    onValueChange={(value) =>
                      setFormData((prev) => ({ ...prev, reportType: value as ReportType }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ReportType.COST_SUMMARY}>
                        {t('admin.reports.form.reportType.costSummary')}
                      </SelectItem>
                      <SelectItem value={ReportType.SERVICE_BREAKDOWN}>
                        {t('admin.reports.form.reportType.serviceBreakdown')}
                      </SelectItem>
                      <SelectItem value={ReportType.FORECAST}>
                        {t('admin.reports.form.reportType.costForecast')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="timeRange">{t('admin.reports.form.timeRangeLabel')}</Label>
                  <Select
                    value={formData.timeRange}
                    onValueChange={(value) =>
                      setFormData((prev) => ({ ...prev, timeRange: value as TimeRange }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={TimeRange.TODAY}>
                        {t('admin.reports.form.timeRange.today')}
                      </SelectItem>
                      <SelectItem value={TimeRange.YESTERDAY}>
                        {t('admin.reports.form.timeRange.yesterday')}
                      </SelectItem>
                      <SelectItem value={TimeRange.LAST_7_DAYS}>
                        {t('admin.reports.form.timeRange.last7Days')}
                      </SelectItem>
                      <SelectItem value={TimeRange.LAST_14_DAYS}>
                        {t('admin.reports.form.timeRange.last14Days')}
                      </SelectItem>
                      <SelectItem value={TimeRange.LAST_30_DAYS}>
                        {t('admin.reports.form.timeRange.last30Days')}
                      </SelectItem>
                      <SelectItem value={TimeRange.LAST_60_DAYS}>
                        {t('admin.reports.form.timeRange.last60Days')}
                      </SelectItem>
                      <SelectItem value={TimeRange.LAST_90_DAYS}>
                        {t('admin.reports.form.timeRange.last90Days')}
                      </SelectItem>
                      <SelectItem value={TimeRange.LAST_6_MONTHS}>
                        {t('admin.reports.form.timeRange.last6Months')}
                      </SelectItem>
                      <SelectItem value={TimeRange.LAST_12_MONTHS}>
                        {t('admin.reports.form.timeRange.last12Months')}
                      </SelectItem>
                      <SelectItem value={TimeRange.THIS_WEEK}>
                        {t('admin.reports.form.timeRange.thisWeek')}
                      </SelectItem>
                      <SelectItem value={TimeRange.LAST_WEEK}>
                        {t('admin.reports.form.timeRange.lastWeek')}
                      </SelectItem>
                      <SelectItem value={TimeRange.THIS_MONTH}>
                        {t('admin.reports.form.timeRange.thisMonth')}
                      </SelectItem>
                      <SelectItem value={TimeRange.LAST_MONTH}>
                        {t('admin.reports.form.timeRange.lastMonth')}
                      </SelectItem>
                      <SelectItem value={TimeRange.THIS_QUARTER}>
                        {t('admin.reports.form.timeRange.thisQuarter')}
                      </SelectItem>
                      <SelectItem value={TimeRange.LAST_QUARTER}>
                        {t('admin.reports.form.timeRange.lastQuarter')}
                      </SelectItem>
                      <SelectItem value={TimeRange.THIS_YEAR}>
                        {t('admin.reports.form.timeRange.thisYear')}
                      </SelectItem>
                      <SelectItem value={TimeRange.LAST_YEAR}>
                        {t('admin.reports.form.timeRange.lastYear')}
                      </SelectItem>
                      <SelectItem value={TimeRange.CUSTOM}>
                        {t('admin.reports.form.timeRange.customRange')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Custom Date Range Inputs */}
              {formData.timeRange === TimeRange.CUSTOM && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="customStartDate">{t('admin.reports.form.startDate')}</Label>
                    <Input
                      id="customStartDate"
                      type="date"
                      value={formData.customStartDate}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, customStartDate: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="customEndDate">{t('admin.reports.form.endDate')}</Label>
                    <Input
                      id="customEndDate"
                      type="date"
                      value={formData.customEndDate}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, customEndDate: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <Label>{t('admin.reports.form.notificationsLabel')}</Label>
                <div className="space-y-2">
                  {formData.notifications.map((notification, index) => (
                    <div key={index} className="flex items-center space-x-2 rounded border p-2">
                      <div className="flex-1">
                        {notification.type === NotificationType.EMAIL && (
                          <Input
                            placeholder={t('admin.reports.form.notifications.emailAddress')}
                            value={(notification.config as EmailConfig).recipients?.[0] || ''}
                            onChange={(e) =>
                              updateNotificationConfig(index, { recipients: [e.target.value] })
                            }
                          />
                        )}
                        {notification.type === NotificationType.SLACK && (
                          <div>
                            <Input
                              placeholder={t('admin.reports.form.notifications.slackWebhookUrl')}
                              value={(notification.config as SlackConfig).webhookUrl || ''}
                              onChange={(e) =>
                                updateNotificationConfig(index, { webhookUrl: e.target.value })
                              }
                            />
                            <p className="mt-1 text-xs text-gray-500">
                              {t('admin.reports.form.notifications.slackWebhookHelp')}
                            </p>
                          </div>
                        )}
                        {notification.type === NotificationType.TELEGRAM && (
                          <div className="space-y-2">
                            <div>
                              <Input
                                placeholder={t('admin.reports.form.notifications.telegramBotToken')}
                                value={(notification.config as TelegramConfig).botToken || ''}
                                onChange={(e) =>
                                  updateNotificationConfig(index, {
                                    ...(notification.config as TelegramConfig),
                                    botToken: e.target.value,
                                  })
                                }
                              />
                              <p className="mt-1 text-xs text-gray-500">
                                {t('admin.reports.form.notifications.telegramBotTokenHelp')}
                              </p>
                            </div>
                            <div>
                              <Input
                                placeholder={t('admin.reports.form.notifications.telegramChatId')}
                                value={(notification.config as TelegramConfig).chatId || ''}
                                onChange={(e) =>
                                  updateNotificationConfig(index, {
                                    ...(notification.config as TelegramConfig),
                                    chatId: e.target.value,
                                  })
                                }
                              />
                              <p className="mt-1 text-xs text-gray-500">
                                {t('admin.reports.form.notifications.telegramChatIdHelp')}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => removeNotification(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <div className="flex space-x-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addNotification(NotificationType.EMAIL)}
                    >
                      <Mail className="mr-2 h-4 w-4" />
                      {t('admin.reports.form.notifications.addEmail')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addNotification(NotificationType.SLACK)}
                    >
                      <MessageSquare className="mr-2 h-4 w-4" />
                      {t('admin.reports.form.notifications.addSlack')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addNotification(NotificationType.TELEGRAM)}
                    >
                      <Send className="mr-2 h-4 w-4" />
                      {t('admin.reports.form.notifications.addTelegram')}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateDialogOpen(false)}
                >
                  {t('admin.reports.form.cancel')}
                </Button>
                <Button type="submit" disabled={isPendingSubmission}>
                  {isPendingSubmission
                    ? t('admin.reports.form.waiting')
                    : editingReport
                      ? t('admin.reports.form.updateReport')
                      : t('admin.reports.form.createReport')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.reports.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('admin.reports.table.name')}</TableHead>
                <TableHead>{t('admin.reports.table.type')}</TableHead>
                <TableHead>{t('admin.reports.table.frequency')}</TableHead>
                <TableHead>{t('admin.reports.table.status')}</TableHead>
                <TableHead>{t('admin.reports.table.lastRun')}</TableHead>
                <TableHead>{t('admin.reports.table.nextRun')}</TableHead>
                <TableHead>{t('admin.reports.table.notifications')}</TableHead>
                <TableHead>{t('admin.reports.table.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports?.map((report) => (
                <TableRow key={report.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">{report.name}</div>
                      {report.description && (
                        <div className="text-sm text-gray-500">{report.description}</div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{report.type.replace('_', ' ').toUpperCase()}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{report.schedule ? 'CUSTOM' : 'DAILY'}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={report.enabled}
                        onCheckedChange={(checked) => handleToggleActive(report.id, checked)}
                      />
                      <span className="text-sm">
                        {report.enabled
                          ? t('admin.reports.table.active')
                          : t('admin.reports.table.inactive')}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {report.lastRun ? (
                      <div className="text-sm">
                        <Calendar className="mr-1 inline h-4 w-4" />
                        {formatInUserTimezone(
                          report.lastRun,
                          user?.timezone || 'UTC',
                          'MMM d, yyyy'
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400">{t('admin.reports.table.never')}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {report.nextRun ? (
                      <div className="text-sm">
                        <Clock className="mr-1 inline h-4 w-4" />
                        {formatInUserTimezone(
                          report.nextRun,
                          user?.timezone || 'UTC',
                          'MMM d, yyyy'
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex space-x-1">
                      {(report.config as ReportConfig | undefined)?.notifications?.map(
                        (notification, index) => {
                          if (notification.type === NotificationType.EMAIL) {
                            const recipientCount =
                              (notification.config as EmailConfig)?.recipients?.length || 0
                            return (
                              <Badge key={index} variant="outline" className="text-xs">
                                <Mail className="mr-1 inline h-3 w-3" />
                                EMAIL ({recipientCount})
                              </Badge>
                            )
                          }
                          if (notification.type === NotificationType.SLACK) {
                            return (
                              <Badge key={index} variant="outline" className="text-xs">
                                <MessageSquare className="mr-1 inline h-3 w-3" />
                                SLACK
                              </Badge>
                            )
                          }
                          if (notification.type === NotificationType.TELEGRAM) {
                            return (
                              <Badge key={index} variant="outline" className="text-xs">
                                <Send className="mr-1 inline h-3 w-3" />
                                TELEGRAM
                              </Badge>
                            )
                          }
                          return null
                        }
                      )}
                      {(!(report.config as ReportConfig | undefined)?.notifications ||
                        (report.config as ReportConfig)?.notifications?.length === 0) && (
                        <span className="text-sm text-gray-400">
                          {t('admin.reports.table.none')}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex space-x-2">
                      <Button variant="outline" size="sm" onClick={() => handleExecute(report.id)}>
                        <Play className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleEdit(report)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleDelete(report.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Alert Dialog */}
      {alertDialog && (
        <AlertDialog
          isOpen={alertDialog.isOpen}
          title={alertDialog.title}
          message={alertDialog.message}
          variant={alertDialog.variant}
          onClose={() => setAlertDialog(null)}
        />
      )}

      {/* Confirm Dialog */}
      {confirmDialog && (
        <ConfirmDialog
          isOpen={confirmDialog.isOpen}
          title={confirmDialog.title}
          message={confirmDialog.message}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => {
            setConfirmDialog(null)
            setIsPendingSubmission(false)
          }}
        />
      )}
    </div>
  )
}
