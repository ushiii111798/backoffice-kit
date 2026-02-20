'use client'

import { useAuth } from '@/lib/auth-context'
import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Bug,
  Database,
  Settings,
  Server,
  Play,
  Pause,
  AlertTriangle,
  Activity,
  HardDrive,
  Cpu,
  MemoryStick,
  Network,
  RefreshCw,
  FileText,
  CheckCircle2,
  XCircle,
  Timer,
  Info,
  Loader2,
  Trash2,
} from 'lucide-react'
import { UserRole, JobStatus, JobType } from '@prisma/client'
import { useSystemStatus, useDatabaseStatus, useSystemConfig } from '@/hooks/use-admin'
import { apiClient } from '@/lib/api-client'
import { formatDistanceToNow } from 'date-fns'
import { Switch } from '@/components/ui/switch'

interface SchedulerDebugData {
  scheduler: {
    status: {
      isInitialized: boolean
      tasksCount: number
      startTime: string
    }
    uptime: number
    tasksCount: number
    isInitialized: boolean
  }
  statistics: {
    totalJobs: number
    pendingJobs: number
    runningJobs: number
    failedJobs: number
    successRate: number
    jobTypes: Array<{
      type: JobType
      count: number
    }>
  }
  scheduledTasks: Array<{
    id: string
    name: string
    type: 'system' | 'report' | 'custom'
    schedule: string
    description: string
    isActive: boolean
    lastRun?: string
    nextRun?: string
    metadata?: Record<string, unknown>
  }>
  scheduledReports: Array<{
    id: string
    name: string
    frequency: string
    schedule: string
    lastRunAt?: string
    tenantId: string
    tenant: { name: string }
  }>
  recentJobs: Array<{
    id: string
    type: JobType
    status: JobStatus
    priority: number
    createdAt: string
    scheduledFor: string
    startedAt?: string
    completedAt?: string
    failedAt?: string
    error?: string
    tenant?: { id: string; name: string }
    metadata?: Record<string, unknown>
    executions?: Array<{
      id: string
      status: JobStatus
      startedAt: string
      completedAt?: string
      duration?: number
      error?: string
    }>
  }>
  recentExecutions: Array<{
    id: string
    jobId: string
    status: JobStatus
    startedAt: string
    completedAt?: string
    duration?: number
    error?: string
    job: {
      type: JobType
      tenantId?: string
      tenant?: { name: string }
    }
  }>
}

interface JobLogs {
  job: {
    id: string
    type: JobType
    status: JobStatus
    payload: Record<string, unknown> | null
    priority: number
    createdAt: string
    scheduledFor: string
    tenant?: { id: string; name: string }
    metadata?: Record<string, unknown>
    error?: string
  }
  executions: Array<{
    id: string
    status: JobStatus
    startedAt: string
    completedAt?: string
    duration?: number
    error?: string
    logs?: Record<string, unknown>
    instanceId: string
  }>
}

export default function SystemDebugPage() {
  const { user } = useAuth()
  const t = useTranslations('admin.system.debug')
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState('scheduler')
  const [configFilter, setConfigFilter] = useState({
    category: 'all',
    search: '',
    showSensitive: true,
  })
  const [selectedJob, setSelectedJob] = useState<string | null>(null)
  const [logsDialogOpen, setLogsDialogOpen] = useState(false)
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [refreshInterval, setRefreshInterval] = useState(5000)

  // Fetch scheduler debug data
  const {
    data: schedulerData,
    isLoading: schedulerLoading,
    error: schedulerError,
  } = useQuery<SchedulerDebugData>({
    queryKey: ['scheduler-debug', autoRefresh],
    queryFn: async () => {
      return await apiClient.get<SchedulerDebugData>(
        '/api/admin/system/debug/scheduler?includeJobs=true&includeExecutions=true'
      )
    },
    enabled: activeTab === 'scheduler',
    refetchInterval: autoRefresh ? refreshInterval : false,
  })

  // Fetch job logs
  const { data: jobLogs, isLoading: logsLoading } = useQuery<JobLogs>({
    queryKey: ['job-logs', selectedJob],
    queryFn: async () => {
      return await apiClient.get<JobLogs>(`/api/admin/system/debug/scheduler/${selectedJob}/logs`)
    },
    enabled: !!selectedJob && logsDialogOpen,
  })

  // Other data fetching hooks
  const { data: systemStatus, isLoading: systemLoading } = useSystemStatus({
    enabled: activeTab === 'system',
  })

  const { data: databaseStatus, isLoading: databaseLoading } = useDatabaseStatus({
    enabled: activeTab === 'database',
  })

  const { data: configurations = [], isLoading: configLoading } = useSystemConfig({
    enabled: activeTab === 'config',
  })

  // Mutations
  const triggerJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      return await apiClient.post(`/api/admin/system/debug/scheduler/${jobId}/trigger`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduler-debug'] })
      toast.success(t('messages.jobTriggeredSuccess'))
    },
    onError: () => {
      toast.error(t('messages.jobTriggerFailed'))
    },
  })

  const pauseJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      return await apiClient.post(`/api/admin/system/debug/scheduler/${jobId}/pause`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduler-debug'] })
      toast.success(t('messages.jobPausedSuccess'))
    },
    onError: () => {
      toast.error(t('messages.jobPauseFailed'))
    },
  })

  const resumeJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      return await apiClient.post(`/api/admin/system/debug/scheduler/${jobId}/resume`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduler-debug'] })
      toast.success(t('messages.jobResumedSuccess'))
    },
    onError: () => {
      toast.error(t('messages.jobResumeFailed'))
    },
  })

  const cancelJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      return await apiClient.post(`/api/admin/system/debug/scheduler/${jobId}/cancel`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduler-debug'] })
      toast.success(t('messages.jobCancelledSuccess'))
    },
    onError: () => {
      toast.error(t('messages.jobCancelFailed'))
    },
  })

  const startSchedulerMutation = useMutation({
    mutationFn: async () => {
      return await apiClient.post('/api/admin/system/debug/scheduler/start')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduler-debug'] })
      toast.success(t('messages.schedulerStartedSuccess'))
    },
    onError: () => {
      toast.error(t('messages.schedulerStartFailed'))
    },
  })

  const stopSchedulerMutation = useMutation({
    mutationFn: async () => {
      return await apiClient.post('/api/admin/system/debug/scheduler/stop')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduler-debug'] })
      toast.success(t('messages.schedulerStoppedSuccess'))
    },
    onError: () => {
      toast.error(t('messages.schedulerStopFailed'))
    },
  })

  // Auto-refresh effect
  useEffect(() => {
    if (autoRefresh && activeTab === 'scheduler') {
      const interval = setInterval(() => {
        queryClient.invalidateQueries({ queryKey: ['scheduler-debug'] })
      }, refreshInterval)
      return () => clearInterval(interval)
    }
  }, [autoRefresh, refreshInterval, activeTab, queryClient])

  // Check if user is system admin
  if (!user || user.role !== UserRole.SYSTEM_ADMIN) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <AlertTriangle className="mx-auto h-12 w-12 text-yellow-500" />
          <h2 className="mt-4 text-lg font-semibold">{t('accessDenied.title')}</h2>
          <p className="text-gray-600">{t('accessDenied.description')}</p>
        </div>
      </div>
    )
  }

  const getStatusBadge = (status: string) => {
    const variants = {
      [JobStatus.PENDING]: 'bg-gray-100 text-gray-800',
      [JobStatus.RUNNING]: 'bg-blue-100 text-blue-800',
      [JobStatus.COMPLETED]: 'bg-green-100 text-green-800',
      [JobStatus.FAILED]: 'bg-red-100 text-red-800',
      [JobStatus.CANCELLED]: 'bg-yellow-100 text-yellow-800',
      [JobStatus.RETRYING]: 'bg-orange-100 text-orange-800',
      active: 'bg-green-100 text-green-800',
      paused: 'bg-yellow-100 text-yellow-800',
      connected: 'bg-green-100 text-green-800',
      disconnected: 'bg-red-100 text-red-800',
    } as Record<string, string>

    return <Badge className={variants[status] || 'bg-gray-100 text-gray-800'}>{status}</Badge>
  }

  const formatBytes = (bytes: number) => {
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
    if (bytes === 0) return '0 Bytes'
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + ' ' + sizes[i]
  }

  const formatDuration = (ms?: number) => {
    if (!ms) return '-'
    if (ms < 1000) return `${ms}ms`
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`
    return `${(ms / 60000).toFixed(1)}m`
  }

  const getJobTypeIcon = (type: JobType) => {
    const icons = {
      [JobType.SCHEDULED_REPORT]: FileText,
      [JobType.SESSION_CLEANUP]: Timer,
      [JobType.DATA_CLEANUP]: Trash2,
      [JobType.CUSTOM]: Settings,
    } as Record<JobType, React.ComponentType<{ className: string }>>

    const Icon = icons[type] || Info
    return <Icon className="h-4 w-4" />
  }

  // Filter configurations
  const filteredConfigurations = configurations.filter((config) => {
    const matchesCategory =
      configFilter.category === 'all' || config.category === configFilter.category
    const matchesSearch =
      config.key.toLowerCase().includes(configFilter.search.toLowerCase()) ||
      config.description.toLowerCase().includes(configFilter.search.toLowerCase())
    const matchesSensitive = configFilter.showSensitive || !config.sensitive

    return matchesCategory && matchesSearch && matchesSensitive
  })

  // Group configurations by category
  const groupedConfigurations = filteredConfigurations.reduce(
    (acc, config) => {
      if (!acc[config.category]) {
        acc[config.category] = []
      }
      acc[config.category].push(config)
      return acc
    },
    {} as Record<string, typeof configurations>
  )

  const availableCategories = Array.from(new Set(configurations.map((c) => c.category))).sort()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center space-x-2 text-2xl font-bold text-gray-900">
          <Bug className="h-8 w-8" />
          <span>{t('title')}</span>
        </h1>
        <p className="text-gray-600">{t('description')}</p>
      </div>

      <Tabs
        defaultValue="scheduler"
        value={activeTab}
        onValueChange={setActiveTab}
        className="space-y-6"
      >
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="scheduler">{t('tabs.scheduler')}</TabsTrigger>
          <TabsTrigger value="system">{t('tabs.system')}</TabsTrigger>
          <TabsTrigger value="database">{t('tabs.database')}</TabsTrigger>
          <TabsTrigger value="config">{t('tabs.config')}</TabsTrigger>
        </TabsList>

        <TabsContent value="scheduler" className="space-y-4">
          {/* Scheduler Status Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center space-x-2">
                    <Activity className="h-5 w-5" />
                    <span>{t('scheduler.status.title')}</span>
                  </CardTitle>
                  <CardDescription>{t('scheduler.status.description')}</CardDescription>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="flex items-center space-x-2">
                    <Switch
                      id="auto-refresh"
                      checked={autoRefresh}
                      onCheckedChange={setAutoRefresh}
                    />
                    <Label htmlFor="auto-refresh">{t('scheduler.autoRefresh')}</Label>
                  </div>
                  {autoRefresh && (
                    <Select
                      value={refreshInterval.toString()}
                      onValueChange={(value) => setRefreshInterval(parseInt(value))}
                    >
                      <SelectTrigger className="w-24">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="2000">2s</SelectItem>
                        <SelectItem value="5000">5s</SelectItem>
                        <SelectItem value="10000">10s</SelectItem>
                        <SelectItem value="30000">30s</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => queryClient.invalidateQueries({ queryKey: ['scheduler-debug'] })}
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {schedulerLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
              ) : schedulerError ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <AlertTriangle className="mx-auto h-12 w-12 text-red-500" />
                    <h3 className="mt-4 text-lg font-semibold">
                      {t('scheduler.errors.loadFailed')}
                    </h3>
                    <p className="text-gray-600">{t('scheduler.errors.tryAgain')}</p>
                  </div>
                </div>
              ) : schedulerData ? (
                <div className="space-y-6">
                  {/* Status Overview */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">
                          {t('scheduler.cards.schedulerStatus')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="flex items-center space-x-2">
                              {schedulerData.scheduler.isInitialized ? (
                                <CheckCircle2 className="h-5 w-5 text-green-500" />
                              ) : (
                                <XCircle className="h-5 w-5 text-red-500" />
                              )}
                              <span className="text-2xl font-bold">
                                {schedulerData.scheduler.isInitialized
                                  ? t('scheduler.status.running')
                                  : t('scheduler.status.stopped')}
                              </span>
                            </div>
                            <p className="text-muted-foreground text-xs">
                              {schedulerData.scheduler.isInitialized ? (
                                <>
                                  {t('scheduler.status.uptime')}{' '}
                                  {formatDistanceToNow(
                                    new Date(Date.now() - schedulerData.scheduler.uptime)
                                  )}
                                </>
                              ) : (
                                t('scheduler.status.notInitialized')
                              )}
                            </p>
                          </div>
                          {!schedulerData.scheduler.isInitialized ? (
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => startSchedulerMutation.mutate()}
                              disabled={startSchedulerMutation.isPending}
                            >
                              {startSchedulerMutation.isPending ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              ) : (
                                <Play className="mr-2 h-4 w-4" />
                              )}
                              {t('scheduler.actions.start')}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => stopSchedulerMutation.mutate()}
                              disabled={stopSchedulerMutation.isPending}
                            >
                              {stopSchedulerMutation.isPending ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              ) : (
                                <Pause className="mr-2 h-4 w-4" />
                              )}
                              {t('scheduler.actions.stop')}
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">
                          {t('scheduler.cards.activeTasks')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">
                          {schedulerData.scheduler.tasksCount}
                        </div>
                        <p className="text-muted-foreground text-xs">
                          {t('scheduler.cards.tasksSummary', {
                            active: schedulerData.scheduledTasks.filter((t) => t.isActive).length,
                            paused: schedulerData.scheduledTasks.filter((t) => !t.isActive).length,
                          })}
                        </p>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">
                          {t('scheduler.cards.jobQueue')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">
                          {schedulerData.statistics.totalJobs}
                        </div>
                        <div className="text-muted-foreground flex items-center space-x-2 text-xs">
                          <span className="text-blue-600">
                            {t('scheduler.cards.jobStats.running', {
                              count: schedulerData.statistics.runningJobs,
                            })}
                          </span>
                          <span>•</span>
                          <span className="text-gray-600">
                            {t('scheduler.cards.jobStats.pending', {
                              count: schedulerData.statistics.pendingJobs,
                            })}
                          </span>
                          <span>•</span>
                          <span className="text-red-600">
                            {t('scheduler.cards.jobStats.failed', {
                              count: schedulerData.statistics.failedJobs,
                            })}
                          </span>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">
                          {t('scheduler.cards.successRate')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">
                          {schedulerData.statistics.successRate.toFixed(1)}%
                        </div>
                        <div className="mt-1 h-2 w-full rounded-full bg-gray-200">
                          <div
                            className="h-full rounded-full bg-green-500"
                            style={{ width: `${schedulerData.statistics.successRate}%` }}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Scheduled Tasks */}
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('scheduler.scheduledTasks.title')}</CardTitle>
                      <CardDescription>{t('scheduler.scheduledTasks.description')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t('scheduler.scheduledTasks.table.taskName')}</TableHead>
                            <TableHead>{t('scheduler.scheduledTasks.table.type')}</TableHead>
                            <TableHead>{t('scheduler.scheduledTasks.table.schedule')}</TableHead>
                            <TableHead>{t('scheduler.scheduledTasks.table.status')}</TableHead>
                            <TableHead>{t('scheduler.scheduledTasks.table.lastRun')}</TableHead>
                            <TableHead>{t('scheduler.scheduledTasks.table.nextRun')}</TableHead>
                            <TableHead>{t('scheduler.scheduledTasks.table.actions')}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {schedulerData.scheduledTasks.map((task) => (
                            <TableRow key={task.id}>
                              <TableCell className="font-medium">{task.name}</TableCell>
                              <TableCell>
                                <Badge variant="outline">{task.type}</Badge>
                              </TableCell>
                              <TableCell>
                                <code className="rounded bg-gray-100 px-2 py-1 text-xs">
                                  {task.schedule}
                                </code>
                                <br />
                                <span className="text-xs text-gray-500">{task.description}</span>
                              </TableCell>
                              <TableCell>
                                {getStatusBadge(task.isActive ? 'active' : 'paused')}
                              </TableCell>
                              <TableCell>
                                {task.lastRun
                                  ? formatDistanceToNow(new Date(task.lastRun), { addSuffix: true })
                                  : t('scheduler.scheduledTasks.table.never')}
                              </TableCell>
                              <TableCell>
                                {task.nextRun
                                  ? formatDistanceToNow(new Date(task.nextRun), { addSuffix: true })
                                  : '-'}
                              </TableCell>
                              <TableCell>
                                <div className="flex space-x-1">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => triggerJobMutation.mutate(task.id)}
                                    disabled={triggerJobMutation.isPending}
                                  >
                                    <Play className="h-3 w-3" />
                                  </Button>
                                  {task.isActive ? (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => pauseJobMutation.mutate(task.id)}
                                      disabled={pauseJobMutation.isPending}
                                    >
                                      <Pause className="h-3 w-3" />
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => resumeJobMutation.mutate(task.id)}
                                      disabled={resumeJobMutation.isPending}
                                    >
                                      <Play className="h-3 w-3" />
                                    </Button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>

                  {/* Recent Jobs */}
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('scheduler.recentJobs.title')}</CardTitle>
                      <CardDescription>{t('scheduler.recentJobs.description')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t('scheduler.recentJobs.table.type')}</TableHead>
                            <TableHead>{t('scheduler.recentJobs.table.status')}</TableHead>
                            <TableHead>{t('scheduler.recentJobs.table.priority')}</TableHead>
                            <TableHead>{t('scheduler.recentJobs.table.tenant')}</TableHead>
                            <TableHead>{t('scheduler.recentJobs.table.created')}</TableHead>
                            <TableHead>{t('scheduler.recentJobs.table.scheduledFor')}</TableHead>
                            <TableHead>{t('scheduler.recentJobs.table.actions')}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {schedulerData.recentJobs.map((job) => (
                            <TableRow key={job.id}>
                              <TableCell>
                                <div className="flex items-center space-x-2">
                                  {getJobTypeIcon(job.type)}
                                  <span>{job.type}</span>
                                </div>
                              </TableCell>
                              <TableCell>{getStatusBadge(job.status)}</TableCell>
                              <TableCell>{job.priority}</TableCell>
                              <TableCell>{job.tenant?.name || '-'}</TableCell>
                              <TableCell>
                                {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}
                              </TableCell>
                              <TableCell>
                                {formatDistanceToNow(new Date(job.scheduledFor), {
                                  addSuffix: true,
                                })}
                              </TableCell>
                              <TableCell>
                                <div className="flex space-x-1">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setSelectedJob(job.id)
                                      setLogsDialogOpen(true)
                                    }}
                                  >
                                    <FileText className="h-3 w-3" />
                                  </Button>
                                  {(job.status === JobStatus.PENDING ||
                                    job.status === JobStatus.RUNNING) && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => cancelJobMutation.mutate(job.id)}
                                      disabled={cancelJobMutation.isPending}
                                    >
                                      <XCircle className="h-3 w-3" />
                                    </Button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>

                  {/* Job Type Distribution */}
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('scheduler.jobTypeDistribution.title')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {schedulerData.statistics.jobTypes.map((jobType) => (
                          <div key={jobType.type} className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              {getJobTypeIcon(jobType.type)}
                              <span>{jobType.type}</span>
                            </div>
                            <span className="font-semibold">{jobType.count}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="system" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center space-x-2">
                    <Server className="h-5 w-5" />
                    <span>{t('system.title')}</span>
                  </CardTitle>
                  <CardDescription>{t('system.description')}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {systemLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
              ) : systemStatus ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center text-sm font-medium">
                        <Activity className="mr-2 h-4 w-4" />
                        {t('system.cards.uptime')}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{systemStatus?.uptime || 'N/A'}</div>
                      <p className="text-muted-foreground text-xs">
                        Node.js {systemStatus?.nodeVersion || 'N/A'}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center text-sm font-medium">
                        <MemoryStick className="mr-2 h-4 w-4" />
                        {t('system.cards.memoryUsage')}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {systemStatus?.memoryUsage?.used && systemStatus?.memoryUsage?.total
                          ? Math.round(
                              (systemStatus.memoryUsage.used / systemStatus.memoryUsage.total) * 100
                            )
                          : 0}
                        %
                      </div>
                      <p className="text-muted-foreground text-xs">
                        {systemStatus?.memoryUsage?.used && systemStatus?.memoryUsage?.total
                          ? `${formatBytes(systemStatus.memoryUsage.used)} / ${formatBytes(systemStatus.memoryUsage.total)}`
                          : 'N/A'}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center text-sm font-medium">
                        <Cpu className="mr-2 h-4 w-4" />
                        {t('system.cards.cpuUsage')}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{systemStatus?.cpuUsage || 0}%</div>
                      <p className="text-muted-foreground text-xs">
                        {t('system.cards.currentLoad')}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center text-sm font-medium">
                        <HardDrive className="mr-2 h-4 w-4" />
                        {t('system.cards.diskUsage')}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {systemStatus?.diskUsage?.used && systemStatus?.diskUsage?.total
                          ? Math.round(
                              (systemStatus.diskUsage.used / systemStatus.diskUsage.total) * 100
                            )
                          : 0}
                        %
                      </div>
                      <p className="text-muted-foreground text-xs">
                        {systemStatus?.diskUsage?.used && systemStatus?.diskUsage?.total
                          ? `${formatBytes(systemStatus.diskUsage.used)} / ${formatBytes(systemStatus.diskUsage.total)}`
                          : 'N/A'}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center text-sm font-medium">
                        <Network className="mr-2 h-4 w-4" />
                        {t('system.cards.networkStatus')}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {getStatusBadge(systemStatus?.networkStatus || 'disconnected')}
                      </div>
                      <p className="text-muted-foreground text-xs">
                        {t('system.cards.connectionStatus')}
                      </p>
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <div className="py-8 text-center">
                  <AlertTriangle className="mx-auto h-12 w-12 text-yellow-500" />
                  <h3 className="mt-4 text-lg font-semibold">{t('system.errors.noStatus')}</h3>
                  <p className="text-gray-600">{t('system.errors.retrieveFailed')}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="database" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center space-x-2">
                    <Database className="h-5 w-5" />
                    <span>{t('database.title')}</span>
                  </CardTitle>
                  <CardDescription>{t('database.description')}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {databaseLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
              ) : databaseStatus ? (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">
                          {t('database.cards.connectionStatus')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">
                          {getStatusBadge(databaseStatus.connectionStatus)}
                        </div>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {databaseStatus.version}
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">
                          {t('database.cards.activeConnections')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">
                          {databaseStatus.activeConnections} / {databaseStatus.maxConnections}
                        </div>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {Math.round(
                            (databaseStatus.activeConnections / databaseStatus.maxConnections) * 100
                          )}
                          {t('database.cards.utilization')}
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">
                          {t('database.cards.databaseSize')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{databaseStatus.databaseSize}</div>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {databaseStatus.uptime}
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle>{t('database.tables.title')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t('database.tables.tableName')}</TableHead>
                            <TableHead>{t('database.tables.rowCount')}</TableHead>
                            <TableHead>{t('database.tables.size')}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {databaseStatus.tables?.map((table) => (
                            <TableRow key={table.name}>
                              <TableCell className="font-medium">{table.name}</TableCell>
                              <TableCell>{table.rows.toLocaleString()}</TableCell>
                              <TableCell>{table.size}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <div className="py-8 text-center">
                  <AlertTriangle className="mx-auto h-12 w-12 text-yellow-500" />
                  <h3 className="mt-4 text-lg font-semibold">{t('database.errors.noStatus')}</h3>
                  <p className="text-gray-600">{t('database.errors.retrieveFailed')}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="config" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center space-x-2">
                    <Settings className="h-5 w-5" />
                    <span>{t('config.title')}</span>
                  </CardTitle>
                  <CardDescription>
                    {t('config.description', {
                      total: configurations.length,
                      shown: filteredConfigurations.length,
                    })}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {configLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
              ) : (
                <>
                  {/* Filters */}
                  <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-4">
                    <div>
                      <Label htmlFor="search">{t('config.filters.search')}</Label>
                      <Input
                        id="search"
                        placeholder={t('config.filters.searchPlaceholder')}
                        value={configFilter.search}
                        onChange={(e) =>
                          setConfigFilter((prev) => ({ ...prev, search: e.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor="category">{t('config.filters.category')}</Label>
                      <Select
                        value={configFilter.category}
                        onValueChange={(value) =>
                          setConfigFilter((prev) => ({ ...prev, category: value }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={t('config.filters.allCategories')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t('config.filters.allCategories')}</SelectItem>
                          {availableCategories.map((category) => (
                            <SelectItem key={category} value={category}>
                              {category.charAt(0).toUpperCase() + category.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id="showSensitive"
                        checked={configFilter.showSensitive}
                        onChange={(e) =>
                          setConfigFilter((prev) => ({ ...prev, showSensitive: e.target.checked }))
                        }
                        className="rounded"
                      />
                      <Label htmlFor="showSensitive">{t('config.filters.showSensitive')}</Label>
                    </div>
                    <div className="flex items-end">
                      <Button
                        variant="outline"
                        onClick={() =>
                          setConfigFilter({ category: 'all', search: '', showSensitive: true })
                        }
                      >
                        {t('config.filters.clearFilters')}
                      </Button>
                    </div>
                  </div>

                  {/* Grouped configurations */}
                  {Object.keys(groupedConfigurations).length > 0 ? (
                    <div className="space-y-6">
                      {Object.entries(groupedConfigurations).map(([category, configs]) => (
                        <Card key={category}>
                          <CardHeader className="pb-3">
                            <CardTitle className="flex items-center space-x-2 text-lg">
                              <Badge variant="outline" className="text-sm">
                                {category.charAt(0).toUpperCase() + category.slice(1)}
                              </Badge>
                              <span className="text-sm text-gray-500">
                                {t('config.variableCount', { count: configs.length })}
                              </span>
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>{t('config.table.configurationKey')}</TableHead>
                                  <TableHead>{t('config.table.value')}</TableHead>
                                  <TableHead>{t('config.table.description')}</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {configs.map((config) => (
                                  <TableRow key={config.key}>
                                    <TableCell className="font-medium">
                                      <div className="flex items-center space-x-2">
                                        <code className="rounded bg-gray-100 px-2 py-1 text-sm">
                                          {config.key}
                                        </code>
                                        {config.sensitive && (
                                          <Badge variant="secondary" className="text-xs">
                                            {t('config.table.sensitive')}
                                          </Badge>
                                        )}
                                      </div>
                                    </TableCell>
                                    <TableCell className="max-w-xs">
                                      {config.sensitive ? (
                                        <span className="text-gray-400">••••••••</span>
                                      ) : (
                                        <code className="block truncate rounded bg-gray-50 px-2 py-1 text-sm">
                                          {config.value}
                                        </code>
                                      )}
                                    </TableCell>
                                    <TableCell className="max-w-md">
                                      <span className="text-sm text-gray-600">
                                        {config.description}
                                      </span>
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="py-8 text-center">
                      <Settings className="mx-auto h-12 w-12 text-gray-400" />
                      <h3 className="mt-4 text-lg font-semibold">
                        {t('config.errors.noConfigurations')}
                      </h3>
                      <p className="text-gray-600">{t('config.errors.adjustFilters')}</p>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Job Logs Dialog */}
      <Dialog open={logsDialogOpen} onOpenChange={setLogsDialogOpen}>
        <DialogContent className="max-h-[80vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('jobLogs.title')}</DialogTitle>
            <DialogDescription>
              {t('jobLogs.description', { jobId: selectedJob || '' })}
            </DialogDescription>
          </DialogHeader>
          {logsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          ) : jobLogs ? (
            <div className="space-y-6">
              {/* Job Details */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">{t('jobLogs.jobDetails.title')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <dt className="font-medium text-gray-500">{t('jobLogs.jobDetails.type')}</dt>
                      <dd className="flex items-center space-x-2">
                        {getJobTypeIcon(jobLogs.job.type)}
                        <span>{jobLogs.job.type}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-gray-500">
                        {t('jobLogs.jobDetails.status')}
                      </dt>
                      <dd>{getStatusBadge(jobLogs.job.status)}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-gray-500">
                        {t('jobLogs.jobDetails.priority')}
                      </dt>
                      <dd>{jobLogs.job.priority}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-gray-500">
                        {t('jobLogs.jobDetails.tenant')}
                      </dt>
                      <dd>{jobLogs.job.tenant?.name || '-'}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-gray-500">
                        {t('jobLogs.jobDetails.created')}
                      </dt>
                      <dd>{new Date(jobLogs.job.createdAt).toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-gray-500">
                        {t('jobLogs.jobDetails.scheduledFor')}
                      </dt>
                      <dd>{new Date(jobLogs.job.scheduledFor).toLocaleString()}</dd>
                    </div>
                  </dl>
                  {jobLogs.job.error && (
                    <div className="mt-4">
                      <dt className="font-medium text-gray-500">{t('jobLogs.jobDetails.error')}</dt>
                      <dd className="mt-1 rounded bg-red-50 p-2 text-sm text-red-800">
                        {jobLogs.job.error}
                      </dd>
                    </div>
                  )}
                  {jobLogs.job.payload && (
                    <div className="mt-4">
                      <dt className="font-medium text-gray-500">
                        {t('jobLogs.jobDetails.payload')}
                      </dt>
                      <dd className="mt-1">
                        <pre className="rounded bg-gray-100 p-2 text-xs">
                          {JSON.stringify(jobLogs.job.payload, null, 2)}
                        </pre>
                      </dd>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Execution History */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">{t('jobLogs.executionHistory.title')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('jobLogs.executionHistory.table.status')}</TableHead>
                        <TableHead>{t('jobLogs.executionHistory.table.started')}</TableHead>
                        <TableHead>{t('jobLogs.executionHistory.table.completed')}</TableHead>
                        <TableHead>{t('jobLogs.executionHistory.table.duration')}</TableHead>
                        <TableHead>{t('jobLogs.executionHistory.table.instance')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {jobLogs.executions.map((execution) => (
                        <TableRow key={execution.id}>
                          <TableCell>{getStatusBadge(execution.status)}</TableCell>
                          <TableCell>{new Date(execution.startedAt).toLocaleString()}</TableCell>
                          <TableCell>
                            {execution.completedAt
                              ? new Date(execution.completedAt).toLocaleString()
                              : '-'}
                          </TableCell>
                          <TableCell>{formatDuration(execution.duration)}</TableCell>
                          <TableCell className="font-mono text-xs">
                            {execution.instanceId}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="py-8 text-center">
              <AlertTriangle className="mx-auto h-12 w-12 text-yellow-500" />
              <h3 className="mt-4 text-lg font-semibold">{t('jobLogs.errors.noLogs')}</h3>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
